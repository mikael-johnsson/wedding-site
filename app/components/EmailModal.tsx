"use client";

import { useRouter } from "next/navigation";
import { Dispatch, SetStateAction, SubmitEvent, useState } from "react";
import { emailFieldLimits } from "../lib/emailLimits";
import HoneypotField from "./HoneypotField";

// Phones: label above the field, full width. From sm: up: label and field side by side.
const rowClasses = "flex flex-col gap-1 sm:flex-row sm:justify-between";
const fieldClasses = "border w-full sm:w-55 px-2";

type EmailModalProps = {
	setIsModalOpen: Dispatch<SetStateAction<boolean>>;
};

const EmailModal = ({ setIsModalOpen }: EmailModalProps) => {
	const router = useRouter();
	// True while the request is in flight; disables "Skicka" so a double click
	// can't send the same email twice.
	const [sending, setSending] = useState(false);

	const handleSend = async (e: SubmitEvent<HTMLFormElement>) => {
		e.preventDefault();
		// Every field in the form (name, email, message and the honeypot), as an object
		const fields = Object.fromEntries(new FormData(e.currentTarget));

		setSending(true);
		try {
			const response = await fetch("/api/email", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify(fields),
			});
			// fetch only throws on network failure; a 500 from the server still
			// resolves, so we must check the status ourselves.
			if (!response.ok) {
				throw new Error(`Email API responded with ${response.status}`);
			}
			router.push("/?submitted=emailSuccess");
			setIsModalOpen(false);
		} catch (error) {
			// The modal stays open so the guest can retry without retyping.
			console.error("Error sending email:", error);
			router.push("/?submitted=emailError");
		} finally {
			setSending(false);
		}
	};
	return (
		<div className="fixed inset-0 z-1000 flex items-center justify-center backdrop-blur-xs bg-black/20">
			<div className="flex flex-col items-center gap-4 mx-4 w-full max-w-md bg-bg-primary text-primary rounded-xl shadow-xl px-8 py-6">
				<h2 className="font-semibold">Anmälan av tal</h2>
				<p>Detta meddelande skickas till toastparet</p>
				<form
					onSubmit={handleSend}
					className="flex flex-col gap-2 w-full"
				>
					<HoneypotField />
					<div className={rowClasses}>
						<label htmlFor="name">Namn:</label>
						<input
							id="name"
							maxLength={emailFieldLimits.name}
							name="name"
							className={fieldClasses}
							required
						/>
					</div>
					<div className={rowClasses}>
						<label htmlFor="email">Email:</label>
						<input
							id="email"
							maxLength={emailFieldLimits.email}
							name="email"
							type="email"
							className={fieldClasses}
							required
						/>
					</div>
					<div className={rowClasses}>
						<label htmlFor="message">Meddelande:</label>
						<textarea
							id="message"
							maxLength={emailFieldLimits.message}
							name="message"
							rows={4}
							className={fieldClasses}
							required
						/>
					</div>
					<div className="flex gap-3 mt-2 justify-end">
						<button
							type="submit"
							disabled={sending}
							className="border rounded p-2 bg-text-black text-bg-primary hover:cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
						>
							{sending ? "Skickar..." : "Skicka"}
						</button>
						<button
							onClick={() => setIsModalOpen(false)}
							type="button"
							className="border rounded p-2 bg-text-black text-bg-primary hover:cursor-pointer"
						>
							Avbryt
						</button>
					</div>
				</form>
			</div>
		</div>
	);
};

export default EmailModal;
