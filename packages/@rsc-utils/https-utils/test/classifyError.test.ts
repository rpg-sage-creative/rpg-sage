import { describe, expect, test } from "vitest";
import { classifyError, HttpError } from "../build/index.js";

describe("https", () => {
	describe("classifyError", () => {

		const codeEx = (code: string) => Object.assign(new Error(`connect ${code}`), { code });

		test("dns codes split permanent from transient", () => {
			expect(classifyError(codeEx("ENOTFOUND"))).toEqual({ kind:"dns", retryable:false });
			expect(classifyError(codeEx("EAI_AGAIN"))).toEqual({ kind:"dns", retryable:true });
		});

		test("connect codes are transient server-availability failures", () => {
			for (const code of ["ECONNREFUSED", "EHOSTUNREACH", "ENETUNREACH"]) {
				expect(classifyError(codeEx(code))).toEqual({ kind:"connect", retryable:true });
			}
		});

		test("disconnect codes include premature close", () => {
			for (const code of ["ECONNRESET", "EPIPE", "ERR_STREAM_PREMATURE_CLOSE"]) {
				expect(classifyError(codeEx(code))).toEqual({ kind:"disconnect", retryable:true });
			}
		});

		test("tls codes are never retryable", () => {
			for (const code of ["DEPTH_ZERO_SELF_SIGNED_CERT", "CERT_HAS_EXPIRED", "WRONG_VERSION_NUMBER"]) {
				expect(classifyError(codeEx(code))).toEqual({ kind:"tls", retryable:false });
			}
		});

		test("timeout codes are transient", () => {
			expect(classifyError(codeEx("ETIMEDOUT"))).toEqual({ kind:"timeout", retryable:true });
		});

		test("zlib failures are protocol-level corruption", () => {
			expect(classifyError(codeEx("Z_DATA_ERROR"))).toEqual({ kind:"protocol", retryable:false });
		});

		test("abort signals by name or code", () => {
			const named = new Error("This operation was aborted");
			named.name = "AbortError";
			expect(classifyError(named)).toEqual({ kind:"abort", retryable:false });
			expect(classifyError(codeEx("ABORT_ERR"))).toEqual({ kind:"abort", retryable:false });
		});

		test("max redirects is a protocol failure by message", () => {
			expect(classifyError(new Error("Max redirects reached"))).toEqual({ kind:"protocol", retryable:false });
		});

		test("anything else stays unknown and transient", () => {
			expect(classifyError(new Error("who knows"))).toEqual({ kind:"unknown", retryable:true });
			expect(classifyError("a bare string")).toEqual({ kind:"unknown", retryable:true });
		});

		describe("HttpError rejections", () => {

			test("carry their declared kind", () => {
				const ex = new HttpError("HTTP 404: url", { url:"url", kind:"status", statusCode:404 });
				expect(classifyError(ex)).toEqual({ kind:"status", retryable:false });

				const empty = new HttpError("empty buffer: url", { url:"url", kind:"empty" });
				expect(classifyError(empty)).toEqual({ kind:"empty", retryable:true });

				const truncated = new HttpError("truncated response: url", { url:"url", kind:"disconnect" });
				expect(classifyError(truncated)).toEqual({ kind:"disconnect", retryable:true });
			});

			test("unwrap the cause's code when kind is unknown", () => {
				const wrapped = new HttpError("read ENOTFOUND: url", { url:"url", cause:codeEx("ENOTFOUND") });
				expect(classifyError(wrapped)).toEqual({ kind:"dns", retryable:false });

				const reset = new HttpError("socket hang up: url", { url:"url", phase:"connect", cause:codeEx("ECONNRESET") });
				expect(classifyError(reset)).toEqual({ kind:"disconnect", retryable:true });
			});

			test("a declared kind wins over the cause's code", () => {
				const ex = new HttpError("response aborted: url", { url:"url", kind:"disconnect", cause:codeEx("ENOTFOUND") });
				expect(classifyError(ex).kind).toBe("disconnect");
			});

		});

	});
});
