import { escapeRegExp, wrapRegExp, type TypedRegExp } from "@rsc-utils/regexp-utils";
import { pattern, regex } from "regex";

const PosNegWholeNumberRegExp = /[\-\+]?\d+\b/;
const valueRegExp = wrapRegExp(PosNegWholeNumberRegExp, ["||||", "()"], { or:true });

const cache = new Map<string, RegExp>();

type TestRegExp = TypedRegExp<{ testAlias:string; testValue:string; }>;

/**
 * Accepts an array of test targets and creates a single RegExp to match.
 * Test targets are things like: ["ac", "dc"] or ["vs", "vs ac"] or ["dex","will"].
 * Test targets will not match parts of words (cannot be adjacent to another letter).
 * Spaces in test targets are converted to optional spaces.
 * Results are cached by aliases.join(",") — safe to reuse since the regex has no g/y flag.
 * Some examples:
 * - createTestRegex(["ac","dc"]).exec("1d20 ac 10").groups ==> { testAlias:"ac", testValue:"10" };
 * - createTestRegex(["vs ac"]).exec("1d20 vs ac 10").groups ==> { testAlias:"vs ac", testValue:"10" };
 */
export function createTestRegExp(aliases: string[]): TestRegExp {
	// check cache first
	const key = aliases.join(",");
	const cached = cache.get(key);
	if (cached) {
		return cached as TestRegExp;
	}

	// ensure spaces are optional
	const spaceSafeAliases = aliases.map(alias =>
		alias
			.split(" ")
			.map(escapeRegExp)
			.join("\\s*")
	);

	// complete the testAlias pattern
	const aliasPattern = pattern(spaceSafeAliases.join("|"));

	// build the regexp
	const regexp = regex("i")`
		(?<! [a-z] )
		(?<testAlias> ${aliasPattern} )
		\s*
		(?<testValue> ${valueRegExp} )
	`;

	// cache it
	cache.set(key, regexp);

	// return it
	return regexp as TestRegExp;
}
