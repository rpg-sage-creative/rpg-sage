import { describe, expect, test } from "vitest";
import { capitalize } from "../build/index.js";

describe("capitalize", () => {

	describe("single value", () => {

		test(`capitalize("gandalf") === "Gandalf"`, () => {
			expect(capitalize("gandalf")).toBe("Gandalf");
		});

		test(`only the first letter changes: capitalize("the grey") === "The grey"`, () => {
			expect(capitalize("the grey")).toBe("The grey");
		});

		test(`already capitalized is unchanged`, () => {
			expect(capitalize("Gandalf")).toBe("Gandalf");
		});

		test(`null returns null`, () => {
			expect(capitalize(null)).toBeNull();
		});

		test(`undefined returns undefined`, () => {
			expect(capitalize(undefined)).toBeUndefined();
		});

		test(`empty string returns empty string`, () => {
			expect(capitalize("")).toBe("");
		});

		// how is this a quirk when there isn't anything to capitalize? can spaces be capitalized?
		test(`blank whitespace is returned as-is, not capitalized (isBlank guard quirk)`, () => {
			expect(capitalize("  ")).toBe("  ");
		});

		test(`an astral code point is cased, not corrupted: capitalize("\\u{10428}ame") === "\\u{10400}ame"`, () => {
			expect(capitalize("\u{10428}ame")).toBe("\u{10400}ame");
		});

		test(`an astral code point without a case mapping is preserved: capitalize("\\u{1F600}abc") === "\\u{1F600}abc"`, () => {
			expect(capitalize("\u{1F600}abc")).toBe("\u{1F600}abc");
		});

		test(`strict with an astral first code point still lowercases the rest`, () => {
			expect(capitalize("\u{10428}AME", { strict: true })).toBe("\u{10400}ame");
		});

	});

	describe("options", () => {

		test(`empty options behaves like a simple capitalize: capitalize("gandalf", {}) === "Gandalf"`, () => {
			expect(capitalize("gandalf", {})).toBe("Gandalf");
		});

		test(`null with options returns null: capitalize(null, { splitOn: "-" }) === null`, () => {
			expect(capitalize(null, { splitOn: "-" })).toBeNull();
		});

		test(`undefined with options returns undefined`, () => {
			expect(capitalize(undefined, { splitOn: "-" })).toBeUndefined();
		});

	});

	describe("splitOn", () => {

		test(`string splitter capitalizes each substring and rejoins with the splitter: capitalize("the grey", { splitOn: " " }) === "The Grey"`, () => {
			expect(capitalize("the grey", { splitOn: " " })).toBe("The Grey");
		});

		test(`regex splitter rejoins with the matched values when no rejoinWith is given: capitalize("the-grey", { splitOn: /-/ }) === "The-Grey"`, () => {
			expect(capitalize("the-grey", { splitOn: /-/ })).toBe("The-Grey");
		});

		test(`consecutive matches preserve the empty substring between them: capitalize("the--grey", { splitOn: /-/ }) === "The--Grey"`, () => {
			expect(capitalize("the--grey", { splitOn: /-/ })).toBe("The--Grey");
		});

		test(`multi-character split values are rejoined exactly as matched: capitalize("the-grey_white", { splitOn: /[-_]+/ }) === "The-Grey_White"`, () => {
			expect(capitalize("the-grey_white", { splitOn: /[-_]+/ })).toBe("The-Grey_White");
		});

		test(`leading and trailing split values are preserved: capitalize("-the-grey-", { splitOn: /-/ }) === "-The-Grey-"`, () => {
			expect(capitalize("-the-grey-", { splitOn: /-/ })).toBe("-The-Grey-");
		});

		test(`regex that never matches returns the simply capitalized value: capitalize("the grey", { splitOn: /%/ }) === "The grey"`, () => {
			expect(capitalize("the grey", { splitOn: /%/ })).toBe("The grey");
		});

		test(`rejoinWith overrides the default: capitalize("the-grey-white", { splitOn: "-", rejoinWith: "+" }) === "The+Grey+White"`, () => {
			expect(capitalize("the-grey-white", { splitOn: "-", rejoinWith: "+" })).toBe("The+Grey+White");
		});

		test(`rejoinWith overrides the regex split values: capitalize("the-grey", { splitOn: /-/, rejoinWith: "+" }) === "The+Grey"`, () => {
			expect(capitalize("the-grey", { splitOn: /-/, rejoinWith: "+" })).toBe("The+Grey");
		});

		test(`rejoinWith with a capturing splitter does not leak the capture: capitalize("the-grey", { splitOn: /(-)/, rejoinWith: "+" }) === "The+Grey"`, () => {
			expect(capitalize("the-grey", { splitOn: /(-)/, rejoinWith: "+" })).toBe("The+Grey");
		});

		test(`rejoinWith preserves empty parts between consecutive matches: capitalize("a--b", { splitOn: /-/, rejoinWith: "+" }) === "A++B"`, () => {
			expect(capitalize("a--b", { splitOn: /-/, rejoinWith: "+" })).toBe("A++B");
		});

		test(`rejoinWith preserves leading and trailing split values as joiners: capitalize("-a-b-", { splitOn: /-/, rejoinWith: "+" }) === "+A+B+"`, () => {
			expect(capitalize("-a-b-", { splitOn: /-/, rejoinWith: "+" })).toBe("+A+B+");
		});

		test(`rejoinWith without splitOn is ignored: capitalize("the grey", { rejoinWith: "+" }) === "The grey"`, () => {
			expect(capitalize("the grey", { rejoinWith: "+" })).toBe("The grey");
		});

		test(`a global splitter throws a TypeError and leaves lastIndex untouched: capitalize("aa-b-c", { splitOn: /-/g })`, () => {
			const shared = /-/g;
			expect(() => capitalize("aa-b-c", { splitOn: shared })).toThrow(TypeError);
			expect(shared.lastIndex).toBe(0);
		});

		test(`a sticky splitter throws a TypeError: capitalize("a-b", { splitOn: /-/y })`, () => {
			expect(() => capitalize("a-b", { splitOn: /-/y })).toThrow(TypeError);
		});

		test(`a global and sticky splitter throws a TypeError: capitalize("aa-b-c", { splitOn: /-/gy })`, () => {
			expect(() => capitalize("aa-b-c", { splitOn: /-/gy })).toThrow(TypeError);
		});

		test(`the parser key is named in the TypeError message`, () => {
			expect(() => capitalize("aa-b-c", { splitOn: /-/g })).toThrow(/splitOn/);
		});

		test(`other regexp flags are accepted: capitalize("The-Grey", { splitOn: /-/i }) === "The-Grey"`, () => {
			expect(capitalize("The-Grey", { splitOn: /-/i })).toBe("The-Grey");
		});

	});

	describe("empty splitters", () => {

		test(`an empty RegExp capitalizes each character instead of throwing: capitalize("the grey", { splitOn: new RegExp("") }) === "THE GREY"`, () => {
			expect(capitalize("the grey", { splitOn: new RegExp("") })).toBe("THE GREY");
		});

		test(`a non-capturing empty RegExp capitalizes each character: capitalize("the grey", { splitOn: /(?:)/ }) === "THE GREY"`, () => {
			expect(capitalize("the grey", { splitOn: /(?:)/ })).toBe("THE GREY");
		});

		test(`an empty RegExp with rejoinWith rejoins each character: capitalize("the grey", { splitOn: /(?:)/, rejoinWith: "+" }) === "+T+H+E+ +G+R+E+Y"`, () => {
			expect(capitalize("the grey", { splitOn: /(?:)/, rejoinWith: "+" })).toBe("+T+H+E+ +G+R+E+Y");
		});

		test(`an empty string splitter capitalizes each character: capitalize("the grey", { splitOn: "" }) === "THE GREY"`, () => {
			expect(capitalize("the grey", { splitOn: "" })).toBe("THE GREY");
		});

	});

	describe("capture groups", () => {

		test(`a capturing splitter does not leak the capture into the result: capitalize("the-grey", { splitOn: /(-)/ }) === "The-Grey"`, () => {
			expect(capitalize("the-grey", { splitOn: /(-)/ })).toBe("The-Grey");
		});

		test(`multiple capture groups are ignored: capitalize("the-grey-white", { splitOn: /(a)?(-)(b)?/ }) === "The-Grey-White"`, () => {
			expect(capitalize("the-grey-white", { splitOn: /(a)?(-)(b)?/ })).toBe("The-Grey-White");
		});

		test(`named capture groups are ignored: capitalize("the-grey", { splitOn: /(?<sep>-)/ }) === "The-Grey"`, () => {
			expect(capitalize("the-grey", { splitOn: /(?<sep>-)/ })).toBe("The-Grey");
		});

		test(`captures inside a larger splitter are ignored: capitalize("the-grey_white", { splitOn: /[-_](x)?/ }) === "The-Grey_White"`, () => {
			expect(capitalize("the-grey_white", { splitOn: /[-_](x)?/ })).toBe("The-Grey_White");
		});

		test(`capture groups do not break leading or trailing split values: capitalize("-the-grey-", { splitOn: /(-)/ }) === "-The-Grey-"`, () => {
			expect(capitalize("-the-grey-", { splitOn: /(-)/ })).toBe("-The-Grey-");
		});

		test(`capture groups with strict still lowercase each substring: capitalize("the-GREY", { splitOn: /(-)/, strict: true }) === "The-Grey"`, () => {
			expect(capitalize("the-GREY", { splitOn: /(-)/, strict: true })).toBe("The-Grey");
		});

		test(`a splitter with capture groups splits on the full match, not the capture: capitalize("the-grey", { splitOn: /-(grey)/ }) === "The-grey"`, () => {
			expect(capitalize("the-grey", { splitOn: /-(grey)/ })).toBe("The-grey");
		});

	});

	describe("zero-length matches", () => {

		test(`a zero-width lookahead splitter splits without hanging: capitalize("the grey", { splitOn: /(?=grey)/ }) === "The Grey"`, () => {
			expect(capitalize("the grey", { splitOn: /(?=grey)/ })).toBe("The Grey");
		});

		test(`a word-boundary splitter capitalizes each single-character part: capitalize("the grey", { splitOn: /\b/ }) === "THE GREY"`, () => {
			expect(capitalize("the grey", { splitOn: /\b/ })).toBe("THE GREY");
		});

		test(`a splitter that can match empty still splits on its non-empty matches: capitalize("a-b", { splitOn: /(-|)/ }) === "A-B"`, () => {
			expect(capitalize("a-b", { splitOn: /(-|)/ })).toBe("A-B");
		});

	});

	describe("strict", () => {

		test(`without strict the rest of the string keeps its case: capitalize("gANDALF") === "GANDALF"`, () => {
			expect(capitalize("gANDALF")).toBe("GANDALF");
		});

		test(`strict lowercases the rest: capitalize("gANDALF", { strict: true }) === "Gandalf"`, () => {
			expect(capitalize("gANDALF", { strict: true })).toBe("Gandalf");
		});

		test(`strict applies to each substring: capitalize("the GREY", { splitOn: " ", strict: true }) === "The Grey"`, () => {
			expect(capitalize("the GREY", { splitOn: " ", strict: true })).toBe("The Grey");
		});

		test(`strict with a regex splitter preserves the split values: capitalize("the-GREY", { splitOn: /-/, strict: true }) === "The-Grey"`, () => {
			expect(capitalize("the-GREY", { splitOn: /-/, strict: true })).toBe("The-Grey");
		});

		test(`strict false behaves like simple capitalization`, () => {
			expect(capitalize("gANDALF", { strict: false })).toBe("GANDALF");
		});

	});

	describe("forEach/map callbacks", () => {

		test(`works as a map callback; the index and array args are ignored`, () => {
			expect(["gandalf", "the grey"].map(capitalize)).toStrictEqual(["Gandalf", "The grey"]);
		});

		test(`a numeric index arg never becomes options: digits in the value survive`, () => {
			expect(["a0b", "c1d"].map(capitalize)).toStrictEqual(["A0b", "C1d"]);
		});

		test(`works as a forEach callback without throwing`, () => {
			expect(() => ["a0b", "c1d"].forEach(capitalize)).not.toThrow();
		});

	});

});
