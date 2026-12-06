import { captureRegExp, wrapExactRegExp } from "@rsc-utils/regexp-utils";
import { describe, expect, test } from "vitest";
import { AnchoredUrlRegExp, UrlRegExp, UrlRegExpG } from "../build/index.js";

describe("url", () => {

	describe("UrlRegExp", () => {

		test(`matches a full http url with query and anchor`, () => {
			expect(UrlRegExp.test(`http://google.com/q?word=text#marked`)).toBe(true);
			expect(String(UrlRegExp.exec(`http://google.com/q?word=text#marked`))).toBe(`http://google.com/q?word=text#marked`);
		});

		test(`matches a full https url with port`, () => {
			expect(UrlRegExp.test(`https://google.com:80/q?word=text#marked`)).toBe(true);
			expect(String(UrlRegExp.exec(`https://google.com:80/q?word=text#marked`))).toBe(`https://google.com:80/q?word=text#marked`);
		});

		test(`has no named capture groups by default`, () => {
			expect(UrlRegExp.exec(`http://google.com/q?word=text#marked`)?.groups).toBeUndefined();
		});

		test(`is case insensitive`, () => {
			expect(UrlRegExp.flags).toContain(`i`);
			expect(UrlRegExp.test(`HTTP://GOOGLE.COM`)).toBe(true);
		});

		test(`finds a url inside surrounding text when not anchored`, () => {
			expect(UrlRegExp.test(`s http://google.com:80/q?word=text#marked`)).toBe(true);
			expect(String(UrlRegExp.exec(`s http://google.com:80/q?word=text#marked`))).toBe(`http://google.com:80/q?word=text#marked`);
		});

		test(`stops before an over-long port when not anchored`, () => {
			// the old regex extracted ":65535" from ":655350" - a wrong-port url; now the match ends at the host
			expect(String(UrlRegExp.exec(`https://google.com:655350/q?word=text#marked`))).toBe(`https://google.com`);
		});

		test(`rejects non-http protocols`, () => {
			expect(UrlRegExp.test(`ftp://google.com:80/q?word=text#marked`)).toBe(false);
			expect(UrlRegExp.exec(`ftp://google.com:80/q?word=text#marked`)).toBeNull();
			expect(UrlRegExp.test(`sftp://google.com:80/q?word=text#marked`)).toBe(false);
			expect(UrlRegExp.test(`ftps://google.com:80/q?word=text#marked`)).toBe(false);
			expect(UrlRegExp.exec(`ftps://google.com:80/q?word=text#marked`)).toBeNull();
			expect(UrlRegExp.test(`shttp://google.com:80/q?word=text#marked`)).toBe(false);
			expect(UrlRegExp.exec(`shttp://google.com:80/q?word=text#marked`)).toBeNull();
			expect(UrlRegExp.test(`ws://google.com/x`)).toBe(false);
			expect(UrlRegExp.test(`file:///tmp/x`)).toBe(false);
		});

		test(`accepts ports 1 through 65535`, () => {
			expect(String(UrlRegExp.exec(`https://google.com:8/x`))).toBe(`https://google.com:8/x`);
			expect(String(UrlRegExp.exec(`https://google.com:65535/`))).toBe(`https://google.com:65535/`);
		});

		test(`matches bracketed ipv6 hosts`, () => {
			expect(String(UrlRegExp.exec(`http://[::1]:8080/x`))).toBe(`http://[::1]:8080/x`);
			expect(String(UrlRegExp.exec(`http://[::]/`))).toBe(`http://[::]/`);
			expect(String(UrlRegExp.exec(`http://[fe80::1%25eth0]/x`))).toBe(`http://[fe80::1%25eth0]/x`);
			expect(String(UrlRegExp.exec(`http://[v1.2FF]/x`))).toBe(`http://[v1.2FF]/x`);
		});

		test(`matches embedded ipv4 tails and keeps raw ipv6 for compat`, () => {
			expect(String(UrlRegExp.exec(`http://[::ffff:192.168.0.1]/`))).toBe(`http://[::ffff:192.168.0.1]/`);
			expect(UrlRegExp.test(`http://::1/x`)).toBe(true);
		});

		test(`accepts RFC 3986 pchar in path, query and anchor`, () => {
			expect(String(UrlRegExp.exec(`http://google.com/a,b`))).toBe(`http://google.com/a,b`);
			expect(String(UrlRegExp.exec(`http://google.com/q(1)`))).toBe(`http://google.com/q(1)`);
			expect(String(UrlRegExp.exec(`http://google.com/a@b;c=d`))).toBe(`http://google.com/a@b;c=d`);
			expect(String(UrlRegExp.exec(`https://google.com/q?fields=a,b&q=(bold)&r=1/2#frag.1`))).toBe(`https://google.com/q?fields=a,b&q=(bold)&r=1/2#frag.1`);
		});

		test(`swallows trailing prose punctuation into the match`, () => {
			// documented trade-off of accepting sub-delims: detection cannot know a trailing "," is prose
			expect(String(UrlRegExp.exec(`http://a.com/x,`))).toBe(`http://a.com/x,`);
		});

		test(`allows underscore between later domain segments`, () => {
			expect(String(UrlRegExp.exec(`http://a.com_b.net/`))).toBe(`http://a.com_b.net/`);
		});

		test(`rejects IPv4 with leading-zero octets`, () => {
			expect(UrlRegExp.test(`http://01.2.3.4/`)).toBe(false); // WHATWG agrees: leading zeros are invalid
		});

	});

	describe("AnchoredUrlRegExp", () => {

		test(`requires the entire value to be a url`, () => {
			expect(AnchoredUrlRegExp.test(`http://google.com/q?word=text#marked`)).toBe(true);
			expect(AnchoredUrlRegExp.test(`s http://google.com:80/q?word=text#marked`)).toBe(false);
			expect(AnchoredUrlRegExp.exec(`s http://google.com:80/q?word=text#marked`)).toBeNull();
		});

		test(`rejects an over-long port`, () => {
			expect(AnchoredUrlRegExp.test(`https://google.com:655350/q?word=text#marked`)).toBe(false);
			expect(AnchoredUrlRegExp.exec(`https://google.com:655350/q?word=text#marked`)).toBeNull();
		});

		test(`rejects out-of-range ports instead of matching a valid prefix`, () => {
			expect(AnchoredUrlRegExp.test(`https://google.com:99999/`)).toBe(false);
			expect(AnchoredUrlRegExp.test(`https://google.com:8/x`)).toBe(true);
		});

		test(`keeps the flags of UrlRegExp`, () => {
			expect(AnchoredUrlRegExp.flags).toBe(UrlRegExp.flags);
		});

	});

	describe("UrlRegExpG", () => {

		test(`is a global clone of UrlRegExp`, () => {
			expect(UrlRegExpG.global).toBe(true);
			expect(UrlRegExp.global).toBe(false);
		});

		test(`finds every url in a string`, () => {
			const text = `see http://a.com/x and https://b.com/y end`;
			const matches = [...text.matchAll(UrlRegExpG)];
			expect(matches.map(match => match[0])).toEqual([`http://a.com/x`, `https://b.com/y`]);
		});

		test(`extracts urls with sub-delims intact and skips non-http protocols`, () => {
			const text = `see http://x.com/a,b?q=(1) and ftp://b.com end`;
			const matches = [...text.matchAll(UrlRegExpG)];
			expect(matches.map(match => match[0])).toEqual([`http://x.com/a,b?q=(1)`]);
		});

	});

	describe("composed url regexes", () => {

		test(`wrapExactRegExp with optional accepts wrapped and unwrapped urls`, () => {
			const regex = wrapExactRegExp(UrlRegExp, `<>`, { optional:true });
			expect(regex.test(`http://google.com/q?word=text#marked`)).toBe(true);
			expect(regex.exec(`http://google.com/q?word=text#marked`)?.[0]).toBe(`http://google.com/q?word=text#marked`);
			expect(regex.test(`<https://google.com:80/q?word=text#marked>`)).toBe(true);
			expect(regex.exec(`<https://google.com:80/q?word=text#marked>`)?.[0]).toBe(`<https://google.com:80/q?word=text#marked>`);
		});

		test(`wrapExactRegExp without optional requires the wrap chars`, () => {
			const regex = wrapExactRegExp(UrlRegExp, `<>`);
			expect(regex.test(`<http://google.com/q?word=text#marked>`)).toBe(true);
			expect(regex.exec(`<http://google.com/q?word=text#marked>`)?.[0]).toBe(`<http://google.com/q?word=text#marked>`);
			expect(regex.test(`http://google.com/q?word=text#marked`)).toBe(false);
			expect(regex.exec(`http://google.com/q?word=text#marked`)).toBeNull();
		});

		test(`wrapExactRegExp supports other wrap chars`, () => {
			const regex = wrapExactRegExp(UrlRegExp, `[]`);
			expect(regex.test(`[http://a.com]`)).toBe(true);
			expect(regex.test(`<http://a.com>`)).toBe(false);
		});

		test(`captureRegExp captures the wrapped url into a named group`, () => {
			const regex = captureRegExp(wrapExactRegExp(UrlRegExp, `<>`, { optional:true }), `url`);
			expect(regex.exec(`x <http://a.com> y`)?.groups?.url).toBe(`<http://a.com>`);
			expect(regex.exec(`x http://a.com y`)?.groups?.url).toBe(`http://a.com`);
		});

		test(`captures a discord attachment url with optional wrap chars`, () => {
			const regex = captureRegExp(wrapExactRegExp(UrlRegExp, `<>`, { optional:true }), `url`);
			const url = `https://cdn.discordapp.com/attachments/1173111558428184678/1204632128369983578/image.png?ex=65d57018&is=65c2fb18&hm=dfe49eddd9d55f29dd00a6d12e1bcc6e64218b7598b62827c32b15c5f0d466e3&`;
			expect(regex.exec(url)?.groups?.url).toBe(url);
		});

	});

});
