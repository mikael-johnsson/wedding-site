/**
 * Maximum lengths for the text fields in the RSVP (OSA) form.
 * Shared by PersonSection (maxLength on the inputs, so guests see the limit while
 * typing) and saveGuestRsvp (which enforces it, because server actions can be
 * called directly without the form).
 */
export const rsvpFieldLimits = {
	name: 100,
	email: 254, // the longest valid email address
	text: 1000, // allergies, meal choices, notes and transport
} as const;
