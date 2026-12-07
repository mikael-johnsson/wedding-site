import EmailTemplate from "@/app/components/EmailTemplate";
import { emailFieldLimits } from "@/app/lib/emailLimits";
import { honeypotFieldName, isHoneypotFilled } from "@/app/lib/honeypot";
import { resend } from "@/app/lib/resend";
import { NextResponse } from "next/server";

/**
 * Returns the trimmed value if it is a non-empty string within maxLength,
 * otherwise null. The request body comes from the internet, so we can't trust
 * that the fields exist or are strings.
 */
const readField = (value: unknown, maxLength: number): string | null => {
	if (typeof value !== "string") return null;
	const trimmed = value.trim();
	return trimmed && trimmed.length <= maxLength ? trimmed : null;
};

/**
 * Sends the "Anmälan av tal" message from EmailModal to the toast couple.
 *
 * Flow: validate { name, email, message } from the request body, send it through
 * Resend using the React email template, and answer with 200, 400 or 500.
 */
export async function POST(req: Request) {
	// req.json() throws on a body that isn't valid JSON; treat that as bad input.
	const body: Record<string, unknown> = await req.json().catch(() => ({}));

	// A bot filled in the invisible honeypot field: answer "sent" so the bot gets
	// no hint it was caught, but send nothing.
	if (isHoneypotFilled(body[honeypotFieldName])) {
		return NextResponse.json({ message: "Email sent successfully" }, { status: 200 });
	}

	const name = readField(body.name, emailFieldLimits.name);
	const email = readField(body.email, emailFieldLimits.email);
	const message = readField(body.message, emailFieldLimits.message);

	if (!name || !email || !message) {
		return NextResponse.json({ message: "Invalid input" }, { status: 400 });
	}

	// Recipients live in the environment (comma-separated) because the repo is public.
	// filter(Boolean) drops empty entries, e.g. from a missing or empty EMAIL_TO.
	const recipients = (process.env.EMAIL_TO ?? "")
		.split(",")
		.map((address) => address.trim())
		.filter(Boolean);
	if (recipients.length === 0) {
		console.error("EMAIL_TO is not defined in environment variables");
		return NextResponse.json(
			{ message: "Failed to send email" },
			{ status: 500 },
		);
	}

	try {
		// Resend renders the React template to HTML for us, so no render() call is needed.
		// Note: Resend does NOT throw when sending fails, it returns { error } instead.
		const { data, error } = await resend.emails.send({
			// Guest name as display name; the address must be on the domain verified in Resend.
			// Characters like < > " , and line breaks would break the "Name <address>"
			// format, so they are removed from the display name.
			from: `${name.replace(/[<>",\r\n]/g, "")} <${process.env.EMAIL_FROM}>`,
			// Pressing "reply" in the inbox now answers the guest, not our sender address
			replyTo: email,
			to: recipients,
			subject: "Bernozzi Wedding",
			react: EmailTemplate({ name, email, message }),
		});

		// Details are logged on the server only; the browser gets a generic message.
		if (error) {
			console.error("Resend failed to send email:", error);
			return NextResponse.json(
				{ message: "Failed to send email" },
				{ status: 500 },
			);
		}

		console.log("Message sent: %s", data?.id);
		return NextResponse.json(
			{ message: "Email sent successfully" },
			{ status: 200 },
		);
	} catch (err) {
		// Only reached for unexpected errors, e.g. the network request to Resend failing
		console.error("Unexpected error while sending email:", err);
		return NextResponse.json(
			{ message: "Failed to send email" },
			{ status: 500 },
		);
	}
}
