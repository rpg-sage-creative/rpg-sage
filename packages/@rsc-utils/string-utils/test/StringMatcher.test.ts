import { describe, expect, test } from "vitest";
import { ELLIPSIS, StringMatcher } from "../build/index.js";
import type { MatcherResolvable } from "@rsc-utils/type-utils";

describe("StringMatcher", () => {

	const NDASH = "\u2013", MDASH = "\u2014";
	const LEFT_D = "\u201C", RIGHT_D = "\u201D";
	const LEFT_S = "\u2018", RIGHT_S = "\u2019";

	const nullMatcher = new StringMatcher(null);
	const theDots = StringMatcher.from({ value:`Gandalf the ${ELLIPSIS}` } as MatcherResolvable);
	const theGrey = StringMatcher.from({ value:"Gandalf the Gréy" } as MatcherResolvable);
	const theWhite = StringMatcher.from({ value:"Gandälf the White" } as MatcherResolvable);

	describe("nullish and empty values", () => {

		test(`null: isValid false, isNonNil false, lower/matchValue ""`, () => {
			const matcher = new StringMatcher(null);
			expect(matcher.isNonNil).toBe(false);
			expect(matcher.isValid).toBe(false);
			expect(matcher.lower).toBe("");
			expect(matcher.matchValue).toBe("");
			expect(matcher.value).toBeNull();
			expect(matcher.cleanOptions).toBeUndefined();
			expect(matcher.toString()).toBeNull();
		});

		test(`undefined: isValid false, isNonNil false, lower/matchValue ""`, () => {
			const matcher = new StringMatcher(undefined);
			expect(matcher.isNonNil).toBe(false);
			expect(matcher.isValid).toBe(false);
			expect(matcher.lower).toBe("");
			expect(matcher.matchValue).toBe("");
			expect(matcher.value).toBeUndefined();
			expect(matcher.toString()).toBeUndefined();
		});

		test(`empty string is valid but nil: isValid true, isNonNil false`, () => {
			const matcher = new StringMatcher("");
			expect(matcher.isNonNil).toBe(false);
			expect(matcher.isValid).toBe(true);
			expect(matcher.lower).toBe("");
			expect(matcher.matchValue).toBe("");
			expect(matcher.value).toBe("");
		});

		test(`nullMatcher.matches(nullMatcher) === false (invalid matcher never matches)`, () => {
			expect(nullMatcher.matches(nullMatcher)).toBe(false);
		});

		test(`an invalid matcher never matches another matcher, even itself`, () => {
			const matcher = new StringMatcher(undefined);
			expect(matcher.matches(nullMatcher)).toBe(false);
			expect(matcher.matches(matcher)).toBe(false);
		});

		test(`the empty-string matcher matches itself (valid, both nil) but never a null one`, () => {
			const matcher = new StringMatcher("");
			expect(matcher.matches(matcher)).toBe(true);
			expect(matcher.matches(nullMatcher)).toBe(false);
		});

		test(`toRegex() of an invalid matcher is /^$/ and does not match the coerced "null"/"undefined" (quirk of test(value!))`, () => {
			const nullish = new StringMatcher(null);
			expect(nullish.toRegex().source).toBe("^$");
			expect(nullish.toRegex().test(nullish.value!)).toBe(false);
		});

		test(`toRegex() of the empty-string matcher is /^$/ and matches ""`, () => {
			const empty = new StringMatcher("");
			expect(empty.toRegex().test("")).toBe(true);
		});

	});

	describe("cleaning pipeline", () => {

		test(`"Gandalf": lower "gandalf", matchValue "gandalf"`, () => {
			const matcher = new StringMatcher("Gandalf");
			expect(matcher.isNonNil).toBe(true);
			expect(matcher.isValid).toBe(true);
			expect(matcher.lower).toBe("gandalf");
			expect(matcher.matchValue).toBe("gandalf");
			expect(matcher.value).toBe("Gandalf");
			expect(matcher.toString()).toBe("Gandalf");
		});

		test(`n-dash normalizes to "-" in matchValue but survives lower(): "Gandalf the \u2013"`, () => {
			const matcher = new StringMatcher(`Gandalf the ${NDASH}`);
			expect(matcher.lower).toBe(`gandalf the ${NDASH}`);
			expect(matcher.matchValue).toBe("gandalf the -");
		});

		test(`m-dash normalizes to "-" in matchValue too: "Gandalf the \u2014"`, () => {
			const matcher = new StringMatcher(`Gandalf the ${MDASH}`);
			expect(matcher.lower).toBe(`gandalf the ${MDASH}`);
			expect(matcher.matchValue).toBe("gandalf the -");
		});

		test(`ellipsis expands to "..." in matchValue: "Gandalf the \u2026"`, () => {
			const matcher = new StringMatcher(`Gandalf the ${ELLIPSIS}`);
			expect(matcher.lower).toBe(`gandalf the ${ELLIPSIS}`);
			expect(matcher.matchValue).toBe("gandalf the ...");
		});

		test(`curly double quotes normalize to straight ones: "Gandälf \u201Cthe\u201D Whité"`, () => {
			const matcher = new StringMatcher(`Gandälf ${LEFT_D}the${RIGHT_D} Whité`);
			expect(matcher.matchValue).toBe(`gandalf "the" white`);
		});

		test(`curly single quotes normalize to apostrophes: "Gandälf \u2018the\u2019 Whité"`, () => {
			const matcher = new StringMatcher(`Gandälf ${LEFT_S}the${RIGHT_S} Whité`);
			expect(matcher.matchValue).toBe(`gandalf 'the' white`);
		});

		test(`accents are removed: "Gandälf the Whité" becomes "gandalf the white"`, () => {
			const matcher = new StringMatcher("Gandälf the Whité");
			expect(matcher.lower).toBe("gandälf the whité");
			expect(matcher.matchValue).toBe("gandalf the white");
		});

		test(`options:{ toLowerCase:true } runs ONLY lowercasing — dashes stay raw`, () => {
			const matcher = new StringMatcher(`Gandalf the ${NDASH}`, { toLowerCase:true });
			expect(matcher.matchValue).toBe(`gandalf the ${NDASH}`);
			expect(matcher.cleanOptions).toStrictEqual({ toLowerCase:true });
		});

		test(`options:{ toLowerCase:true } keeps the ellipsis char too: "Gandalf the \u2026"`, () => {
			const matcher = new StringMatcher(`Gandalf the ${ELLIPSIS}`, { toLowerCase:true });
			expect(matcher.matchValue).toBe(`gandalf the ${ELLIPSIS}`);
		});

		test(`the constructor coerces defined non-strings: new StringMatcher(42).value === "42" (quirk)`, () => {
			expect(new StringMatcher(42 as unknown as string).value).toBe("42");
		});

	});

	describe("matches / matchesAny", () => {

		test(`a plain matcher never matches the nullMatcher`, () => {
			expect(new StringMatcher("Gandalf").matches(nullMatcher)).toBe(false);
		});

		test(`a valid matcher matches itself: "Gandalf the Grey"`, () => {
			const matcher = new StringMatcher("Gandalf the Grey");
			expect(matcher.matches(matcher)).toBe(true);
		});

		test(`ellipsis input matches theDots (both clean to "gandalf the ...")`, () => {
			const matcher = new StringMatcher(`Gandalf the ${ELLIPSIS}`);
			expect(matcher.matches(theDots)).toBe(true);
		});

		test(`"Gandalf the Grey" does not match theDots or theWhite, but matches theGrey`, () => {
			const matcher = new StringMatcher("Gandalf the Grey");
			expect(matcher.matches(theGrey)).toBe(true);
			expect(matcher.matches(theDots)).toBe(false);
			expect(matcher.matches(theWhite)).toBe(false);
		});

		test(`"Gandälf the Whité" matches theWhite (accents removed on both sides)`, () => {
			const matcher = new StringMatcher("Gandälf the Whité");
			expect(matcher.matches(theWhite)).toBe(true);
			expect(matcher.matches(theGrey)).toBe(false);
		});

		test(`a toLowerCase-only matcher compares against .lower strings: "Gandalf the \u2026" vs theDots.lower`, () => {
			const matcher = new StringMatcher(`Gandalf the ${ELLIPSIS}`, { toLowerCase:true });
			expect(matcher.matches(theDots)).toBe(false);
			expect(matcher.matches(theDots.lower)).toBe(true);
		});

		test(`a toLowerCase-only "Gandalf" does not match theGrey even via .lower`, () => {
			const matcher = new StringMatcher("Gandalf", { toLowerCase:true });
			expect(matcher.matches(theGrey.lower)).toBe(false);
		});

		test(`matchesAny(varargs) is true when any candidate matches: "Gandälf the Whité" vs (theDots, theGrey, theWhite)`, () => {
			const matcher = new StringMatcher("Gandälf the Whité");
			expect(matcher.matchesAny(theDots, theGrey, theWhite)).toBe(true);
		});

		test(`matchesAny(array form) works too and is false when nothing matches: "Gandalf the Grey" vs [theDots]`, () => {
			const matcher = new StringMatcher("Gandalf the Grey");
			expect(matcher.matchesAny([theDots])).toBe(false);
		});

		test(`matches(null) and matches(undefined) are false for a valid matcher`, () => {
			const matcher = new StringMatcher("Gandalf");
			expect(matcher.matches(null)).toBe(false);
			expect(matcher.matches(undefined)).toBe(false);
		});

		test(`static: StringMatcher.matches("Gandalf THE white", theWhite) === true (string gets this-side cleaning)`, () => {
			expect(StringMatcher.matches("Gandalf THE white", theWhite)).toBe(true);
		});

		test(`static: StringMatcher.matches("Gandalf THE white", theGrey) === false`, () => {
			expect(StringMatcher.matches("Gandalf THE white", theGrey)).toBe(false);
		});

		test(`static: matchesAny("Gandalf THE white", [theGrey, "gandalf"]) === false`, () => {
			expect(StringMatcher.matchesAny("Gandalf THE white", [theGrey, "gandalf"])).toBe(false);
		});

		test(`static: matchesAny("Gandalf THE white", [theWhite, "gandalf"]) === true`, () => {
			expect(StringMatcher.matchesAny("Gandalf THE white", [theWhite, "gandalf"])).toBe(true);
		});

	});

	describe("from()", () => {

		test(`from(string) equals new StringMatcher(string) on every cached property`, () => {
			const a = StringMatcher.from("Gandalf the Grey"), b = new StringMatcher("Gandalf the Grey");
			expect(a.isNonNil).toBe(b.isNonNil);
			expect(a.isValid).toBe(b.isValid);
			expect(a.lower).toBe(b.lower);
			expect(a.matchValue).toBe(b.matchValue);
			expect(a.value).toBe(b.value);
			expect(a.cleanOptions).toStrictEqual(b.cleanOptions);
		});

		test(`from(null) equals new StringMatcher(null)`, () => {
			const a = StringMatcher.from(null), b = new StringMatcher(null);
			expect(a.isValid).toBe(false);
			expect(a.value).toBe(b.value);
		});

		test(`from(undefined) equals new StringMatcher(undefined)`, () => {
			const a = StringMatcher.from(undefined), b = new StringMatcher(undefined);
			expect(a.isValid).toBe(false);
			expect(a.value).toBe(b.value);
		});

		test(`from(StringMatcher instance) returns the same instance (identity passthrough)`, () => {
			const matcher = new StringMatcher("x");
			expect(StringMatcher.from(matcher)).toBe(matcher);
		});

		test(`from({ value }) pulls the .value off a MatcherResolvable object`, () => {
			expect(StringMatcher.from({ value:"Gandalf" } as MatcherResolvable).value).toBe("Gandalf");
		});

	});

	describe("toRegex()", () => {

		test(`the default regex is anchored and case-insensitive and matches the original value`, () => {
			const matcher = new StringMatcher("Gandälf the Grey");
			const re = matcher.toRegex();
			expect(re.flags).toBe("i");
			expect(re.test(matcher.value!)).toBe(true);
			expect(re.test(matcher.matchValue)).toBe(true);
		});

		test(`anchored:false drops ^ and $ so substrings match (behavioral check)`, () => {
			const matcher = new StringMatcher("the grey");
			expect(matcher.toRegex().test("and the grey and")).toBe(false);
			expect(matcher.toRegex({ anchored:false }).test("and the grey and")).toBe(true);
		});

		test(`asterisk:true turns * into a lazy wildcard: "a*b" matches "axxb" and "ab"`, () => {
			const re = new StringMatcher("a*b").toRegex({ asterisk:true });
			expect(re.test("axxb")).toBe(true);
			expect(re.test("ab")).toBe(true);
		});

		test(`without asterisk the * stays a literal: "a*b" matches only "a*b"`, () => {
			const re = new StringMatcher("a*b").toRegex();
			expect(re.test("a*b")).toBe(true);
			expect(re.test("axxb")).toBe(false);
		});

		test(`whitespace:"optional" lets spaces vanish: "the grey" matches "thegrey" and "the  grey"; default requires whitespace`, () => {
			const matcher = new StringMatcher("the grey");
			expect(matcher.toRegex({ whitespace:"optional" }).test("thegrey")).toBe(true);
			expect(matcher.toRegex({ whitespace:"optional" }).test("the  grey")).toBe(true);
			expect(matcher.toRegex().test("thegrey")).toBe(false);
		});

		test(`horizontalOnly keeps vertical whitespace required: "the grey" matches a tab but not a newline`, () => {
			const re = new StringMatcher("the grey").toRegex({ horizontalOnly:true });
			expect(re.test("the\tgrey")).toBe(true);
			expect(re.test("the\ngrey")).toBe(false);
		});

		test(`horizontalOnly + optional: "the grey" matches "thegrey", and a newline-built matcher still demands its literal newline`, () => {
			const re = new StringMatcher("the grey").toRegex({ whitespace:"optional", horizontalOnly:true });
			expect(re.test("thegrey")).toBe(true);
			expect(new StringMatcher("the\ngrey").toRegex({ whitespace:"optional", horizontalOnly:true }).test("the\ngrey")).toBe(true);
		});

		test(`whitespace runs collapse into one char class: "a  b" (two spaces) matches "a b"`, () => {
			const re = new StringMatcher("a  b").toRegex();
			expect(re.test("a b")).toBe(true);
		});

	});

	describe("StringMatcher.clean()", () => {

		test(`default cleans everything: accents, dashes, quotes, ellipses, whitespace and case`, () => {
			const value = `  Gandälf   the\u2014Whité…  `;
			expect(StringMatcher.clean(value)).toBe("gandalf the-white...");
		});

		test(`options:{ toLowerCase:true } runs ONLY lowercasing (everything else stays raw)`, () => {
			const value = "Gandälf the\u2014Whité";
			expect(StringMatcher.clean(value, { toLowerCase:true })).toBe("gandälf the—whité");
		});

		test(`options:{ removeAccents:true } runs ONLY accent removal`, () => {
			expect(StringMatcher.clean("Gandälf Whité", { removeAccents:true })).toBe("Gandalf White");
		});

		test(`non-string values clean to ""`, () => {
			expect(StringMatcher.clean(null)).toBe("");
			expect(StringMatcher.clean(undefined)).toBe("");
		});

	});

});
