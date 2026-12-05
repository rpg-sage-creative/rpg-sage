/**
 * Parses a url with the WHATWG URL parser, returning null instead of throwing when the value can't be parsed.
 * On success surrounding whitespace has been trimmed, hosts are lowercased and punycoded, default ports dropped,
 * illegal path characters percent-encoded and bracketed IPv6 hosts accepted.
 * Without base the value must be absolute — relative values like "/path/x" or "?a=b" resolve to null.
 * With base, relative values resolve against it the way a browser resolves links on a page:
 * parseUrl("/path/x", "https://google.com") yields https://google.com/path/x and
 * parseUrl("?a=b", "https://google.com/q") yields https://google.com/?a=b.
 * A malformed base is itself a parse failure, so relative values still resolve to null.
 * Use resolveUrl when scheme-less values like "google.com" or "localhost:8080/x" should default to a protocol.
 */
export function parseUrl(value: unknown, base?: string): URL | null {
	if (typeof(value) !== "string") return null;
	try {
		return new URL(value, base);
	}catch {
		return null;
	}
}
