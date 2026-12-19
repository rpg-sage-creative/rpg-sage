import { describe, expect, test } from "vitest";
import { processSortTag } from "../../../../../../build/sage-lib/sage/commands/dialog/chat/processSortTag.js";

describe("processSortTag", () => {

	describe("sorting", () => {

		test("the default sort is descending by number", () => {
			expect(processSortTag("<sort>\n1 a\n2 b</sort>")).toBe("2 b\n1 a");
		});

		test("the asc attribute reverses the order", () => {
			expect(processSortTag("<sort asc>\n1 a\n2 b</sort>")).toBe("1 a\n2 b");
		});

		test("ties break by value in the same direction", () => {
			expect(processSortTag("<sort>\n5 b\n5 a</sort>")).toBe("5 b\n5 a");
		});

		test("the hide attribute drops the numbers but keeps the sort", () => {
			expect(processSortTag("<sort hide>\n5 foo\n3 bar</sort>")).toBe("foo\nbar");
		});

		test("unnumbered lines sort above numbered ones", () => {
			const output = processSortTag("<sort>\nzzz\naaa\n5 foo</sort>");
			const lines = output.split("\n");
			expect(lines[2]).toBe("5 foo");
			// QUIRK: the comparator returns -1 for BOTH orders of two unnumbered lines, so their
			// relative order is implementation-defined (V8 reverses them) — pin the position, not the order
			expect(lines.slice(0, 2).sort()).toEqual(["aaa", "zzz"]);
		});

		test("a mathematical minus (U+2212) is corrected before sorting", () => {
			expect(processSortTag("<sort>\n\u22125 neg\n3 bar</sort>")).toBe("3 bar\n-5 neg");
		});

		test("HTML tags are stripped from lines before parsing", () => {
			expect(processSortTag("<sort>\n<b>5</b> foo</sort>")).toBe("5 foo");
		});

	});

	describe("spoiler lines", () => {

		test("a closed-pipe number renders as ? and still sorts by its value", () => {
			expect(processSortTag("<sort>\n||5|| hidden\n3 bar</sort>")).toBe("? hidden\n3 bar");
		});

		test("spaces inside the pipes are trimmed", () => {
			expect(processSortTag("<sort>\n|| 5 || hidden</sort>")).toBe("? hidden");
		});

		test("spoilers interleave with plain numbers by value", () => {
			expect(processSortTag("<sort>\n||9|| a\n5 b\n||1|| c</sort>")).toBe("? a\n5 b\n? c");
		});

		test("QUIRK: an unclosed '||5 hidden' is NOT a spoiler — it stays an unnumbered line above the sorted ones", () => {
			expect(processSortTag("<sort>\n||5 hidden\n3 bar</sort>")).toBe("||5 hidden\n3 bar");
		});

	});

	describe("slicing", () => {

		test('top="1" keeps the first line after sorting', () => {
			expect(processSortTag('<sort top="1">\n5 a\n3 b</sort>')).toBe("5 a");
		});

		test('bottom="1" keeps the last line after sorting', () => {
			expect(processSortTag('<sort bottom="1">\n5 a\n3 b</sort>')).toBe("3 b");
		});

		test('a count of 0 disables slicing', () => {
			expect(processSortTag('<sort top="0">\n5 a\n3 b</sort>')).toBe("5 a\n3 b");
		});

		test("quoted counts work like bare ones", () => {
			expect(processSortTag('<sort top="2">\n5 a\n3 b\n1 c</sort>')).toBe("5 a\n3 b");
		});

	});

	describe("tokenization", () => {

		test("content without a sort tag passes through untouched", () => {
			expect(processSortTag("plain text")).toBe("plain text");
		});

		test("code blocks protect their contents", () => {
			expect(processSortTag("```\n<sort>\n1 a\n2 b</sort>\n```")).toBe("```\n<sort>\n1 a\n2 b</sort>\n```");
		});

		test("empty content yields an empty string", () => {
			expect(processSortTag("")).toBe("");
		});

		test("text around the tag is preserved", () => {
			expect(processSortTag("before <sort>\n1 a\n2 b</sort> after")).toBe("before 2 b\n1 a after");
		});

	});

});