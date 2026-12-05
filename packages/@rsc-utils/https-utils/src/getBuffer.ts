import { integerError, typeError } from "@rsc-utils/error-utils";
import { fileExists, readFile } from "@rsc-utils/fs-utils";
import { encodeJson } from "@rsc-utils/json-utils";
import type { ProgressTracker } from "@rsc-utils/progress-utils";
import { isNullOrUndefined, type Optional } from "@rsc-utils/type-utils";
import { resolveUrl } from "@rsc-utils/url-utils";
import type { FollowResponse, RedirectableRequest } from "follow-redirects";
import type { IncomingMessage } from "node:http";
import { pipeline } from "node:stream";
import { fileURLToPath } from "node:url";
import { createBrotliDecompress, createGunzip, type Gunzip } from "node:zlib";
import { classifyError, type HttpFetchErrorClassification } from "./classifyError.js";
import { createHttpLogger } from "./createHttpLogger.js";
import { getProtocol } from "./getProtocol.js";
import { HttpError, type HttpFetchPhase } from "./HttpError.js";
import { getLogger } from "./internal/getLogger.js";

type Response = IncomingMessage | (IncomingMessage & FollowResponse);
type Stream = IncomingMessage | (IncomingMessage & FollowResponse) | Gunzip;

/** exponential backoff is capped here so retries can't drift into minutes */
const BACKOFF_CAP = 5000;

/** full jitter base in milliseconds when retries.base is not provided */
const DEFAULT_BACKOFF_BASE = 100;

/** rejected response bodies are collected up to this many bytes for the error snippet */
const SNIPPET_LIMIT = 512;

export type GetBufferRetries = {
	/** base milliseconds for exponential backoff with full jitter; defaults to 100 */
	base?: number;
	/** total milliseconds budget across all attempts; retries stop once exceeded; defaults to no deadline */
	deadline?: number;
	/** retry transport-level failures (disconnects, timeouts, connect and transient dns); defaults to true */
	disconnect?: boolean;
	/** maximum number of additional attempts after the first failure; must be a non-negative integer */
	max: number;
	/** retry these response codes when the status gate rejects them; defaults to none */
	statusCodes?: number[];
};

export type GetBufferOptions = {
	/** total milliseconds for a single attempt including connect and body; defaults to no deadline */
	deadline?: number;
	/** reject responses whose status is not in this list; defaults to 2xx */
	expectedStatus?: number[];
	/** defaults to true */
	followRedirects?: boolean;
	headers?: Record<string, string>;
	/** defaults to false */
	logPercent?: boolean;
	/** maximum redirects to follow (follow-redirects only); defaults to its built-in 21 */
	maxRedirects?: number;
	/** when set, the value is stringified and a POST is sent instead of a GET */
	postData?: unknown;
	progressTracker?: ProgressTracker;
	/** retry failed fetches: rejected attempts classified as transient are retried up to retries.max additional times; see getBuffer */
	retries?: GetBufferRetries;
	/** aborts the in-flight attempt; rejects with an AbortError, never retried */
	signal?: AbortSignal;
	/** milliseconds of socket inactivity; defaults to no timeout */
	timeout?: number;
};

const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

function abortError(url: string, phase: HttpFetchPhase): Error {
	const ex = new HttpError(`request aborted: ${url}`, { url, kind: "abort", phase });
	ex.name = "AbortError";
	return ex;
}

function isExpectedStatus(statusCode: number, expected?: number[]): boolean {
	return expected ? expected.includes(statusCode) : statusCode >= 200 && statusCode < 300;
}

/** IncomingMessage emits "aborted" at runtime when the response is cut short, but @types/node never declared it in the event overloads. */
function onAborted(response: Response, cb: () => void): void {
	(response as { once(event:"aborted", listener:()=>void): unknown }).once("aborted", cb);
}

/** Retry-After accepts delta-seconds or an HTTP date; returns null when absent or unparseable. */
function parseRetryAfter(value: string | undefined): Optional<number> {
	if (!value) return null;
	const seconds = Number(value);
	if (Number.isFinite(seconds)) {
		return Math.max(0, seconds * 1000);
	}
	const date = Date.parse(value);
	return Number.isNaN(date) ? null : Math.max(0, date - Date.now());
}

/**
 * @internal a single fetch attempt; use getBuffer for the public, retry-aware entry point.
 * urls are resolved with url-utils resolveUrl: scheme-less hosts get "https://" prepended,
 * "http://" urls downgrade to http, and other protocols or unparseable values reject as protocol errors.
 * file:// urls are read from disk instead of fetched.
 * Sending opts.postData will stringify the value and then do a POST instead of a GET.
*/
function _getBuffer(url: string, opts?: GetBufferOptions): Promise<Buffer> {
	if (typeof(url) !== "string") {
		return Promise.reject(typeError({ argKey:"url", mustBe:"a valid url string", value:url }));
	}

	const resolvedUrl = resolveUrl(url, { allowedProtocols:["file:", "http:", "https:"] });

	if (!resolvedUrl.ok) {
		const message = resolvedUrl.reason === "unsupported-protocol"
			? `url must be a http(s):// url, was ${resolvedUrl.protocol.slice(0, -1)}: ${url}`
			: `url is not a valid url: ${url}`;
		return Promise.reject(new HttpError(message, { url, kind:"protocol", phase:"connect" }));
	}

	const parsedUrl = resolvedUrl.url;

	if (parsedUrl.protocol === "file:") {
		let path: string;
		try {
			path = fileURLToPath(parsedUrl); // decodes percent-escapes and maps file://localhost/ onto the empty host
		}catch(ex) {
			return Promise.reject(new HttpError(`invalid file url: ${url}`, { url, kind:"protocol", phase:"connect", cause:ex }));
		}
		return fileExists(path).then(
			exists => exists ? readFile(path) : Promise.reject(new Error("Invalid Path: " + url)),
			reason => Promise.reject(reason ?? new Error("Invalid Path: " + url))
		);
	}

	// the validated href is what getProtocol, the trace log and every HttpError below will see
	url = parsedUrl.href;

	const { promise, reject:__reject, resolve:__resolve } = Promise.withResolvers<Buffer>();

	const signal = opts?.signal;
	if (signal?.aborted) {
		return Promise.reject(abortError(url, "connect"));
	}

	// declare all objects that should be cleaned up before resolving/rejecting
	let request: Optional<RedirectableRequest<any, any>>;
	let response: Optional<Response>;
	let stream: Optional<Stream>;
	let deadlineTimer: Optional<ReturnType<typeof setTimeout>>;
	let progressTracker = opts?.logPercent || opts?.progressTracker
		? opts.progressTracker ?? createHttpLogger(`Fetching Bytes: ${url}`, 0)
		: null;

	const resolve = (buffer: Buffer) => {
		cleanup();
		__resolve(buffer);
	};

	// every rejection is a normalized Error - never a bare string
	const reject = (err: Error) => {
		cleanup();
		__reject(err);
	};

	const onAbort = () => reject(abortError(url, response ? "body" : "connect"));

	// we need to cleanup resources regardless of resolve vs reject
	const cleanup = () => {
		//#region stream cleanup
		stream?.removeAllListeners();
		stream?.destroy();
		stream = null;
		//#endregion

		//#region response cleanup
		response?.removeAllListeners();
		response?.destroy();
		response = null;
		//#endregion

		//#region request cleanup
		request?.removeAllListeners();
		request?.destroy();
		request = null;
		//#endregion

		//#region timer and signal cleanup
		if (deadlineTimer) {
			clearTimeout(deadlineTimer);
			deadlineTimer = null;
		}
		signal?.removeEventListener("abort", onAbort);
		//#endregion

		//#region progress tracker cleanup
		if (progressTracker?.started) {
			progressTracker?.finish();
		}
		progressTracker = null;
		//#endregion
	};

	try {

		const postData = opts?.postData;
		const protocol = getProtocol(url, opts?.followRedirects as false);
		const payload = postData ? Buffer.from(encodeJson(postData), "utf8") : null;
		const maxRedirects = opts?.maxRedirects ? { maxRedirects:opts.maxRedirects } : {};
		const options = payload ? {
			headers: {
				"Accept-Encoding": "gzip, br",
				"Content-Length": payload.byteLength,
				"Content-Type": "application/json",
				...opts?.headers,
			},
			method: "POST",
			...maxRedirects,
		} : {
			headers: {
				"Accept": "*/*",
				"Accept-Encoding": "gzip, br",
				"User-Agent": "RPG Sage Discord Bot - rpgsage.app",
				...opts?.headers,
			},
			method: "GET",
			...maxRedirects,
		};

		const logger = getLogger();
		if (logger.pino.isLevelEnabled("trace")) {
			logger.trace({ options, postData }, "%s %s", options.method, url);
		}

		const functionName = postData ? "request" : "get";
		request = protocol[functionName](url, options, _response => {
			response = _response;
			stream = processResponse({ expectedStatus:opts?.expectedStatus, progressTracker, reject, resolve, response:_response, url });
		});

		if (opts?.timeout) {
			request.setTimeout(opts.timeout);
		}

		if (opts?.deadline) {
			deadlineTimer = setTimeout(() =>
				reject(new HttpError(`request deadline exceeded: ${url}`, { url, kind:"timeout", phase:"headers" })),
			opts.deadline);
			// a hung attempt shouldn't hold the process open on its own
			deadlineTimer.unref();
		}

		signal?.addEventListener("abort", onAbort, { once:true });

		request.once("close", () =>
			reject(new HttpError(`request closed without a complete response: ${url}`, { url, kind:"disconnect", phase:response ? "body" : "connect" }))
		);

		request.once("error", (err: any) => {
			const hint = err?.code === "WRONG_VERSION_NUMBER" ? " (is this an https port being reached over http, or vice versa?)" : "";
			const message = err?.message || (err?.code ? `connect ${err.code}` : "request error");
			reject(new HttpError(`${message}${hint}: ${url}`, { url, phase:"connect", cause:err }));
		});

		request.once("timeout", () =>
			reject(new HttpError(`request timed out: ${url}`, { url, kind:"timeout", phase:"headers" }))
		);

		if (payload) {
			request.write(payload);
		}

		/** @todo do I need this request.end() ??? */
		request.end();

	}catch(ex) {
		reject(new HttpError(`request failed: ${url}`, { url, cause:ex }));
	}

	return promise;
}

/**
 * You can pass in a fully formed url or leave off the protocol and allow it to prepend "https://".
 * If you pass in a url with "http://" it will downgrade to use http protocol instead of https.
 * Urls are resolved with url-utils resolveUrl; unparseable values and other protocols reject as protocol errors.
 * Sending options.postData will stringify the value and then do a POST instead of a GET.
 * Responses outside options.expectedStatus (2xx by default) reject with an HttpError carrying the statusCode.
 * With options.retries, rejected attempts are classified (see classifyError) and retried up to retries.max
 * additional times, but only when transient: transport failures are gated by retries.disconnect (default true),
 * status-gate rejections only retry codes listed in retries.statusCodes, and permanent failures (tls, dns
 * ENOTFOUND, abort) never retry. POST attempts only retry connect-phase failures so a request the server may
 * have seen is never re-sent. Retries wait exponential backoff with full jitter (retries.base milliseconds,
 * capped at 5s) unless the server sent Retry-After; retries.deadline bounds total elapsed time. The first
 * error is re-thrown when every attempt fails, so transport codes (e.g., ECONNREFUSED) survive for callers
 * to classify.
*/
export async function getBuffer(url: string, options?: GetBufferOptions): Promise<Buffer> {
	let max = 0;
	let base = DEFAULT_BACKOFF_BASE;
	let deadline = 0;

	const retries = options?.retries;
	if (retries) {
		const value = retries.max;
		if (!Number.isInteger(value) || value < 0) {
			throw integerError({ argKey:"options.retries.max", min:0, value });
		}

		const baseValue = retries.base;
		if (!isNullOrUndefined(baseValue) && (!Number.isInteger(baseValue) || baseValue < 0)) {
			throw integerError({ argKey:"options.retries.base", min:0, value:baseValue });
		}

		const deadlineValue = retries.deadline;
		if (!isNullOrUndefined(deadlineValue) && (!Number.isInteger(deadlineValue) || deadlineValue < 0)) {
			throw integerError({ argKey:"options.retries.deadline", min:0, value:deadlineValue });
		}

		max = retries.max;
		base = baseValue ?? DEFAULT_BACKOFF_BASE;
		deadline = deadlineValue ?? 0;
	}

	// no retries: a single attempt with the original resolve/reject semantics
	if (!max) {
		return _getBuffer(url, options);
	}

	const hasPost = Boolean(options?.postData);
	const startedAt = Date.now();
	let firstEx: unknown;

	for (let attempt = 1; attempt <= max + 1; attempt++) {
		try {
			return await _getBuffer(url, options);
		}catch(ex) {
			firstEx ??= ex;

			const classification = classifyError(ex);
			if (attempt > max || !shouldRetry(ex, retries!, hasPost, classification)) {
				break;
			}

			const elapsed = Date.now() - startedAt;
			if (deadline && elapsed >= deadline) {
				break;
			}

			const delay = retryDelay(ex, attempt, base);
			if (deadline && elapsed + delay >= deadline) {
				break;
			}

			getLogger().warn({ url, attempt, ...classification }, "Fetch failed; retrying.");
			if (delay > 0) {
				await sleep(delay);
			}
		}
	}

	if (firstEx instanceof Error) {
		throw firstEx;
	}

	throw new Error(`No Buffer after ${max + 1} attempts: ${url}`);
}

/** POST safety: once the server may have seen the request, re-sending risks double-submission. */
function shouldRetry(ex: unknown, retries: GetBufferRetries, hasPost: boolean, classification: HttpFetchErrorClassification): boolean {
	const { kind, retryable } = classification;

	if (kind === "abort") {
		return false;
	}

	if (kind === "status") {
		const statusCode = ex instanceof HttpError ? ex.statusCode : undefined;
		if (isNullOrUndefined(statusCode)) {
			return false;
		}
		return retries.statusCodes?.includes(statusCode) === true;
	}

	if (!retryable) {
		return false;
	}

	if (hasPost && ex instanceof HttpError && ex.phase !== "connect") {
		return false; // the server may have seen this request; re-sending risks double-submission
	}

	if (kind === "empty") {
		return true; // a body-less 2xx is the classic transient server glitch signature
	}

	// transport classes (disconnect, timeout, connect, transient dns) are gated by the disconnect flag
	return retries.disconnect !== false;
}

function retryDelay(ex: unknown, attempt: number, base: number): number {
	if (ex instanceof HttpError && typeof(ex.retryAfterMs) === "number") {
		return ex.retryAfterMs; // the server asked for this much patience (429/503)
	}
	return Math.floor(Math.random() * Math.min(BACKOFF_CAP, base * 2 ** (attempt - 1)));
}

type ProcessResponseArgs = {
	expectedStatus?: number[];
	progressTracker: Optional<ProgressTracker>;
	reject: (err: Error) => void;
	resolve: (buffer: Buffer) => void;
	response: Response;
	url: string;
}

/**
 * Reads all the data from the given response.
 * Responses outside expectedStatus reject with an HttpError carrying the statusCode and a body snippet;
 * statuses allowed to be empty (204/304) resolve as an empty buffer.
 * If the encoding is gzip, then a separate stream is created using gunzip.
 * The stream is returned so that it can be cleaned up by errors outside the response.
 * @returns the original Response or a new gunzip Stream
 */
function processResponse({ expectedStatus, progressTracker, reject, resolve, response, url }: ProcessResponseArgs): Stream | undefined {
	let stream: Stream | undefined;

	try {
		const statusCode = response.statusCode ?? 0;

		if (!isExpectedStatus(statusCode, expectedStatus)) {
			return collectRejectedBody({ reject, response, statusCode, url });
		}

		const chunks: Buffer[] = [];
		let receivedBytes = 0;

		const contentLength = "content-length" in response.headers ? +(response.headers["content-length"] ?? 0) : 0;
		if (contentLength) {
			progressTracker?.start(contentLength);
		}

		// started only flips inside start(), which just ran synchronously; hoist the per-chunk check
		const trackProgress = Boolean(progressTracker?.started);

		// create the stream based on content encoding
		stream = createStream(response, reject, url);

		const decompressed = stream !== response;

		onAborted(response, () =>
			reject(new HttpError(`response aborted: ${url}`, { url, kind:"disconnect", phase:"body", statusCode }))
		);

		const onStreamDeath = (err: any) => reject(wrapStreamError(err, url, statusCode));
		stream.once("close", onStreamDeath);
		stream.once("error", onStreamDeath);

		if (decompressed) {
			// count raw bytes so truncation can be detected through gunzip/brotli
			response.on("data", (chunk: Buffer) => {
				receivedBytes += chunk.byteLength;
			});

			stream.on("data", (chunk: Buffer) => {
				if (trackProgress) {
					progressTracker?.increment(chunk.byteLength);
				}
				chunks.push(chunk);
			});
		}else {
			// identity path: one listener does the accounting, progress and buffering
			stream.on("data", (chunk: Buffer) => {
				receivedBytes += chunk.byteLength;
				if (trackProgress) {
					progressTracker?.increment(chunk.byteLength);
				}
				chunks.push(chunk);
			});
		}

		stream.once("end", () => {
			if (contentLength && receivedBytes < contentLength) {
				reject(new HttpError(`truncated response: expected ${contentLength} bytes, received ${receivedBytes}: ${url}`, {
					url, kind:"disconnect", phase:"body", statusCode, code:"ERR_HTTP_CONTENT_LENGTH_MISMATCH",
				}));
				return;
			}

			const only = chunks.length === 1 ? chunks[0] : undefined;
			if (only) {
				resolve(only); // single chunk: skip the concat copy
			}else if (chunks.length) {
				resolve(Buffer.concat(chunks));
			}else if (statusCode === 204 || statusCode === 304) {
				resolve(Buffer.alloc(0));
			}else {
				reject(new HttpError(`empty buffer: ${url}`, { url, kind:"empty", phase:"body", statusCode }));
			}
		});

	}catch(ex) {
		reject(new HttpError(`processResponse failed: ${url}`, { url, cause:ex }));

	}

	return stream;
}

/** Consumes up to SNIPPET_LIMIT bytes of a status-gate rejection so the HttpError can carry a body snippet. */
function collectRejectedBody({ reject, response, statusCode, url }: {
	reject: (err: Error) => void;
	response: Response;
	statusCode: number;
	url: string;
}): Stream {
	const chunks: Buffer[] = [];
	let size = 0;

	// headers are static; parse Retry-After once instead of per statusError call
	const retryAfterMs = parseRetryAfter(response.headers["retry-after"] as string | undefined);

	const statusError = () => new HttpError(`HTTP ${statusCode}: ${url}`, {
		url, kind:"status", phase:"headers", statusCode, retryAfterMs,
		bodySnippet: Buffer.concat(chunks).toString("utf8"), // chunks are capped at push time
	});

	const settle = () => reject(statusError());

	response.on("data", (chunk: Buffer) => {
		const room = SNIPPET_LIMIT - size;
		if (room <= 0) {
			return;
		}
		chunks.push(chunk.byteLength > room ? chunk.subarray(0, room) : chunk);
		size += Math.min(chunk.byteLength, room);
		if (size >= SNIPPET_LIMIT) {
			response.destroy(); // stop downloading; "close" settles with the snippet collected so far
		}
	});

	response.once("end", settle);
	response.once("close", settle); // the snippet-limit destroy lands here too
	onAborted(response, settle);

	return response;
}

/** Transport deaths stay disconnect-classified; decompression failures are protocol-level corruption. */
function wrapStreamError(err: any, url: string, statusCode?: number): HttpError {
	const code = typeof(err?.code) === "string" ? err.code : undefined;
	const kind = code === "ERR_STREAM_PREMATURE_CLOSE" || !code ? "disconnect" : "protocol";
	const message = `${err?.message ?? String(err ?? "stream closed")}: ${url}`;
	return new HttpError(message, { url, kind, phase:"body", statusCode, cause:err });
}

/** Creates a stream appropriate to the content-encoding. */
function createStream(response: Response, reject: (err: Error) => void, url: string): Stream {
	const contentEncoding = response.headers["content-encoding"];

	// if content is encoded as gzip, we need a gunzip stream
	if (contentEncoding === "gzip") {
		return pipeline(
			response,
			createGunzip(),
			err => err ? reject(wrapStreamError(err, url)) : void(0)
		);
	}

	// if content is encoded as br, we need a brotli stream
	if (contentEncoding === "br") {
		return pipeline(
			response,
			createBrotliDecompress(),
			err => err ? reject(wrapStreamError(err, url)) : void(0)
		);
	}

	// otherwise just use the response as is
	return response;
}
