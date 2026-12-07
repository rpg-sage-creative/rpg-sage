import { globalizeRegExp } from "@rsc-utils/regexp-utils";
import type { Optional, OrNull, OrUndefined } from "@rsc-utils/type-utils";
import { trimWithPadding } from "@rsc-utils/whitespace-string-utils";
import { PipedContentRegExp } from "../PipedContentRegExp.js";

const PipedContentRegExpG = globalizeRegExp(PipedContentRegExp);

export type UnpipeResults<Type extends string | undefined | null> = {
	endPad: string;
	hasPipes: boolean;
	startPad: string;
	unpiped: Type;
	value: Type;
};

/** Removes pipe spoilers from the value, returning the unpiped value and a flag specifiying if the original has pipes. */
export function unpipe(value: string): UnpipeResults<string>;
export function unpipe(value: OrNull<string>): UnpipeResults<OrNull<string>>;
export function unpipe(value: OrUndefined<string>): UnpipeResults<OrUndefined<string>>;
export function unpipe(value: Optional<string>): UnpipeResults<Optional<string>>;
export function unpipe(value: Optional<string>): UnpipeResults<Optional<string>> {
	if (!value) {
		return { value, hasPipes:false, unpiped:value, startPad:"", endPad:"" };
	}

	const { endPad, startPad, trimmed } = trimWithPadding(value);

	// check for piped "hidden" values
	let hasPipes = false;

	// remove pipes
	let unpiped = trimmed;
	while (PipedContentRegExp.test(unpiped)) {
		hasPipes = true;
		unpiped = unpiped.replace(PipedContentRegExpG, piped => piped.slice(2, -2));
	};

	return { value, hasPipes, unpiped, startPad, endPad };
}
