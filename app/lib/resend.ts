import { Resend } from "resend";

// One shared Resend client, authenticated with the API key from the environment
export const resend = new Resend(process.env.RESEND_API_KEY);
