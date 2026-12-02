import { isNullOrUndefined, type Optional } from "@rsc-utils/type-utils";
import { ELLIPSIS } from "./consts.js";

/**
 * Truncates the string to the given max length (if it is longer).
 * @param value The string to be truncated.
 * @param maxLength The length to truncate the string to.
 */
export function truncate<T extends string = string>(value: T, maxLength: number): T;

/**
 * Truncates the string to the given max length (if it is longer).
 * If null or undefined are passed, they are returned instead.
 * @param value The string to be truncated.
 * @param maxLength The length to truncate the string to.
 */
export function truncate<T extends string = string>(value: Optional<T>, maxLength: number): Optional<T>;

/**
 * Truncates the string to the given max length (if it is longer).
 * The string will be truncated one extra letter so that the ellipsis character can be added at the end.
 * @param value The string to be truncated.
 * @param maxLength The length to truncate the string to.
 */
export function truncate<T extends string = string>(value: T, maxLength: number, ellipsis: true): T;

/**
 * Truncates the string to the given max length (if it is longer).
 * If null or undefined are passed, they are returned instead.
 * The string will be truncated one extra letter so that the ellipsis character can be added at the end.
 * @param value The string to be truncated.
 * @param maxLength The length to truncate the string to.
 */
export function truncate<T extends string = string>(value: Optional<T>, maxLength: number, ellipsis: true): Optional<T>;

/**
 * Truncates the string to the given max length (if it is longer).
 * The string will be truncated enough so that the given suffix can be added at the end.
 * @param value The string to be truncated.
 * @param maxLength The length to truncate the string to.
 * @param suffix The suffix to use instead of an ellipsis character.
 */
export function truncate<T extends string = string, U extends string = string>(value: T, maxLength: number, suffix: U): T;

/**
 * Truncates the string to the given max length (if it is longer).
 * If null or undefined are passed, they are returned instead.
 * The string will be truncated enough so that the given suffix can be added at the end.
 * @param value The string to be truncated.
 * @param maxLength The length to truncate the string to.
 * @param suffix The suffix to use instead of an ellipsis character.
 */
export function truncate<T extends string = string, U extends string = string>(value: Optional<T>, maxLength: number, suffix: U): Optional<T>;

export function truncate(value: Optional<string>, maxLength: number, ellipsis?: true | string): Optional<string> {
	// early out for nil or short values
	if (isNullOrUndefined(value) || value.length <= maxLength) {
		return value;
	}

	const suffix = ellipsis === true ? ELLIPSIS : ellipsis ?? "";

	// clamp so an oversized suffix yields just the suffix, never a string longer than maxLength
	let cut = Math.max(0, maxLength - suffix.length);

	// back off when the cut would split an astral character in half
	const last = value.charCodeAt(cut - 1);

	if (0xD800 <= last && last <= 0xDBFF) {
		cut--;
	}

	return value.slice(0, cut) + suffix;
}
