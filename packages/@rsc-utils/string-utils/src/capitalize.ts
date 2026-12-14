import { tokenize } from "@rsc-utils/token-string-utils";
import { isNullOrUndefined, isString, type Optional } from "@rsc-utils/type-utils";
import { isBlank } from "./blank/isBlank.js";

export type CapitalizeOptions = {
	/** Overrides what value is used to rejoin a string when splitOn is present. */
	rejoinWith?: string;

	/**
	 * If given, the string will be split using the given value and each part will be capitalized.
	 * RegExp is expected to be a valid regular expression without the "g" or "y" flags.
	 */
	splitOn?: string | RegExp;

	/** If true, the rest of the string will be lowercased in addition to the first letter being uppercased. */
	strict?: boolean;
};

/** Only uppercases the first letter, including astral code points. */
const SimpleCapitalize = (value: string) => {
	const first = value.codePointAt(0);
	if (first === undefined) {
		return value;
	}
	const firstChar = String.fromCodePoint(first);
	return firstChar.toUpperCase() + value.slice(firstChar.length);
};

/** Uppercases the first letter and lowercases the remaining, including astral code points. */
const StrictCapitalize = (value: string) => {
	const first = value.codePointAt(0);
	if (first === undefined) {
		return value;
	}
	const firstChar = String.fromCodePoint(first);
	return firstChar.toUpperCase() + value.slice(firstChar.length).toLowerCase();
};

/**
 * Capitalizes the first letter of the given string.
 * @param {T} value The string to be capitalized.
 */
export function capitalize<T extends string = string>(value: T): Capitalize<T>;

/**
 * Capitalizes the first letter of the given string.
 * Blank strings, null, and undefined are returned instead of being capitalized.
 * If splitOn is given, each substring will be capitalized and rejoined (using rejoinWith when present).
 * @param {T} value The string to be capitalized, or the null/undefined value to be returned.
 * @param {CapitalizeOptions} options Options for how to capitalize the given value.
 */
export function capitalize<T extends string | null | undefined = string>(value: T, options?: CapitalizeOptions & { strict:true; }): T extends string ? Capitalize<Lowercase<T>> : T;
export function capitalize<T extends string | null | undefined = string>(value: T, options?: CapitalizeOptions): T extends string ? Capitalize<T> : T;

export function capitalize(value: Optional<string>, options?: CapitalizeOptions): Optional<string> {
	// leave blank strings untouched
	if (isBlank(value)) {
		return value;
	}

	const { rejoinWith, splitOn, strict } = options ?? {};

	// select the method of capitalization
	const capitalizer = strict ? StrictCapitalize : SimpleCapitalize;

	// if not splitter return capitalized value
	if (isNullOrUndefined(splitOn)) {
		return capitalizer(value);
	}

	// simple split/join logic using a string
	if (isString(splitOn)) {
		return value.split(splitOn).map(capitalizer).join(rejoinWith ?? splitOn);
	}

	// use tokenizer to safely avoid capture groups
	return tokenize(value, { splitOn }).map(({ key, token }) =>
		key === "splitOn" ? rejoinWith ?? token : capitalizer(token)
	).join("");
}
