import { describe, expect, test } from "vitest";
import { ELLIPSIS, truncate } from "../build/index.js";

describe("truncate", () => {

	test(`without a suffix the string is cut at maxLength: truncate("1234567890", 5) === "12345"`, () => {
		expect(truncate("1234567890", 5)).toBe("12345");
	});

	test(`ellipsis:true cuts one char earlier and appends the ellipsis: truncate("1234567890", 5, true) === "1234" + ELLIPSIS`, () => {
		expect(truncate("1234567890", 5, true)).toBe(`1234${ELLIPSIS}`);
	});

	test(`string suffix replaces the ellipsis: truncate("1234567890", 5, "...") === "12..."`, () => {
		expect(truncate("1234567890", 5, "...")).toBe("12...");
	});

	test(`a string no longer than maxLength is returned as-is: truncate("abc", 3) === "abc"`, () => {
		expect(truncate("abc", 3)).toBe("abc");
	});

	test(`shorter than maxLength is returned as-is: truncate("ab", 5, true) === "ab"`, () => {
		expect(truncate("ab", 5, true)).toBe("ab");
	});

	test(`null is returned as-is`, () => {
		expect(truncate(null, 5)).toBeNull();
	});

	test(`undefined is returned as-is`, () => {
		expect(truncate(undefined, 5)).toBeUndefined();
	});

	test(`maxLength below the suffix length still slices from 0: truncate("abcdef", 2, true) === "a" + ELLIPSIS (quirk)`, () => {
		expect(truncate("abcdef", 2, true)).toBe(`a${ELLIPSIS}`);
	});

	test(`a suffix longer than maxLength yields just the suffix: truncate("abcdef", 2, "...") === "..."`, () => {
		expect(truncate("abcdef", 2, "...")).toBe("...");
	});

	test(`maxLength zero with ellipsis yields just the ellipsis: truncate("ab", 0, true) === ELLIPSIS`, () => {
		expect(truncate("ab", 0, true)).toBe(ELLIPSIS);
	});

	test(`maxLength below the suffix length with ellipsis yields just the ellipsis: truncate("abcdef", 1, true) === ELLIPSIS`, () => {
		expect(truncate("abcdef", 1, true)).toBe(ELLIPSIS);
	});

	test(`a negative maxLength clamps to an empty slice: truncate("abcdef", -1) === ""`, () => {
		expect(truncate("abcdef", -1)).toBe("");
	});

	test(`a negative maxLength with a suffix yields just the suffix: truncate("abcdef", -1, "...") === "..."`, () => {
		expect(truncate("abcdef", -1, "...")).toBe("...");
	});

	test(`a negative maxLength on an empty string returns it as-is: truncate("", -1) === ""`, () => {
		expect(truncate("", -1)).toBe("");
	});

	test(`a negative maxLength passes nil through: truncate(null, -1) === null`, () => {
		expect(truncate(null, -1)).toBeNull();
	});

	test(`an explicit empty-string suffix truncates with no marker: truncate("abcdef", 4, "") === "abcd"`, () => {
		expect(truncate("abcdef", 4, "")).toBe("abcd");
	});

	describe("astral characters", () => {

		test(`a cut that would split an astral character backs off: truncate("ab\\u{1F600}cd", 3) === "ab"`, () => {
			expect(truncate("ab\u{1F600}cd", 3)).toBe("ab");
		});

		test(`a cut after a complete astral character does not back off: truncate("\\u{1F600}abcd", 2) === "\\u{1F600}"`, () => {
			expect(truncate("\u{1F600}abcd", 2)).toBe("\u{1F600}");
		});

		test(`multiple astral characters keep their pairs: truncate("\\u{1F600}\\u{1F601}\\u{1F642}", 4) === "\\u{1F600}\\u{1F601}"`, () => {
			expect(truncate("\u{1F600}\u{1F601}\u{1F642}", 4)).toBe("\u{1F600}\u{1F601}");
		});

		test(`a cut inside the first astral character backs off to empty: truncate("\\u{1F600}ab", 1) === ""`, () => {
			expect(truncate("\u{1F600}ab", 1)).toBe("");
		});

		test(`backing off still fits the ellipsis budget: truncate("a\\u{1F600}bc", 3, true) === "a" + ELLIPSIS`, () => {
			expect(truncate("a\u{1F600}bc", 3, true)).toBe(`a${ELLIPSIS}`);
		});

		test(`lengths remain utf-16 code units: truncate("\\u{1F600}abcd", 4) === "\\u{1F600}ab"`, () => {
			expect(truncate("\u{1F600}abcd", 4)).toBe("\u{1F600}ab");
		});

	});

});
