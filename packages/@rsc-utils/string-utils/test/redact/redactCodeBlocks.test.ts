import { describe, expect, test } from "vitest";
import { redactCodeBlocks } from "../../build/index.js";

describe("redact", () => {
	describe("redactCodeBlocks", () => {

		describe("empties and passthroughs", () => {

			test(`null is returned as-is`, () => {
				expect(redactCodeBlocks(null)).toBeNull();
			});

			test(`undefined is returned as-is`, () => {
				expect(redactCodeBlocks(undefined)).toBeUndefined();
			});

			test(`empty string is returned as-is even with options (the !content guard runs first)`, () => {
				expect(redactCodeBlocks("")).toBe("");
				expect(redactCodeBlocks("", "&")).toBe("");
				expect(redactCodeBlocks("", { char:"&", complete:true })).toBe("");
			});

			test(`text without code blocks is returned as-is, with any options`, () => {
				expect(redactCodeBlocks("nothing")).toBe("nothing");
				expect(redactCodeBlocks("nothing", "&")).toBe("nothing");
				expect(redactCodeBlocks("nothing", { complete:true })).toBe("nothing");
				expect(redactCodeBlocks("nothing", { char:"&", complete:true })).toBe("nothing");
			});

			test(`explicit undefined/empty options behave exactly like the defaults`, () => {
				const input = "before `single` after";
				expect(redactCodeBlocks(input, undefined)).toBe("before `******` after");
				expect(redactCodeBlocks(input, {})).toBe("before `******` after");
			});

		});

		describe("tick depths", () => {

			test(`single ticks: "before \`single\` after" becomes "before \`******\` after"`, () => {
				expect(redactCodeBlocks("before `single` after")).toBe("before `******` after");
			});

			test(`single ticks with char "&": every content char becomes &`, () => {
				expect(redactCodeBlocks("before `single` after", "&")).toBe("before `&&&&&&` after");
			});

			test(`complete:true redacts the ticks too: "before \`single\` after" becomes "before ******** after"`, () => {
				expect(redactCodeBlocks("before `single` after", { complete:true })).toBe("before ******** after");
			});

			test(`char "&" with complete:true uses & for ticks and content alike`, () => {
				expect(redactCodeBlocks("before `single` after", { char:"&", complete:true })).toBe("before &&&&&&&& after");
			});

			test(`double ticks keep their pair: "before \`\`double\`\` after" becomes "before \`\`******\`\` after"`, () => {
				expect(redactCodeBlocks("before ``double`` after")).toBe("before ``******`` after");
			});

			test(`double ticks with char "&"`, () => {
				expect(redactCodeBlocks("before ``double`` after", "&")).toBe("before ``&&&&&&`` after");
			});

			test(`double ticks complete:true (2+6+2 = 10 chars)`, () => {
				expect(redactCodeBlocks("before ``double`` after", { complete:true })).toBe("before ********** after");
			});

			test(`double ticks char "&" complete:true`, () => {
				expect(redactCodeBlocks("before ``double`` after", { char:"&", complete:true })).toBe("before &&&&&&&&&& after");
			});

			test(`triple ticks keep their triple: "before \`\`\`triple\`\`\` after"`, () => {
				expect(redactCodeBlocks("before ```triple``` after")).toBe("before ```******``` after");
			});

			test(`triple ticks with char "&"`, () => {
				expect(redactCodeBlocks("before ```triple``` after", "&")).toBe("before ```&&&&&&``` after");
			});

			test(`triple ticks complete:true (3+6+3 = 12 chars)`, () => {
				expect(redactCodeBlocks("before ```triple``` after", { complete:true })).toBe("before ************ after");
			});

			test(`triple ticks char "&" complete:true`, () => {
				expect(redactCodeBlocks("before ```triple``` after", { char:"&", complete:true })).toBe("before &&&&&&&&&&&& after");
			});

			test(`mixed depths in one string redact independently`, () => {
				const input = "`one` and ``two`` and ```three``` and ```mixed `up` some```";
				expect(redactCodeBlocks(input)).toBe("`***` and ``***`` and ```*****``` and ```***************```");
			});

			test(`mixed depths with char "&"`, () => {
				const input = "`one` and ``two`` and ```three``` and ```mixed `up` some```";
				expect(redactCodeBlocks(input, "&")).toBe("`&&&` and ``&&&`` and ```&&&&&``` and ```&&&&&&&&&&&&&&&```");
			});

			test(`mixed depths complete:true flattens every tick into the run`, () => {
				const input = "`one` and ``two`` and ```three``` and ```mixed `up` some```";
				expect(redactCodeBlocks(input, { complete:true })).toBe("***** and ******* and *********** and *********************");
			});

			test(`mixed depths char "&" complete:true`, () => {
				const input = "`one` and ``two`` and ```three``` and ```mixed `up` some```";
				expect(redactCodeBlocks(input, { char:"&", complete:true })).toBe("&&&&& and &&&&&&& and &&&&&&&&&&& and &&&&&&&&&&&&&&&&&&&&&");
			});

		});

		describe("option chars", () => {

			test(`contentChar redacts content differently from the ticks: "\`ab\`" with contentChar "#" becomes "\`##\`"`, () => {
				expect(redactCodeBlocks("`ab`", { char:"*", contentChar:"#" })).toBe("`##`");
			});

			test(`complete:true with punctuationChar "!" redacts the ticks as ! but keeps "*" for content: "\`ab\`" becomes "!**!"`, () => {
				expect(redactCodeBlocks("`ab`", { complete:true, punctuationChar:"!" })).toBe("!**!");
			});

		});

		describe("escaped ticks (moved from the misplaced test/codeBlocks file)", () => {

			test(`two blocks redact independently: " hi \`redacted\` no \`shit\` "`, () => {
				expect(redactCodeBlocks(" hi `redacted` no `shit` ")).toBe(" hi `********` no `****` ");
			});

			test(`backslash-escaped ticks are skipped entirely: " \\\`notredacted\\\` \`hi\` go "`, () => {
				expect(redactCodeBlocks(" \\`notredacted\\` `hi` go ")).toBe(" \\`notredacted\\` `**` go ");
			});

			test(`digits and mixed depths around escapes: "\`0\` \`\`redacted\`\` \\\`9\`"`, () => {
				expect(redactCodeBlocks("`0` ``redacted`` \\`9`")).toBe("`*` ``********`` \\`9`");
			});

			test(`escaped ticks adjacent to a real double-tick block: " \\\`\`redacted\`\\\` "`, () => {
				expect(redactCodeBlocks(" \\``redacted`\\` ")).toBe(" \\``********`\\` ");
			});

			test(`escaped ticks inside the content of a single-tick block are consumed as content: " \`\\\`redacted\\\`\` " becomes "\`************\`"`, () => {
				expect(redactCodeBlocks(" `\\`redacted\\`` ")).toBe(" `************` ");
			});

			test(`triple ticks around a word: " \`\`\`redacted\`\`\` "`, () => {
				expect(redactCodeBlocks(" ```redacted``` ")).toBe(" ```********``` ");
			});

			test(`triple-tick block spanning a newline redacts the newline as one char too`, () => {
				expect(redactCodeBlocks(" ```redacted\nredacted``` ")).toBe(" ```*****************``` ");
			});

			test(`escaped triple opener with real double ticks: " \\\`\`\`redacted\`\`\\\` "`, () => {
				expect(redactCodeBlocks(" \\```redacted``\\` ")).toBe(" \\```********``\\` ");
			});

			test(`escaped tick then double-tick block: " \`\\\`\`notredacted\`\\\`\` " becomes "\`**\`notredacted\`**\`"`, () => {
				expect(redactCodeBlocks(" `\\``notredacted`\\`` ")).toBe(" `**`notredacted`**` ");
			});

			test(`escaped opener/closer around a double-tick block: " \\\`\`\\\`redacted\`\`\\\` "`, () => {
				expect(redactCodeBlocks(" \\``\\`redacted``\\` ")).toBe(" \\``**********``\\` ");
			});

		});

		describe("forEach/map callbacks", () => {

			test(`works as a map callback; the index and array args are ignored`, () => {
				expect(["before `single` after"].map(redactCodeBlocks)).toStrictEqual(["before `******` after"]);
			});

			test(`works as a forEach callback without throwing`, () => {
				expect(() => ["before `single` after"].forEach(redactCodeBlocks)).not.toThrow();
			});

		});

	});
});
