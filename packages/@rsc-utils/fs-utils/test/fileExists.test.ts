import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { fileExists } from "../build/index.js";

describe("fs", () => {
	describe("fileExists", () => {

		let scratch: string;
		beforeAll(() => {
			scratch = mkdtempSync(join(tmpdir(), "fs-fileExists-"));
			writeFileSync(join(scratch, "file.txt"), "x");
		});
		afterAll(() => rmSync(scratch, { force:true, recursive:true }));

		test(`fileExists resolves true for a directory`, async () => {
			expect(await fileExists(scratch)).toBe(true);
		});

		test(`fileExists resolves true for a file`, async () => {
			expect(await fileExists(join(scratch, "file.txt"))).toBe(true);
		});

		test(`fileExists resolves false for a missing path`, async () => {
			expect(await fileExists(join(scratch, "NOT_VALID.js"))).toBe(false);
		});

	});
});
