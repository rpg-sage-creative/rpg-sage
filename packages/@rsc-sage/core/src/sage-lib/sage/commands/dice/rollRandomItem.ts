import { RandomItemRegExp } from "@rsc-sage/game";
import { randomItems } from "@rsc-utils/random-utils";
import type { TDiceOutput } from "../../../../sage-dice/index.js";
import type { SageCommand } from "../../model/SageCommand.js";

/**
 * Performs the random item selection and returns the results.
 * Input should be the bracketed match, as in "[a,b]" — rollRandomItem is gated by isRandomItem.
 */
export function rollRandomItem(_: SageCommand, input: string): TDiceOutput[] {
	const match = RandomItemRegExp.exec(input);
	if (!match) return [];

	const { number = 1, prefix, prefixLower = prefix?.toLowerCase(), content } = match.groups;

	const count = +number;
	const hasSecret = prefixLower?.includes("gm") === true;
	const sort = prefixLower?.includes("s");
	const unique = prefixLower?.includes("u");
	const verbose = prefixLower?.includes("v");
	const options = content.split(",").map(s => s.trim());

	const selections = randomItems(options, count, { unique });

	if (sort) {
		selections.sort();
	}

	// comma separated selected values
	const results = selections.length ? selections.join(", ") : "Ø"
	// the normal output for a reply result (usually from "[]")
	const output = `${results} \u27f5 ${input}`;
	// the output for an inline result (usually from "[[]]")
	const inlineOutput = verbose ? output : selections.join(", ");
	// a valid random selection requires a count and options and selections
	const hasInvalid = count < 1 || options.length < 1 || !selections.length

	return [{
		hasInvalid,
		hasSecret,
		inlineOutput,
		input,
		output,
	}];
}
