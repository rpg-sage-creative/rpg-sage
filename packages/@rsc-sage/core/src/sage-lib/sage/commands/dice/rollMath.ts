import { processMath } from "@rsc-sage/game";
import type { TDiceOutput } from "../../../../sage-dice/index.js";
import type { SageCommand } from "../../model/SageCommand.js";

/**
 * Returns the output data for the given math equation.
 * @param _ unused SageCommand
 * @param input unwrapped math (NO BRACES)
 * @returns
 */
export function rollMath(_: SageCommand, input: string): TDiceOutput[] {
	const result = processMath(input);

	// any non-finite result is invalid: "(ERR)", "(NaN)", "Infinity", and other garbage
	const hasInvalid = !Number.isFinite(+result);

	// escape the "*" characters to make it markdown safe
	const output = `${result} ${"\u27f5"} ${input.replace(/\*/g, "\\*")}`;

	return [{
		hasInvalid,
		hasSecret: false,
		inlineOutput: result,
		input,
		output,
	}];
}