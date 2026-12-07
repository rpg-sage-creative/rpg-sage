import { describe, expect, test } from "vitest";
import { htmlToMarkdown } from "../../build/index.js";

// TYPING GAP: the string-openMarkdown overload is marked @internal in src, so stripInternal drops it from the emitted .d.ts — only the handler overload remains typed. The runtime still accepts both forms; tests cast to reach the string form.
type HtmlToMarkdownHandler = (innerHtml: string, attributes: Map<string, string>, nodeName: Lowercase<string>, outerHtml: string) => string;

describe("markdown", () => {
	describe("htmlToMarkdown", () => {

		test(`handler form wraps blockquote inner lines: "this <blockquote>block quoted</blockquote> text"`, () => {
			const handler = (innerHtml: string) => "\n" + innerHtml.split("\n").map(s => "> " + s).join("\n") + "\n";
			expect(htmlToMarkdown("this <blockquote>block quoted</blockquote> text", "blockquote", handler)).toBe("this \n> block quoted\n text");
		});

		test(`string form mirrors the markdown: htmlToMarkdown("this <b>bold</b> text", "b", "**") === "this **bold** text"`, () => {
			expect(htmlToMarkdown("this <b>bold</b> text", "b", "**" as unknown as HtmlToMarkdownHandler)).toBe("this **bold** text");
		});

		test(`only the requested element converts: element "b" leaves <strong> untouched`, () => {
			expect(htmlToMarkdown("<b>bold</b> and <strong>strong</strong> text", "b", "**" as unknown as HtmlToMarkdownHandler)).toBe("**bold** and <strong>strong</strong> text");
		});

		test(`the other element converts when requested: element "strong" leaves <b> untouched`, () => {
			expect(htmlToMarkdown("<b>bold</b> and <strong>strong</strong> text", "strong", "**" as unknown as HtmlToMarkdownHandler)).toBe("<b>bold</b> and **strong** text");
		});

		test(`comments are NOT stripped when an element filter is given (comment alternative only exists in the unfiltered regex)`, () => {
			expect(htmlToMarkdown("x <!-- c --> y", "b|img", "**" as unknown as HtmlToMarkdownHandler)).toBe("x <!-- c --> y");
		});

		test(`self-closing elements reach the handler with parsed attributes: <img src='a'> yields "[a]"`, () => {
			expect(htmlToMarkdown("<img src='a'>", "img", (inner, atts) => `[${atts.get("src")}]`)).toBe("[a]");
		});

		test(`elements outside the filter pass through untouched: <div> with element "b"`, () => {
			expect(htmlToMarkdown("<div>x</div>", "b", "**" as unknown as HtmlToMarkdownHandler)).toBe("<div>x</div>");
		});

		test(`empty text is returned as-is (early guard)`, () => {
			expect(htmlToMarkdown("", "b", "**" as unknown as HtmlToMarkdownHandler)).toBe("");
		});

	});
});
