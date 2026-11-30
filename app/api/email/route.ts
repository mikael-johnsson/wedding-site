import EmailTemplate from "@/app/components/EmailTemplate";
import { resend } from "@/app/lib/resend";
import { NextResponse } from "next/server";

/**
 * Sends the "Anmälan av tal" message from EmailModal to the toast couple.
 *
 * Flow: read { name, email, message } from the request body, send it through
 * Resend using the React email template, and answer with 200 or 500.
 */
export async function POST(req: Request) {
	const { name, email, message } = await req.json();
	try {
		// Resend renders the React template to HTML for us, so no render() call is needed.
		// Note: Resend does NOT throw when sending fails, it returns { error } instead.
		const { data, error } = await resend.emails.send({
			// Guest name as display name; the address must be on the domain verified in Resend
			from: `${name} <${process.env.EMAIL_FROM}>`,
			to: ["toastparet2027@gmail.com", "mikaeljohanjohnsson@gmail.com"],
			subject: "Bernozzi Wedding",
			react: EmailTemplate({ name, email, message }),
		});

		if (error) {
			console.error("Resend failed to send email:", error);
			return NextResponse.json(
				{ message: "Failed to send email", error },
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
			{ message: "Failed to send email", error: err },
			{ status: 500 },
		);
	}
}
