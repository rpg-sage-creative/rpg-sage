import { describe, expect, test } from "vitest";
import { resolveUrl, type ResolveUrlOptions } from "../build/index.js";

/** Tags the resolveUrl result so failures name themselves: "ok:<href>", "error:invalid:" or "error:unsupported-protocol:<protocol>". */
const resolve = (value: unknown, options?: ResolveUrlOptions) => {
	const resolvedUrl = resolveUrl(value, options);
	if (resolvedUrl.ok) return `ok:${resolvedUrl.url.href}`;
	return resolvedUrl.reason === "invalid" ? `error:invalid:` : `error:unsupported-protocol:${resolvedUrl.protocol}`;
};

describe("url", () => {

	describe("resolveUrl()", () => {

		test(`keeps absolute http urls as-is`, () => {
			expect(resolve(`http://127.0.0.1:3000/x`)).toBe(`ok:http://127.0.0.1:3000/x`);
			expect(resolve(`HTTP://EXAMPLE.COM:80/A`)).toBe(`ok:http://example.com/A`);
		});

		test(`prepends https:// to scheme-less hosts by default`, () => {
			expect(resolve(`google.com`)).toBe(`ok:https://google.com/`);
			expect(resolve(`localhost:8080/x?a=b`)).toBe(`ok:https://localhost:8080/x?a=b`);
			expect(resolve(`[::1]:8080/x`)).toBe(`ok:https://[::1]:8080/x`);
		});

		test(`prepends defaultProtocol to scheme-less hosts`, () => {
			expect(resolve(`google.com`, { defaultProtocol:"http" })).toBe(`ok:http://google.com/`);
			expect(resolve(`google.com`, { defaultProtocol:"HTTPS:" })).toBe(`ok:https://google.com/`);
		});

		test(`rejects other protocols by default`, () => {
			expect(resolve(`ftp://google.com/x`)).toBe(`error:unsupported-protocol:ftp:`);
			expect(resolve(`file:///tmp/x`)).toBe(`error:unsupported-protocol:file:`);
			expect(resolve(`javascript://alert`)).toBe(`error:unsupported-protocol:javascript:`);
		});

		test(`accepts protocols listed in allowedProtocols`, () => {
			const options = { allowedProtocols:["http:", "https:", "file:"] };
			expect(resolve(`file:///tmp/x`, options)).toBe(`ok:file:///tmp/x`);
			expect(resolve(`ftp://google.com`, { allowedProtocols:["ftp"] })).toBe(`ok:ftp://google.com/`);
			expect(resolve(`HTTPS://GOOGLE.COM`, { allowedProtocols:["Https"] })).toBe(`ok:https://google.com/`);
		});

		test(`rejects invalid values`, () => {
			expect(resolve(`http://`)).toBe(`error:invalid:`); // empty authority
			expect(resolve(`/tmp/x`)).toBe(`error:invalid:`); // paths are not hosts
			expect(resolve(`//google.com/x`)).toBe(`error:invalid:`); // protocol-relative is still a path here
			expect(resolve(`not a url`)).toBe(`error:invalid:`);
			expect(resolve(`javascript:alert(1)`)).toBe(`error:invalid:`); // no "//" marker, and "javascript:" is not a host
			expect(resolve(`mailto:me@google.com`)).toBe(`error:invalid:`); // host:userinfo@host, never a bare host
			expect(resolve(`https://google.com:99999/`)).toBe(`error:invalid:`);
			expect(resolve(``)).toBe(`error:invalid:`);
			expect(resolve(null)).toBe(`error:invalid:`);
			expect(resolve(undefined)).toBe(`error:invalid:`);
		});

		test(`trims surrounding whitespace`, () => {
			expect(resolve(` google.com `)).toBe(`ok:https://google.com/`);
			expect(resolve(` http://google.com `)).toBe(`ok:http://google.com/`);
		});

		test(`accepts what the UrlRegExp rejects`, () => {
			expect(resolve(`http://google.com:8/x`)).toBe(`ok:http://google.com:8/x`);
			expect(resolve(`http://[::1]:8080/x`)).toBe(`ok:http://[::1]:8080/x`);
			expect(resolve(`https://google.com/q?fields=a,b&q=(bold)`)).toBe(`ok:https://google.com/q?fields=a,b&q=(bold)`);
		});

		test(`carries the protocol on unsupported-protocol failures`, () => {
			const resolvedUrl = resolveUrl(`mailto://alert@google.com`);
			expect(resolvedUrl.ok).toBe(false);
			if (!resolvedUrl.ok && resolvedUrl.reason === "unsupported-protocol") {
				expect(resolvedUrl.protocol).toBe(`mailto:`);
			}
		});

		test(`rewrites nothing: ftp and mailto hosts stay rejected, not fetched`, () => {
			// WHATWG parses "https://ftp://x" as host "ftp" and "https://mailto:me@google.com" as google.com with credentials
			expect(resolve(`ftp://google.com/x`)).toBe(`error:unsupported-protocol:ftp:`);
			expect(resolve(`mailto:me@google.com`)).toBe(`error:invalid:`);
		});

	});

});
