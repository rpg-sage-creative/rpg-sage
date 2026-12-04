import { describe, expect, test } from "vitest";
import { wrapUrls } from "../../build/index.js";

describe("url", () => {
	describe("wrapUrls", () => {
		test("a bare url in content is wrapped", () => {
			expect(wrapUrls("see https://google.com end")).toBe("see <https://google.com> end");
		});

		test("an already-wrapped url is left alone", () => {
			expect(wrapUrls("see <https://one.com> end")).toBe("see <https://one.com> end");
		});

		test("multiple urls are each wrapped", () => {
			expect(wrapUrls("see https://google.com and <https://one.com> end")).toBe("see <https://google.com> and <https://one.com> end");
		});

		test("null passes through the falsy guard", () => {
			expect(wrapUrls(null)).toBeNull();
		});

		test("undefined passes through the falsy guard", () => {
			expect(wrapUrls(undefined)).toBeUndefined();
		});

		test("an empty string passes through the falsy guard", () => {
			expect(wrapUrls("")).toBe("");
		});

		test("content without urls is returned unchanged", () => {
			expect(wrapUrls("hello there")).toBe("hello there");
		});

		test("a url with path, query and anchor is wrapped whole", () => {
			expect(wrapUrls("a https://google.com/a?b=1#c b")).toBe("a <https://google.com/a?b=1#c> b");
		});

		test("QUIRK: a comma in the path truncates the match — only the prefix is wrapped", () => {
			expect(wrapUrls("https://google.com/x,y")).toBe("<https://google.com/x>,y");
		});

		test("urls on separate lines are both wrapped", () => {
			expect(wrapUrls("https://a.one\nhttps://b.two")).toBe("<https://a.one>\n<https://b.two>");
		});

		test("a url glued to parentheses is wrapped inside them", () => {
			expect(wrapUrls("(https://google.com)")).toBe("(<https://google.com>)");
		});
	});
});
