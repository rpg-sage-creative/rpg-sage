import { describe, expect, test } from "vitest";
import { HttpError } from "../build/index.js";

describe("https", () => {
	describe("HttpError", () => {

		test("is a real Error with the HttpError name", () => {
			const ex = new HttpError("HTTP 404: url", { url:"url" });
			expect(ex).toBeInstanceOf(Error);
			expect(ex.name).toBe("HttpError");
			expect(String(ex)).toMatch(/^HttpError: HTTP 404: url$/);
		});

		test("carries the structured fetch fields", () => {
			const ex = new HttpError("HTTP 503: url", {
				url:"url", kind:"status", phase:"headers", statusCode:503, bodySnippet:"unavailable", retryAfterMs:1000,
			});
			expect(ex.url).toBe("url");
			expect(ex.kind).toBe("status");
			expect(ex.phase).toBe("headers");
			expect(ex.statusCode).toBe(503);
			expect(ex.bodySnippet).toBe("unavailable");
			expect(ex.retryAfterMs).toBe(1000);
		});

		test("defaults kind to unknown and keeps the cause", () => {
			const cause = new Error("socket hang up");
			const ex = new HttpError("socket hang up: url", { url:"url", phase:"connect", cause });
			expect(ex.kind).toBe("unknown");
			expect(ex.cause).toBe(cause);
		});

		test("accepts a transport code", () => {
			const ex = new HttpError("truncated response: url", { url:"url", kind:"disconnect", code:"ERR_HTTP_CONTENT_LENGTH_MISMATCH" });
			expect(ex.code).toBe("ERR_HTTP_CONTENT_LENGTH_MISMATCH");
		});

	});
});
