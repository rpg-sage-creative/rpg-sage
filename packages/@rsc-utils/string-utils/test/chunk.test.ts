import { describe, expect, test } from "vitest";
import { chunk } from "../build/index.js";

describe("chunk", () => {

	describe("maxChunkLength number", () => {

		test(`everything that fits stays in one chunk (max 2000)`, () => {
			const input = "this is\n a sentence\n that has a\n bunch of words.";
			expect(chunk(input, { maxChunkLength:2000 })).toStrictEqual([input]);
		});

		test(`multi-line input splits on lines first; word-split continuation chunks start without a leading space`, () => {
			const input = "this is\n a sentence\n that has a\n bunch of words.";
			expect(chunk(input, { maxChunkLength:15 })).toStrictEqual(["this is", " a sentence", " that has a", "bunch of", "words."]);
		});

		test(`a single long line splits on spaces; continuation chunks start without a leading space`, () => {
			expect(chunk("this is a sentence that has a bunch of words.", { maxChunkLength:15 })).toStrictEqual(["this is a", "sentence that", "has a bunch of", "words."]);
		});

		test(`a word longer than maxChunkLength overflows its chunk anyway: 10 words at max 12`, () => {
			expect(chunk("one two three four five six seven eight nine ten", { maxChunkLength:12 })).toStrictEqual(["one two", "three four", "five six", "seven eight", "nine ten"]);
		});

		test(`a code block longer than maxChunkLength is kept intact and gets its own chunk, without an empty leading chunk`, () => {
			expect(chunk("`a b c d e f g h` next", { maxChunkLength:6 })).toStrictEqual(["`a b c d e f g h`", "next"]);
		});

		test(`a whitespace-only line too long for its own chunk contributes no chunks`, () => {
			expect(chunk("a\n   \nb", { maxChunkLength:2 })).toStrictEqual(["a", "b"]);
		});

		test(`blank lines are joined into the surrounding chunk when they fit (max 50)`, () => {
			expect(chunk("a\n\nb", { maxChunkLength:50 })).toStrictEqual(["a\n\nb"]);
		});

	});

	describe("maxChunkLength callback", () => {

		test(`the callback receives the chunk index and can vary each limit: (i)=> i===0 ? 5 : 8`, () => {
			expect(chunk("aaa bb ccc dd", { maxChunkLength:(i) => i === 0 ? 5 : 8 })).toStrictEqual(["aaa", "bb ccc", "dd"]);
		});

	});

	describe("custom splitters/joiners", () => {

		test(`lineSplitter/wordSplitter/newLineCharacter/spaceCharacter are all honored: semicolons, commas and a pipe joiner`, () => {
			expect(chunk("a,b;c.d;e", { lineSplitter:";", wordSplitter:",", newLineCharacter:"|", spaceCharacter:"~", maxChunkLength:4 })).toStrictEqual(["a,b", "c.d", "e"]);
		});

	});

	describe("no chunking (maxChunkLength missing or <= 0)", () => {

		test(`without maxChunkLength the input is only split on newlines`, () => {
			expect(chunk("a\nb", {})).toStrictEqual(["a", "b"]);
		});

		test(`options omitted entirely still splits lines as-is`, () => {
			expect(chunk("a\nb")).toStrictEqual(["a", "b"]);
		});

	});

	describe("trim", () => {

		test(`without trim, whitespace is preserved (no chunking path)`, () => {
			expect(chunk("  a  \n\tb\t")).toStrictEqual(["  a  ", "\tb\t"]);
		});

		test(`trim:false behaves like omitting it`, () => {
			expect(chunk("  a  ", { trim:false })).toStrictEqual(["  a  "]);
		});

		test(`trim:true trims both ends of each line (no chunking path)`, () => {
			expect(chunk("  a  \n\tb\t", { trim:true })).toStrictEqual(["a", "b"]);
		});

		test(`trim:"start" only removes leading whitespace`, () => {
			expect(chunk("  a  \n  b  ", { trim:"start" })).toStrictEqual(["a  ", "b  "]);
		});

		test(`trim:"end" only removes trailing whitespace`, () => {
			expect(chunk("  a  \n  b  ", { trim:"end" })).toStrictEqual(["  a", "  b"]);
		});

		test(`trim:true on chunked output removes the leading-space continuation quirk`, () => {
			const input = "this is\n a sentence\n that has a\n bunch of words.";
			expect(chunk(input, { maxChunkLength:15, trim:true })).toStrictEqual(["this is", "a sentence", "that has a", "bunch of", "words."]);
		});

		test(`trim:true cleans the continuation space after an oversized code block`, () => {
			expect(chunk("`a b c d e f g h` next", { maxChunkLength:6, trim:true })).toStrictEqual(["`a b c d e f g h`", "next"]);
		});

	});

	describe("forEach/map callbacks", () => {

		test(`works as a map callback; the index and array args are ignored`, () => {
			expect(["a\nb", "c"].map(chunk)).toStrictEqual([["a", "b"], ["c"]]);
		});

		test(`works as a forEach callback without throwing`, () => {
			expect(() => ["a\nb"].forEach(chunk)).not.toThrow();
		});

	});

	describe("empty input", () => {

		test(`an empty string returns [] (the trim()ed input "" hits the length guard)`, () => {
			expect(chunk(" \t \n ".trim(), { maxChunkLength:2000 })).toStrictEqual([]);
		});

		test(`undefined returns []`, () => {
			expect(chunk(undefined, { maxChunkLength:2000 })).toStrictEqual([]);
		});

	});

});
