/**
 * Honeypot: a form field that is invisible to people but that simple spam bots
 * fill in, because they fill in every field they find. If it has a value, the
 * request came from a bot.
 *
 * The name is deliberately unusual: a common name like "website" could be
 * autofilled by a real guest's browser, and their RSVP would be thrown away.
 */
export const honeypotFieldName = "contact_me_by_fax_only";

/** True when the honeypot field was filled in, i.e. the sender is a bot. */
export const isHoneypotFilled = (value: unknown): boolean =>
	typeof value === "string" && value.trim() !== "";
