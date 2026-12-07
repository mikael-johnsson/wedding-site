import { honeypotFieldName } from "../lib/honeypot";

/**
 * Invisible bait field for spam bots (see lib/honeypot.ts). Put it inside a form.
 * - opacity-0 + zero size: people can't see it
 * - aria-hidden: screen readers skip it
 * - tabIndex -1: keyboard users can't tab into it by accident
 */
const HoneypotField = () => {
	return (
		<div
			aria-hidden="true"
			className="absolute h-0 w-0 overflow-hidden opacity-0"
		>
			<input
				type="text"
				name={honeypotFieldName}
				tabIndex={-1}
				autoComplete="off"
			/>
		</div>
	);
};

export default HoneypotField;
