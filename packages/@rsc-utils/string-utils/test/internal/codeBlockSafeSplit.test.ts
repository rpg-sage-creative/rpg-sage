import * as codeBlockSafeSplitModule from "../../build/codeBlocks/codeBlockSafeSplit.js";
import { describe, expect, test } from "vitest";

// TYPING GAP: codeBlockSafeSplit is @internal, so stripInternal drops it from the emitted .d.ts (export {}) — but the runtime export remains.
const { codeBlockSafeSplit } = codeBlockSafeSplitModule as unknown as {
	codeBlockSafeSplit: (value: string, splitter: string | RegExp, options?: { limit?: number }) => string[];
};

describe("internal", () => {
	describe("codeBlockSafeSplit", () => {

		test(`plain text splits like String.split: "a\\nb\\nc" becomes ["a","b","c"]`, () => {
			expect(codeBlockSafeSplit("a\nb\nc", "\n")).toStrictEqual(["a", "b", "c"]);
		});

		test(`limit slices the result: codeBlockSafeSplit("a\\nb\\nc", "\\n", { limit:2 }) === ["a","b"]`, () => {
			expect(codeBlockSafeSplit("a\nb\nc", "\n", { limit:2 })).toStrictEqual(["a", "b"]);
		});

		test(`newlines inside triple-tick blocks are protected: "x \`\`\`a\\nb\`\`\` y" stays one piece`, () => {
			expect(codeBlockSafeSplit("x ```a\nb``` y", "\n")).toStrictEqual(["x ```a\nb``` y"]);
		});

		test(`string splitters are treated as literals, not regex source: splitting "a.b.c" on "." yields ["a","b","c"]`, () => {
			expect(codeBlockSafeSplit("a.b.c", ".")).toStrictEqual(["a", "b", "c"]);
		});

		test(`multi-character string splitters work: "a::b::c" splits into three`, () => {
			expect(codeBlockSafeSplit("a::b::c", "::")).toStrictEqual(["a", "b", "c"]);
		});

		test(`RegExp splitters are accepted directly: "a1b2c" split on /\\d/ yields ["a","b","c"]`, () => {
			expect(codeBlockSafeSplit("a1b2c", /\d/)).toStrictEqual(["a", "b", "c"]);
		});

		test(`empty input returns a single empty string (like String.split)`, () => {
			expect(codeBlockSafeSplit("", "\n")).toStrictEqual([""]);
		});

		test(`trailing splitter produces a trailing empty string: "a\\n" becomes ["a",""]`, () => {
			expect(codeBlockSafeSplit("a\n", "\n")).toStrictEqual(["a", ""]);
		});

	});
});
