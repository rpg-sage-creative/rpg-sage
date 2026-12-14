import { sortPrimitive } from "@rsc-utils/collection-utils";
import { typeError } from "@rsc-utils/error-utils";
import { escapeRegExp, wrapRegExp, type TypedRegExp } from "@rsc-utils/regexp-utils";
import { isNotBlank } from "@rsc-utils/string-utils";
import { isNonEmptyArrayOf, isString } from "@rsc-utils/type-utils";
import { pattern, regex } from "regex";

const PosNegWholeNumberRegExp = /[\-\+]?\d+\b/;
const valueRegExp = wrapRegExp(PosNegWholeNumberRegExp, ["||||", "()"], { or:true });

const cache = new Map<string, RegExp>();

type TestRegExp = TypedRegExp<{ testAlias:string; testValue:string; }>;

/** Ensures that the alias is a string, that it is NOT blank, and that it has NO leading or trailing whitespace. */
function isValidAlias(alias: unknown): alias is string {
	return isString(alias) && isNotBlank(alias) && alias.length === alias.trim().length;
}

/**
 * Accepts an array of test targets and creates a single RegExp to match.
 * Test targets are things like: ["ac", "dc"] or ["vs", "vs ac"] or ["dex","will"].
 * Test targets will not match parts of words (cannot be adjacent to another letter).
 * Spaces in test targets are converted to optional spaces.
 * Aliases are lowercased, deduplicated, and matched longest-first regardless of the given order, so a shorter alias can never shadow a longer one it prefixes and case variants share one pattern.
 * Results are cached by the aliases array — safe to reuse since the regex has no g/y flag.
 * Some examples:
 * - createTestRegex(["ac","dc"]).exec("1d20 ac 10").groups ==> { testAlias:"ac", testValue:"10" };
 * - createTestRegex(["vs ac"]).exec("1d20 vs ac 10").groups ==> { testAlias:"vs ac", testValue:"10" };
 * NOTE: ["a c", "ac"] both match "ac 10" because of optional spaces; @TODO we might want to reconsider this!
 */
export function createTestRegExp(aliases: string[]): TestRegExp {
	if (!isNonEmptyArrayOf(aliases, isValidAlias)) {
		throw typeError({ argKey:"aliases", mustBe:"one or more aliases that are non-blank with no leading/trailing spaces", value:aliases });
	}

	const sortedAliases = [...new Set(aliases.map(alias => alias.toLowerCase()))].sort((a, b) => sortPrimitive(b, a));

	// check cache first
	const key = JSON.stringify(sortedAliases);
	const cached = cache.get(key);
	if (cached) {
		return cached as TestRegExp;
	}

	// ensure spaces are optional
	const spaceSafeAliases = sortedAliases.map(alias =>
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
