import { describe, expect, test } from "vitest";
import { wrapUrl } from "../../build/index.js";

describe("url", () => {
	describe("wrapUrl", () => {
		test("a bare url is wrapped in angle brackets", () => {
			expect(wrapUrl("https://google.com")).toBe("<https://google.com>");
		});

		test("an already-wrapped url is left alone", () => {
			expect(wrapUrl("<https://google.com>")).toBe("<https://google.com>");
		});

		test("null passes through the falsy guard", () => {
			expect(wrapUrl(null)).toBeNull();
		});

		test("undefined passes through the falsy guard", () => {
			expect(wrapUrl(undefined)).toBeUndefined();
		});

		test("an empty string passes through the falsy guard", () => {
			expect(wrapUrl("")).toBe("");
		});

		test("QUIRK: non-urls pass through — only anchored urls are wrapped", () => {
			expect(wrapUrl("not a url")).toBe("not a url");
		});

		test("an ftp url is wrapped", () => {
			expect(wrapUrl("ftp://example.com/x")).toBe("<ftp://example.com/x>");
		});

		test("QUIRK: a file url is not in the protocol list, so it passes through", () => {
			expect(wrapUrl("file:///tmp/x")).toBe("file:///tmp/x");
		});

		test("QUIRK: a 1-digit port fails the url regex, so localhost:1 passes through", () => {
			expect(wrapUrl("http://localhost:1")).toBe("http://localhost:1");
		});

		test("a localhost url with a normal port is wrapped", () => {
			expect(wrapUrl("http://localhost:8080")).toBe("<http://localhost:8080>");
		});

		test("a url with a path, query and anchor is wrapped whole", () => {
			expect(wrapUrl("https://google.com/a?b=1#c")).toBe("<https://google.com/a?b=1#c>");
		});

		test("QUIRK: a url padded with spaces is not anchored, so it is not wrapped", () => {
			expect(wrapUrl(" https://google.com ")).toBe(" https://google.com ");
		});

		test("an ipv4 host is wrapped", () => {
			expect(wrapUrl("http://127.0.0.1:8080/x")).toBe("<http://127.0.0.1:8080/x>");
		});

		test("an ftp url is wrapped", () => {
			expect(wrapUrl("ftp://example.com/x")).toBe("<ftp://example.com/x>");
		});

		test("QUIRK: a file url is not in the protocol list, so it passes through", () => {
			expect(wrapUrl("file:///tmp/x")).toBe("file:///tmp/x");
		});
	});
});
