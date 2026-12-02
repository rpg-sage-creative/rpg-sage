import { describe, expect, test } from "vitest";
import { getCodeBlockSafeSplitter } from "../../build/index.js";

describe("codeBlocks", () => {
	describe("getCodeBlockSafeSplitter", () => {

		test(`limit behaves like String.split: 3 of "first\\nsecond\\nthird\\nfourth\\nfifth"`, () => {
			expect("first\nsecond\nthird\nfourth\nfifth".split(getCodeBlockSafeSplitter("\n"), 3)).toStrictEqual(["first", "second", "third"]);
		});

		test(`consecutive newlines produce empty entries: "\\n\\n\\n\\n" becomes five empties`, () => {
			expect("\n\n\n\n".split(getCodeBlockSafeSplitter())).toStrictEqual(["", "", "", "", ""]);
		});

		test(`no newline yields a single entry: "only"`, () => {
			expect("only".split(getCodeBlockSafeSplitter())).toStrictEqual(["only"]);
		});

		test(`leading newline keeps the empty first entry: "\\nsecond"`, () => {
			expect("\nsecond".split(getCodeBlockSafeSplitter())).toStrictEqual(["", "second"]);
		});

		test(`plain two-line split: "first\\nsecond"`, () => {
			expect("first\nsecond".split(getCodeBlockSafeSplitter())).toStrictEqual(["first", "second"]);
		});

		test(`blank line between: "first\\n\\nthird"`, () => {
			expect("first\n\nthird".split(getCodeBlockSafeSplitter())).toStrictEqual(["first", "", "third"]);
		});

		test(`single-tick block protects its newline: "start \`left\\nright\` end" splits outside only`, () => {
			expect("start `left\nright` end".split(getCodeBlockSafeSplitter())).toStrictEqual(["start `left", "right` end"]);
		});

		test(`single-tick block on its own line: "first\\n\`left\\nright\`\\nthird"`, () => {
			expect("first\n`left\nright`\nthird".split(getCodeBlockSafeSplitter())).toStrictEqual(["first", "`left", "right`", "third"]);
		});

		test(`double-tick block does not protect newlines: "first\\n\`\`left\\nright\`\`\\nthird"`, () => {
			expect("first\n``left\nright``\nthird".split(getCodeBlockSafeSplitter())).toStrictEqual(["first", "``left", "right``", "third"]);
		});

		test(`triple-tick block protects its newline: "first\\n\`\`\`left\\nright\`\`\`\\nthird"`, () => {
			expect("first\n```left\nright```\nthird".split(getCodeBlockSafeSplitter())).toStrictEqual(["first", "```left\nright```", "third"]);
		});

		test(`double tick with inner single tick: "first\\n\`\`left\`\\nright\`\`\\nthird"`, () => {
			expect("first\n``left`\nright``\nthird".split(getCodeBlockSafeSplitter())).toStrictEqual(["first", "``left`", "right``", "third"]);
		});

		test(`unbalanced ticks mid-word do not confuse the splitter: "fir\`\`st\\n\`left\\nright\`\`\\nthird"`, () => {
			expect("fir``st\n`left\nright``\nthird".split(getCodeBlockSafeSplitter())).toStrictEqual(["fir``st", "`left", "right``", "third"]);
		});

		test(`a messy mix of stray ticks and one real code block splits like String.split around the block`, () => {
			expect(";\n```jk\nl;kj\n```\nj`\nkj;`\njk`\njk;`\nk;lj`k\n;`;\njkl`\n".split(getCodeBlockSafeSplitter())).toStrictEqual([";", "```jk\nl;kj\n```", "j`", "kj;`", "jk`", "jk;`", "k;lj`k", ";`;", "jkl`", ""]);
		});

		test(`dice-roll style lines with inline code: single-tick block still splits on its newline`, () => {
			expect("pc::Well?\n`hoobla::What?`\ngm::...and `there\nthey` waited ...".split(getCodeBlockSafeSplitter())).toStrictEqual(["pc::Well?", "`hoobla::What?`", "gm::...and `there", "they` waited ..."]);
		});

		test(`same lines but the triple-tick block keeps its newline: one joined entry`, () => {
			expect("pc::Well?\n`hoobla::What?`\ngm::...and ```there\nthey``` waited ...".split(getCodeBlockSafeSplitter())).toStrictEqual(["pc::Well?", "`hoobla::What?`", "gm::...and ```there\nthey``` waited ..."]);
		});

		test(`default splitter is "\\n" (no argument needed)`, () => {
			expect("a\nb".split(getCodeBlockSafeSplitter())).toStrictEqual(["a", "b"]);
		});

		test(`limit applies on the code-block path too: "a\\n\`x\`\\nb\\nc" with limit 2 === ["a","\`x\`"]`, () => {
			expect("a\n`x`\nb\nc".split(getCodeBlockSafeSplitter("\n"), 2)).toStrictEqual(["a", "`x`"]);
		});

		test(`custom string splitter: "a::b" split on "::" via the splitter object`, () => {
			expect("a::b".split(getCodeBlockSafeSplitter("::"))).toStrictEqual(["a", "b"]);
		});

	});
});
