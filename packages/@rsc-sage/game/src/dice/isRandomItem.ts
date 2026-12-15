import type { TypedRegExp } from "@rsc-utils/regexp-utils";
import { regex } from "regex";

/**
 * RandomItemRegExp is the pattern used for matching Random Item Selection in `[]` brackets.
 * RPG Sage parses messages for dialog and "dice" input.
 * Dice can take the form of dice to roll, dice macros to roll, as well as selecting an random item from a list.
 * Examples:
 *   [a,b,c,d]     ->  RPG Sage would randomly select one of the 4 letters.
 *   [2#a,b,c,d]   ->  RPG Sage would randomly select two of the 4 letters (allowing repeats) and display them in the order selected.
 *   [2u#a,b,c,d]  ->  RPG Sage would randomly select two of the 4 letters (NOT-allowing repeats) and display them in the order selected.
 *   [2s#a,b,c,d]  ->  RPG Sage would randomly select two of the 4 letters (allowing repeats) and display them sorted (but not a good sort).
 *   [gm#a,b,c,d]  ->  RPG Sage would randomly select one of the 4 letters and treat it as a "secret" roll (sending the results to the GM of the game or spoilering them if not game/GM found).
 *
 * This regex detects random item selection brackets `[]` and parses the match groups: number, prefix, and content.
 * The prefix is an optional count, any combination of gm/u/s/v flags and spaces, then a required `#` delimiter.
 * Detection requires 2+ items (a single-item bracket is not a selection) and matches anywhere in the value.
 * @TODO alter the regexp to allow prefix to include alternate delimiters, such as ";"
 */
export const RandomItemRegExp = regex("i")`
	\[

	(
		# no number defaults to 1
		(?<number> \d* )      # number of items to select

		# flag-only prefixes are valid
		(?<prefix>
			(
				\s            # allow spaces
				|
				gm            # gamemaster ... alias for secret dice
				|
				u             # unique
				|
				s             # sorted
				|
				v             # verbose
			)*
		)

		\#                    # prefix delimiter — required when a prefix is present
	)?

	(
		(?<content>
			[^,\[\]]+         # first item — brackets excluded so [[a,b]] matches its inner span
			( , [^,\[\]]+ )+  # one or more items following commas
		)
	)

	\]
` as TypedRegExp<{
	/** integer as string or undefined */
	number?: `${number}`;
	/** some combination of "gm", "u", "s", "v" (and spaces) */
	prefix?: string;
	/** comma separated list of values */
	content: string;
}>;

/** Compares the value against regex to determine if it is a simple random item list. */
export function isRandomItem(value: string): boolean {
	return RandomItemRegExp.test(value);
}