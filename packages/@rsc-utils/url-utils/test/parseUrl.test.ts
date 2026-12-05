import { describe, expect, test } from "vitest";
import { parseUrl } from "../build/index.js";

describe("url", () => {

	describe("parseUrl()", () => {

		test(`parses absolute urls`, () => {
			const url = parseUrl(`https://google.com:8443/q?a=b#h`);
			expect(url?.protocol).toBe(`https:`);
			expect(url?.hostname).toBe(`google.com`);
			expect(url?.port).toBe(`8443`);
			expect(url?.pathname).toBe(`/q`);
			expect(url?.search).toBe(`?a=b`);
			expect(url?.hash).toBe(`#h`);
		});

		test(`normalizes case and drops default ports`, () => {
			expect(parseUrl(`HTTP://EXAMPLE.COM:80/A`)?.href).toBe(`http://example.com/A`);
			expect(parseUrl(`https://google.com:443/`)?.href).toBe(`https://google.com/`);
		});

		test(`parses file, ftp and javascript protocols`, () => {
			expect(parseUrl(`file:///tmp/x`)?.protocol).toBe(`file:`);
			expect(parseUrl(`ftp://google.com/x`)?.protocol).toBe(`ftp:`);
			expect(parseUrl(`javascript:alert(1)`)?.protocol).toBe(`javascript:`);
		});

		test(`trims surrounding whitespace`, () => {
			expect(parseUrl(` https://google.com `)?.hostname).toBe(`google.com`);
		});

		test(`accepts what the UrlRegExp rejects`, () => {
			expect(parseUrl(`http://google.com:8/x`)?.port).toBe(`8`);
			expect(parseUrl(`http://[::1]:8080/x`)?.hostname).toBe(`[::1]`);
			expect(parseUrl(`https://google.com/q?fields=a,b&q=(bold)`)?.search).toBe(`?fields=a,b&q=(bold)`);
		});

		test(`returns null for values that are not absolute urls`, () => {
			expect(parseUrl(`google.com`)).toBeNull();
			expect(parseUrl(`localhost:8080/x`)).not.toBeNull(); // WHATWG reads "localhost:" as a scheme; resolveUrl handles bare hosts
			expect(parseUrl(`http://`)).toBeNull();
			expect(parseUrl(`https://google.com:99999/`)).toBeNull();
			expect(parseUrl(`https://not a url`)).toBeNull();
		});

		test(`returns null for non-string values without throwing`, () => {
			expect(parseUrl(null)).toBeNull();
			expect(parseUrl(undefined)).toBeNull();
			expect(parseUrl(42)).toBeNull();
			expect(parseUrl({})).toBeNull();
		});

		test(`resolves relative values against a base`, () => {
			expect(parseUrl(`/path/x`, `https://google.com`)?.href).toBe(`https://google.com/path/x`);
			expect(parseUrl(`/path/x`)).toBeNull();
		});

	});

});
