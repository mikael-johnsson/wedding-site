"use server";

import { redirect } from "next/navigation";
import { connectDB } from "../lib/db";
import GuestModel, { WeddingDay } from "../models/Guest";
import { revalidatePath } from "next/cache";
import { checkAuth } from "./UserActions";
import { rsvpFieldLimits } from "../lib/rsvpLimits";
import { honeypotFieldName, isHoneypotFilled } from "../lib/honeypot";

type PersonInput = {
	name: string;
	attending: boolean;
	allergies: string;
	mealChoice: string;
	mealChoiceFriday: string;
	notes: string;
	daysAttending: WeddingDay[];
	daysOvernighting: WeddingDay[];
	transport: string;
	email: string;
};

const weddingDays: WeddingDay[] = ["friday", "saturday", "sunday"];
const uuidPattern =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const isDuplicateKeyError = (error: unknown): error is { code: number } => {
	return (
		typeof error === "object" &&
		error !== null &&
		"code" in error &&
		typeof error.code === "number" &&
		error.code === 11000
	);
};

/**
 * Reads a trimmed text field. Throws if it is longer than maxLength, which sends
 * the guest to the osaError toast (only possible when bypassing the form).
 */
const readString = (
	formData: FormData,
	key: string,
	maxLength: number = rsvpFieldLimits.text,
) => {
	const value = formData.get(key);
	const trimmed = typeof value === "string" ? value.trim() : "";

	if (trimmed.length > maxLength) {
		throw new Error(`${key} is longer than ${maxLength} characters`);
	}
	return trimmed;
};

const readBoolean = (formData: FormData, key: string) => {
	return formData.get(key) === "yes";
};

const readDays = (formData: FormData, key: string): WeddingDay[] => {
	return formData
		.getAll(key)
		.filter((value): value is WeddingDay => {
			return (
				typeof value === "string" && weddingDays.includes(value as WeddingDay)
			);
		})
		.map((value) => value as WeddingDay);
};

const readPerson = (formData: FormData, prefix: string): PersonInput => {
	return {
		name: readString(formData, `${prefix}Name`, rsvpFieldLimits.name),
		attending: readBoolean(formData, `${prefix}Attending`),
		allergies: readString(formData, `${prefix}Allergies`),
		mealChoice: readString(formData, `${prefix}MealChoice`),
		mealChoiceFriday: readString(formData, `${prefix}MealChoiceFriday`),
		notes: readString(formData, `${prefix}Notes`),
		daysAttending: readDays(formData, `${prefix}DaysAttending`),
		daysOvernighting: readDays(formData, `${prefix}DaysOvernighting`),
		transport: readString(formData, `${prefix}Transport`),
		email: readString(formData, `${prefix}Email`, rsvpFieldLimits.email),
	};
};

export const saveGuestRsvp = async (formData: FormData) => {
	// A bot filled in the invisible honeypot field: pretend it worked so the bot
	// gets no hint it was caught, but save nothing. (Outside the try block,
	// because redirect() works by throwing.)
	if (isHoneypotFilled(formData.get(honeypotFieldName))) {
		redirect("/?submitted=osaSuccess");
	}

	let redirectPath = "/?submitted=osaError";
	let submissionToken = "";

	try {
		submissionToken = readString(formData, "submissionToken");

		if (!uuidPattern.test(submissionToken)) {
			throw new Error("A valid submission token is required");
		}

		const hasPlusOne = formData.get("hasPlusOne") === "on";

		const primaryGuest = readPerson(formData, "primary");

		if (!primaryGuest.name) {
			throw new Error("Primary guest name is required");
		}

		await connectDB();

		const plusOne = hasPlusOne ? readPerson(formData, "plusOne") : undefined;

		if (hasPlusOne && !plusOne?.name) {
			throw new Error(
				"Plus one name is required when the +1 option is selected",
			);
		}

		const numberOfGuests =
			(primaryGuest.attending ? 1 : 0) + (plusOne?.attending ? 1 : 0);

		await GuestModel.create({
			primaryGuest,
			plusOne,
			submissionToken,
			numberOfGuests,
			rsvpSubmittedAt: new Date(),
		});

		redirectPath = primaryGuest.attending
			? "/?submitted=osaSuccess"
			: "/?submitted=osaDeclined";
	} catch (error) {
		if (isDuplicateKeyError(error) && submissionToken) {
			const existingGuest = await GuestModel.findOne({ submissionToken })
				.select("primaryGuest.attending")
				.lean();

			if (existingGuest) {
				redirectPath = existingGuest.primaryGuest.attending
					? "/?submitted=osaSuccess"
					: "/?submitted=osaDeclined";
			}
		} else {
			console.error("Error saving guest RSVP:", error);
		}
	}

	redirect(redirectPath);
};

/**
 * Deletes one guest RSVP. Only logged-in admins may do this.
 * @param guestId the MongoDB _id of the guest document to delete
 */
export const deleteGuest = async (guestId: string) => {
	// Server actions are public POST endpoints: hiding the delete button for
	// logged-out visitors is not enough, so the action checks auth itself.
	if (!(await checkAuth())) {
		throw new Error("Not authorized");
	}

	await connectDB();
	await GuestModel.findByIdAndDelete(guestId);
	revalidatePath("/guests");
};
