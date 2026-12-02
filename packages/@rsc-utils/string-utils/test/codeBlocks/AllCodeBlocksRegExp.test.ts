import { describe, expect, test } from "vitest";
import { AllCodeBlocksRegExp, AllCodeBlocksRegExpG } from "../../build/index.js";

describe("codeBlocks", () => {
	describe("AllCodeBlocksRegExp", () => {

		test(`single ticks match inline code with groups: "a \`x\` b" yields ticks "\`" and content "x"`, () => {
			const match = "a `x` b".match(AllCodeBlocksRegExp);
			expect(match?.[0]).toBe("`x`");
			expect(match?.groups?.ticks).toBe("`");
			expect(match?.groups?.content).toBe("x");
		});

		test(`single ticks never span a newline: "\`a\\nb\`" does not match`, () => {
			expect("`a\nb`".match(AllCodeBlocksRegExp)).toBeNull();
		});

		test(`double ticks allow single ticks inside but capture them as content`, () => {
			const match = "``a ` b``".match(AllCodeBlocksRegExp);
			expect(match?.[0]).toBe("``a ` b``");
			expect(match?.groups?.ticks).toBe("``");
			expect(match?.groups?.content).toBe("a ` b");
		});

		test(`triple ticks span newlines and inner ticks`, () => {
			const match = "```a\nb```\n```c```".match(AllCodeBlocksRegExp);
			expect(match?.[0]).toBe("```a\nb```");
			expect(match?.groups?.content).toBe("a\nb");
		});

		test(`backslashes escape ticks: "\\\`escaped\\\` \`real\`" only matches "\`real\`"`, () => {
			const matches = [..."\\`escaped\\` `real`".matchAll(AllCodeBlocksRegExpG)].map(m => m[0]);
			expect(matches).toStrictEqual(["`real`"]);
		});

		test(`the global variant finds every block in order: "\`\`\`a\\nb\`\`\`\\n\`\`\`c\`\`\`" yields both triple blocks`, () => {
			const matches = [..."```a\nb```\n```c```".matchAll(AllCodeBlocksRegExpG)].map(m => m[0]);
			expect(matches).toStrictEqual(["```a\nb```", "```c```"]);
		});

		test(`the global variant is stateful for .exec()/.test(): lastIndex walks 3 then 9 over "\`a\` b \`c\`" (consumers must reset)`, () => {
			const lastIndexes: number[] = [];
			while (AllCodeBlocksRegExpG.exec("`a` b `c`")) {
				lastIndexes.push(AllCodeBlocksRegExpG.lastIndex);
			}
			expect(lastIndexes).toStrictEqual([3, 9]);
		});

		test(`the non-global variant is stateless for .test()`, () => {
			expect(AllCodeBlocksRegExp.test("`a`")).toBe(true);
			expect(AllCodeBlocksRegExp.test("`a`")).toBe(true);
		});

	});
});
