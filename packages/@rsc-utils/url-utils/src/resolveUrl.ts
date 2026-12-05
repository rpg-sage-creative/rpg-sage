import { parseUrl } from "./parseUrl.js";

/** WHATWG scheme grammar: ascii alpha, then [a-z0-9+.-]*, immediately followed by the "//" authority marker. */
const SchemeRegExp = /^[a-z][a-z0-9+.-]*:\/\//i;

const DEFAULT_ALLOWED_PROTOCOLS = ["http:", "https:"];

const DEFAULT_PROTOCOL = "https:";

export type ResolveUrlOptions = {
	/** absolute urls must use one of these protocols; case-insensitive, trailing colon optional. Defaults to ["http:", "https:"]. */
	allowedProtocols?: string[];

	/** protocol prepended to scheme-less values like "google.com" or "localhost:8080/x". Defaults to "https:". */
	defaultProtocol?: string;
};

/** resolveUrl succeeded; url is the parsed WHATWG URL (not this package's branded URL alias) with host, port and path already normalized. */
export type ResolvedUrl = { ok:true; url:URL; };

/** resolveUrl failed: the value was unparseable or carried a protocol outside allowedProtocols. */
export type UnresolvedUrl = 
	| { ok:false; reason:"invalid"; }
	| { ok:false; protocol:string; reason:"unsupported-protocol"; };

export type UrlResolution = ResolvedUrl | UnresolvedUrl;

function normalizeProtocol(protocol: string): string {
	const lower = protocol.toLowerCase();
	return lower.endsWith(":") ? lower : `${lower}:`;
}

/**
 * Resolves a user-supplied url into a parsed WHATWG URL, defaulting the protocol the way an address bar does.
 * Values carrying a scheme:// marker are parsed as-is and their protocol must appear in allowedProtocols;
 * "ftp://" is reported as unsupported-protocol rather than silently rewritten into a host named "ftp",
 * and an empty authority like "http://" resolves as invalid instead of being prepended onto.
 * Scheme-less values ("google.com", "localhost:8080/x") are prefixed with defaultProtocol ("https:" by default);
 * values starting with "/" stay paths and resolve as invalid, never as hosts.
 */
export function resolveUrl(value: unknown, options?: ResolveUrlOptions): UrlResolution {
	const trimmed = typeof(value) === "string" ? value.trim() : "";

	if (!trimmed || trimmed.startsWith("/")) {
		return { ok:false, reason:"invalid" };
	}

	const allowedProtocols = (options?.allowedProtocols ?? DEFAULT_ALLOWED_PROTOCOLS).map(normalizeProtocol);

	let url: URL | null;

	if (SchemeRegExp.test(trimmed)) {
		url = parseUrl(trimmed);
	}else {
		const defaultProtocol = normalizeProtocol(options?.defaultProtocol ?? DEFAULT_PROTOCOL);
		url = parseUrl(`${defaultProtocol}//${trimmed}`);
		// a scheme-less value that grew userinfo ("mailto:me@google.com") was host:userinfo@host, never a bare host
		if (url?.username || url?.password) {
			url = null;
		}
	}

	if (!url) {
		return { ok:false, reason:"invalid" };
	}

	const protocol = url.protocol;

	if (!allowedProtocols.includes(protocol)) {
		return { ok:false, protocol, reason:"unsupported-protocol" };
	}

	return { ok:true, url };
}

