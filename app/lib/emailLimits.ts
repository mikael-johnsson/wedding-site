/**
 * Maximum lengths for the "Anmäl tal" email form.
 * Shared by EmailModal (maxLength on the inputs, so guests see the limit while
 * typing) and /api/email (which enforces it, because anyone can call the API
 * directly and skip the form).
 */
export const emailFieldLimits = {
	name: 100,
	email: 254, // the longest valid email address
	message: 5000,
} as const;
