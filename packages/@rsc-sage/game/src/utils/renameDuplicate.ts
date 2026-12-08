import { escapeRegExp, type TypedRegExp } from "@rsc-utils/regexp-utils";

type SuffixType = "alpha" | "number" | string[];

type SuffixRegExp = TypedRegExp<{ suffix?:string; greek?:string; }>;

/** Matches a trailing suffix of one or more uppercase letters (A, AA, AAA, …); lowercase suffixes are not matched. */
const AlphaRegExp = (/(\s+(?<suffix>[A-Z]{1,}))?$/) as SuffixRegExp;

/** Matches a numeric suffix of the form #1, #2, … (any number of digits). */
const NumberRegExp = (/(\s+\#(?<suffix>\d+))?$/) as SuffixRegExp;

const GreekString = "αβγδεζηθικλμνξοπρστυφχψω";
const GreekAlphabet = [...GreekString] as const;

/** Creates a custom regular expression matching a suffix from the given list, optionally followed by one greek letter. */
function customRegex(suffixes: string[]): SuffixRegExp {
	const escaped = suffixes.map(escapeRegExp);
	return new RegExp(`(\\s+(?<suffix>${escaped.join("|")})(?<greek>[${GreekString}])?)?$`) as SuffixRegExp;
}

type RegExpAndMethod = {
	/** method to get the next suffix */
	method: typeof nextNumeric | typeof nextAlpha | typeof nextCustom;
	/** regexp to match the suffix */
	regex: SuffixRegExp;
	/** candidate suffixes to walk in order (custom list only) */
	suffixes?: string[];
};

/** Returns the regular expression, method, and suffixes used to generate the next suffix. */
function getRegExpAndMethod(values: SuffixType = "number"): RegExpAndMethod {
	if (values === "number") {
		return { method:nextNumeric, regex:NumberRegExp };
	}

	if (values === "alpha") {
		return { method:nextAlpha, regex:AlphaRegExp };
	}

	return { method: nextCustom, regex: customRegex(values), suffixes: values.slice() };
}

/**
 * Iterates the names to find the largest numeric suffix among them, and returns one higher.
 * Unsuffixed matches count as zero, so a bare collision yields #1.
 */
function nextNumeric(names: string[]): string {
	const max = names.reduce((max, name) => {
		const suffix = NumberRegExp.exec(name)?.groups.suffix;
		return suffix ? Math.max(max, Number(suffix)) : max;
	}, 0);
	return `#${max + 1}`;
}

/** Used to convert a number to and from base 26 A-Z, AA-ZZ, etc. */
const ALPHA_RADIX = 26;

/** Converts A-Z (base 26) to a number (base 10). */
function alphaToNumber(alpha?: string): number {
	if (!alpha) return 0;
	return [...alpha].reduce((num, char) => num * ALPHA_RADIX + (char.charCodeAt(0) - 64), 0);
}

/** Converts a number (base 10) to A-Z (base 26). */
function numberToAlpha(num: number): string {
	let alpha = '';
	while (num > 0) {
		const r = num % ALPHA_RADIX;
		alpha = String.fromCharCode(64 + (r === 0 ? ALPHA_RADIX : r)) + alpha;
		num = Math.floor(num / ALPHA_RADIX) - (r === 0 ? 1 : 0);
	}
	return alpha;
}

/**
 * Iterates the names to find the largest alpha suffix among them, and returns the next in sequence.
 * Unsuffixed matches count as zero, so a bare collision yields A.
 */
function nextAlpha(names: string[]): string {
	const max = names.reduce((max, name) => Math.max(max, alphaToNumber(AlphaRegExp.exec(name)?.groups.suffix)), 0);
	return numberToAlpha(max + 1);
}

/**
 * Iterates the names to find the "largest custom suffix" (based on index in the given suffixes array) among them, and returns the next one in the list.
 * A bare collision (no in-list suffix on any match) starts at the first entry.
 * When the final suffix is taken, we continue with greek letters on that suffix (twoα, twoβ, …).
 * If the final suffix's greek letters are exhausted, we return undefined.
 * Ex: nextCustom(["dude"], regexp, ["one","two"]) returns "one";
 * Ex: nextCustom(["dude one"], regexp, ["one","two"]) returns "two";
 * Ex: nextCustom(["dude oneβ","dude one"], regexp, ["one","two"]) returns "two";
 * Ex: nextCustom(["dude one","dude two"], regexp, ["one","two"]) returns "twoα";
 * Ex: nextCustom(["dude one","dude twoβ"], regexp, ["one","two"]) returns "twoγ";
 */
function nextCustom(names: string[], regex: SuffixRegExp, suffixes: string[] = []): string | undefined {
	let maxSuffix = -1;
	let maxGreek = -1;
	names.forEach(name => {
		const { suffix, greek } = regex.exec(name)?.groups ?? {};
		// we only deal with names that match
		if (suffix) {
			const suffixIndex = suffixes.indexOf(suffix);
			// increment to the new suffix, carrying over this name's greek if it has one
			if (maxSuffix < suffixIndex) {
				maxSuffix = suffixIndex;
				maxGreek = greek ? GreekAlphabet.indexOf(greek) : -1;

			// if we have a matching suffix with a greek, increment the greek
			}else if (maxSuffix === suffixIndex && greek) {
				const greekIndex = GreekAlphabet.indexOf(greek);
				if (maxGreek < greekIndex) {
					maxGreek = greekIndex;
				}
			}
		}
	});

	// a bare collision starts at the first entry (an empty list has none)
	if (maxSuffix < 0) return suffixes[0];

	// safely increment the suffix
	if (maxSuffix < suffixes.length - 1) {
		return suffixes[maxSuffix + 1];
	}

	// we have no more greek letters, so give up
	if (maxGreek === GreekAlphabet.length - 1) return undefined;

	// return the current suffix with the next greek
	return suffixes[maxSuffix] + GreekAlphabet[maxGreek + 1];
}

type NameResolvable = string | { name:string; };

/** Resolves `resolvable` down to a trimmed version of the name. */
function resolveName(resolvable: NameResolvable): string {
	const name = typeof(resolvable) === "string" ? resolvable : resolvable.name;
	return name.trim();
}

type RenameResult = {
	/** the suffix added to that name */
	suffix: string;
	/** the replacer function created to add this suffix to the name (just in case it is needed elsewhere) */
	replacer: (name: string) => string;
	/** the name with the added suffix */
	name: string;
};

/**
 * Compares the given name to the list of other names.
 * If the given name matches any of the other names then it is renamed by adding the next suffix.
 * Matching strips any existing trailing suffix and ignores case; the new suffix is the next one past the highest found of the given type (default "number").
 * A custom list is walked in order; when its final entry is taken, greek letters continue it (twoα, twoβ, …).
 * Undefined is returned — and nothing renamed — when the value isn't a duplicate, or a custom list cannot be incremented (its final suffix's greek letters are exhausted, or the list is empty).
 * @param resolvable has the name to be suffixed
 * @param others has the other names to test the duplicate name against
 * @param values what type of suffix to add — "alpha", "number", or a custom string list; defaults to "number"
 * @returns the results of the duplicate rename, or undefined if not needed.
 */
export function renameDuplicate(resolvable: NameResolvable, others: NameResolvable[], values?: SuffixType): RenameResult | undefined {
	const original = resolveName(resolvable);
	const names = others.map(resolveName);
	const { regex, method, suffixes } = getRegExpAndMethod(values);

	// strip the original once — it is loop-invariant across the comparison
	const strippedOriginal = original.replace(regex, "").toLowerCase();

	// we only use other names that match the given name
	const matches = names.filter(other => other.replace(regex, "").toLowerCase() === strippedOriginal);
	if (matches.length) {
		const suffix = method(matches, regex, suffixes);
		// just in case we can't increment the suffix, return undefined
		if (!suffix) return undefined;

		// create suffix replacer
		const replacer = (name: string) => name.replace(regex, ` ${suffix}`);
		// update the given name
		const name = replacer(original);
		// return the results
		return { suffix, replacer, name };
	}
	return undefined;
}