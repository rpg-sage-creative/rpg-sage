import type { Optional } from "@rsc-utils/type-utils";

/** Where in the request lifecycle the failure occurred. */
export type HttpFetchPhase = "connect" | "headers" | "body";

/** The classification bucket for a fetch failure; see classifyError. */
export type HttpFetchErrorKind =
	"abort" | "connect" | "disconnect" | "dns" | "empty" | "protocol" | "status" | "timeout" | "tls" | "unknown";

export type HttpErrorOptions = {
	url: string;
	/** defaults to "unknown"; transport wraps leave this unset so classifyError can unwrap the cause's code */
	kind?: HttpFetchErrorKind;
	phase?: HttpFetchPhase;
	statusCode?: number;
	bodySnippet?: string;
	retryAfterMs?: Optional<number>;
	code?: string;
	cause?: unknown;
};

/**
 * A normalized fetch failure: always an Error (never a bare string), carrying the url,
 * the phase of the request that failed, and whatever structure callers need to classify
 * without string-matching (statusCode, code, kind via classifyError).
 */
export class HttpError extends Error {
	url: string;
	kind: HttpFetchErrorKind;
	phase?: Optional<HttpFetchPhase>;
	statusCode?: Optional<number>;
	bodySnippet?: Optional<string>;
	retryAfterMs?: Optional<number>;
	code?: Optional<string>;

	constructor(message: string, { url, kind = "unknown", phase, statusCode, bodySnippet, retryAfterMs, code, cause }: HttpErrorOptions) {
		super(message, { cause });
		this.name = "HttpError";
		this.url = url;
		this.kind = kind;
		this.phase = phase;
		this.statusCode = statusCode;
		this.bodySnippet = bodySnippet;
		this.retryAfterMs = retryAfterMs;
		this.code = code;
	}
}
