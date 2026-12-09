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
 * @TODO / NOTE:
 * This regexp appears to be used to detect a random selection but it doesn't seem to be used to actually parse one.
 * The regexp that appears to be used to parse Random Item Selection is a little different.
 * RESOLVE THIS PROBLEM.
 */
const RandomItemRegExp = regex("i")`
	\[

	(
		\d+     # number of items to select
		(
			gm  # gamemaster ... alias for secret dice
			|
			u   # unique
			|
			s   # sorted
		)*
		#       # end of prefix delimiter
	)?

	# first item
	( [^,\]]+ )      # any characters NOT a comma or end bracket

	# subesquent items
	(
		,            # comma
		( [^,\]]+ )  # any characters NOT a comma or end bracket
	)+

	\]
`;

/** Compares the value against regex to determine if it is a simple random item list. */
export function isRandomItem(value: string): boolean {
	return RandomItemRegExp.test(value);
}