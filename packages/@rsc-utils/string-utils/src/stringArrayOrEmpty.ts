import { isDefined, type Optional } from "@rsc-utils/type-utils";
import { stringOrUndefined } from "./blank/stringOrUndefined.js";
import { isNotBlank } from "./blank/isNotBlank.js";
import { isBlank } from "./blank/isBlank.js";

type Options = {
	/** default: "," */
	splitter?: string | RegExp;
	/** default: stringOrUndefined */
	mapper?: (value: string) => Optional<string>;
	/** default: isDefined */
	filter?: (value: Optional<string>) => value is string;
};

/**
 * Splits the value into an array on "," and filters for non-blank values.
 * A blank/nil string returns an empty array.
 * Convenience for `value.split(",").filter(isNotBlank);`
 */
export function stringArrayOrEmpty(value: Optional<string>): string[];

/**
 * Splits the value into an array, maps, and filters using the given options.
 * A blank/nil string returns an empty array.
 * Default splitter: ","
 * Default mapper: stringOrUndefined
 * Default filter: isDefined
 * Convenience for `value.split(splitter).map(mapper).filter(filter);`
 */
export function stringArrayOrEmpty(value: Optional<string>, options: Options): string[];

export function stringArrayOrEmpty(value: Optional<string>, options?: Options): string[] {
	// don't waste time on nil input
	if (isBlank(value)) return [];

	// get options
	const { splitter = ",", mapper, filter } = options ?? {};

	// single filter on isNotBlank is the same as .map(stringOrUndefined).filter(isDefined)
	if (!mapper && !filter) return value.split(splitter).filter(isNotBlank);

	// properly split/map/filter
	return value.split(splitter).map(mapper ?? stringOrUndefined).filter(filter ?? isDefined);
}
