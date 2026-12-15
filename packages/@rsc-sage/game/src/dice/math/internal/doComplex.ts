import { hypot, nth, round, signed } from "@rsc-utils/number-utils";
import { cleanPipes, unpipe } from "@rsc-utils/quoted-string-utils";
import { globalizeRegExp, wrapRegExp } from "@rsc-utils/regexp-utils";
import { NumberRegExp } from "@rsc-utils/type-utils";
import { regex } from "regex";
import { doSimple, OrSpoileredSimpleMathRegExp } from "./doSimple.js";
import { reapplySign } from "./reapplySign.js";

type SageMathFunction = keyof typeof SageMath;

const SageMath = {
	abs: (...args: number[]) => Math.abs(args[0]!),
	ceil: (...args: number[]) => Math.ceil(args[0]!),
	floor: (...args: number[]) => Math.floor(args[0]!),
	hypot: (...args: number[]) => hypot(args[0]!, args[1]!, args[2]!),
	max: (...args: number[]) => Math.max(...args),
	min: (...args: number[]) => Math.min(...args),
	nth: (...args: number[]) => nth(args[0]!),
	round: (...args: number[]) => round(args[0]!, args[1]!),
	sign: (...args: number[]) => Math.sign(args[0]!),
	signed: (...args: number[]) => signed(args[0]!),
};

export const ComplexMathRegExp = regex("i")`
	(^|\b|(?<!\w))                           # ensure there is a wordbreak at the start

	(
		# functions
		(?<functionName>
			abs | ceil | floor | hypot | max | min | nth | round | sign | signed
		)
		\s*\(\s*
		(?<functionArgs>
			\g<numberOrSimple>          # first number/simple match
			(                           # open non-capture group
				\s*,\s*                 # comma, optional spaces
				\g<numberOrSimple>      # additional number/simple matches
			)*                          # close non-capture group, allow any number of them
		)
		\s*\)

	|
		(
			# implicit multiplication
			(?<multiplier>
				\g<orSpoileredNumber>
				\s*
			)
			|
			(?<posNegSigns>
				\s*
				[\-+]
				[\-+\s]*
			)
		)?
		\(\s*
		(?<simpleMath>
			\g<orSpoileredSimpleMath>
		)
		\s*\)
	)

	(?! \w )                # ignore the entire thing if followed by a word character
	#((?!\w)|\b|$)           # ensure there is a wordbreak at the end

	(?(DEFINE)
		(?<numberOrSimple> \g<orSpoileredNumber> | \g<orSpoileredSimpleMath> )
		(?<orSpoileredSimpleMath> ${OrSpoileredSimpleMathRegExp} )
		(?<orSpoileredNumber> ${wrapRegExp(NumberRegExp, ["||||"], { or:true })} )
	)
`;

const ComplexMathRegExpG = globalizeRegExp(ComplexMathRegExp);


/** @internal Tests the value against a complex regex using the given options. */
export function hasComplex(value: string): boolean {
	return ComplexMathRegExp.test(value);
}

/** @internal Replaces all instances of min/max/floor/ceil/round with the resulting calculated value. */
export function doComplex(input: string): string {
	let output = input;

	// iterate while we have matches
	while (ComplexMathRegExp.test(output)) {
		// track value before changes
		const before = output;

		// because of the way the capture groups use or "|" our array args seem to be the same regardless of the capture group names ...
		output = output.replace(ComplexMathRegExpG, (_, _functionName: string | undefined, _functionArgs: string, _multiplier: string | undefined, _posNegSigns: string | undefined, _simpleMath: string, ...rest) => {
			// get the offset of this match
			const offset = rest.find(arg => typeof arg === "number") as number;
			// check the character previous to this match to see if it is a ")"; if so, let's make that implicit multiply explicit; "*"
			const star = _posNegSigns === undefined && output[offset - 1] === ")" ? "*" : "";

			// if (!allowSpoilers && unpipe(_).hasPipes) return _;

			// do we need pipes in the return value?
			let retPipes = false;
			let startPad = "";
			let endPad = "";

			const retVal = (result: string | number) => {
				const resultString = retPipes ? `||${result}||` : String(result);
				return startPad + resultString + endPad;
			};

			// handle a math function
			if (_functionName !== undefined) {
				// lower case and cast type
				const functionName = _functionName.toLowerCase() as SageMathFunction;
				// check function args for pipes
				const functionArgsPipeInfo = unpipe(_functionArgs);
				// update hasPips for the retVal
				retPipes = functionArgsPipeInfo.hasPipes;
				// split on space,space and convert to numbers
				const functionArgs = functionArgsPipeInfo.unpiped.split(",").map(s => +doSimple(s.trim()));
				// do the math
				const result = SageMath[functionName](...functionArgs);
				// return a string
				return star + retVal(result);
			}

			const unpipeResults = unpipe(_simpleMath);

			retPipes = unpipeResults.hasPipes;
			startPad = unpipeResults.startPad;
			endPad = unpipeResults.endPad;

			const { unpiped } = unpipeResults;

			// handle a multiplier
			if (_multiplier !== undefined) {
				// return the new math so that it can be reprocessed
				return star + retVal(`${_multiplier}*${doSimple(unpiped)}`);
			}

			if (_posNegSigns !== undefined) {
				//
				return retVal(`${doSimple(_posNegSigns + unpiped)}`);
			}

			// handle parentheses with simple math
			const simpleResults = doSimple(unpiped);
			const reapplyResults = reapplySign("("+unpiped+")", simpleResults);
			return star + retVal(`${reapplyResults}`);
		});

		// in case nothing changed (false positive), break out of the loop
		if (before === output) break;
	}

	// return allowSpoilers ? cleanPipes(output) : output;
	return cleanPipes(output);
}