import type { Optional } from "@rsc-utils/type-utils";
import { HttpError, type HttpFetchErrorKind } from "./HttpError.js";

export type HttpFetchErrorClassification = {
	kind: HttpFetchErrorKind;
	retryable: boolean;
};

/** Node transport/TLS/DNS codes mapped to their classification kind. */
const CODE_KINDS: Record<string, HttpFetchErrorKind> = {
	"ABORT_ERR": "abort",
	"CERT_HAS_EXPIRED": "tls",
	"DEPTH_ZERO_SELF_SIGNED_CERT": "tls",
	"ECONNREFUSED": "connect",
	"ECONNRESET": "disconnect",
	"EAI_AGAIN": "dns",
	"EHOSTUNREACH": "connect",
	"ENETUNREACH": "connect",
	"ENOTFOUND": "dns",
	"EPIPE": "disconnect",
	"ERR_STREAM_PREMATURE_CLOSE": "disconnect",
	"ERR_TLS_CERT_ALTNAME_INVALID": "tls",
	"ETIMEDOUT": "timeout",
	"SELF_SIGNED_CERT": "tls",
	"UNABLE_TO_VERIFY_LEAF_SIGNATURE": "tls",
	"WRONG_VERSION_NUMBER": "tls",
	"Z_BUF_ERROR": "protocol",
	"Z_DATA_ERROR": "protocol",
};

function readCode(ex: any): Optional<string> {
	return typeof(ex?.code) === "string" ? ex.code : undefined;
}

/** Intrinsic retryability by kind; getBuffer layers its retries flags on top. */
function defaultRetryable(kind: HttpFetchErrorKind, code?: Optional<string>): boolean {
	switch (kind) {
		case "abort": case "protocol": case "status": case "tls":
			return false;
		case "dns":
			// ENOTFOUND is permanent; EAI_AGAIN is a transient resolver failure
			return code === "EAI_AGAIN";
		case "connect": case "disconnect": case "empty": case "timeout":
			return true;
		default: // unknown stays transient until proven otherwise
			return true;
	}
}

/**
 * Classifies a fetch failure into a kind with an intrinsic retryability, without consulting
 * any retries configuration. HttpError rejections carry their kind; raw transport errors are
 * matched by code (including a wrapped cause); anything else is "unknown" and treated as transient.
 */
export function classifyError(ex: unknown): HttpFetchErrorClassification {
	if (ex instanceof Error && ex.name === "AbortError") {
		return { kind: "abort", retryable: false };
	}

	const code = readCode(ex) ?? readCode((ex as any)?.cause);
	const kindFromCode = code ? CODE_KINDS[code] : undefined;

	if (ex instanceof HttpError) {
		const kind = ex.kind === "unknown" && kindFromCode ? kindFromCode : ex.kind;
		return { kind, retryable: defaultRetryable(kind, code) };
	}

	if (kindFromCode) {
		return { kind: kindFromCode, retryable: defaultRetryable(kindFromCode, code) };
	}

	if (ex instanceof Error && /max redirects/i.test(ex.message)) {
		return { kind: "protocol", retryable: false };
	}

	return { kind: "unknown", retryable: true };
}
