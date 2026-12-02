import * as matchCodeBlocksModule from "../../build/codeBlocks/matchCodeBlocks.js";
import { describe, expect, test } from "vitest";

// TYPING GAP: matchCodeBlocks is @internal, so stripInternal drops it from the emitted .d.ts (export {}) — but the runtime export remains.
const { matchCodeBlocks } = matchCodeBlocksModule as unknown as {
	matchCodeBlocks: (content: string) => { index:number; length:number; match:string; ticks:string; content:string }[];
};

describe("internal", () => {
	describe("matchCodeBlocks", () => {

		test(`finds every block with its position, ticks and content`, () => {
			expect(matchCodeBlocks("x `one` y ``two`` z")).toStrictEqual([
				{ index:2, length:5, match:"`one`", ticks:"`", content:"one" },
				{ index:10, length:7, match:"``two``", ticks:"``", content:"two" }
			]);
		});

		test(`backslash-escaped ticks are not code blocks: "\\\`x\\\` y" yields []`, () => {
			expect(matchCodeBlocks("\\`x\\` y")).toStrictEqual([]);
		});

		test(`empty input yields []`, () => {
			expect(matchCodeBlocks("")).toStrictEqual([]);
		});

		test(`a single-tick block inside a triple-tick block is one match, not two`, () => {
			const matches = matchCodeBlocks("```a `b` c```");
			expect(matches).toHaveLength(1);
			expect(matches[0]?.content).toBe("a `b` c");
		});

	});
});
