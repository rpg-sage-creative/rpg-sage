import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
// TYPING GAP: @internal exports are stripped from the emitted .d.ts; runtime build is complete.
import * as internal from "../../../build/pdf/internal/index.js";
import { PdfCacher } from "../../../build/index.js";

const { serverHandler } = internal as any;

beforeAll(() => {
	PdfCacher.globalCachePath = mkdtempSync(join(tmpdir(), "cache-utils-pdf-handler-"));
});

afterAll(() => {
	rmSync(PdfCacher.globalCachePath!, { recursive:true, force:true });
	PdfCacher.globalCachePath = undefined;
});

const fixtureUrl = () => new URL(`../in/Tjut!.pdf`, import.meta.url).href;

describe("pdf", () => {
	describe("serverHandler", () => {

		test("a payload without a url is rejected with 400", async () => {
			expect((await serverHandler({})).statusCode).toBe(400);
			expect((await serverHandler(Buffer.from("{}"))).statusCode).toBe(400);
		});

		test("a payload url is parsed into pdf json", async () => {
			const response = await serverHandler({ url:fixtureUrl() });
			expect(response.statusCode).toBe(200);
			expect(response.body.Pages?.length).toBe(4);
		}, 15*1000);

		test("a buffer payload is decoded and parsed", async () => {
			const response = await serverHandler(Buffer.from(JSON.stringify({ url:fixtureUrl() })));
			expect(response.statusCode).toBe(200);
			expect(response.body.Meta === undefined || typeof response.body.Meta === "object").toBe(true);
		}, 15*1000);

		test("an unparseable url yields a 500 error envelope carrying the cause", async () => {
			const response = await serverHandler({ url:"file:///no-such-dir/missing.pdf" });
			expect(response.statusCode).toBe(500);
			expect(response.body.error).toMatch(/^Error parsing pdf: No Cache to read: \d+$/);
		}, 15*1000);

	});
});
