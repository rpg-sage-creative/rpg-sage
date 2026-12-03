import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { isDir } from "../build/index.js";

describe("fs", () => {
	describe("isDir", () => {

		let scratch: string;
		beforeAll(() => {
			scratch = mkdtempSync(join(tmpdir(), "fs-isDir-"));
			writeFileSync(join(scratch, "file.txt"), "x");
		});
		afterAll(() => rmSync(scratch, { force:true, recursive:true }));

		test(`isDir resolves true for a directory`, async () => {
			expect(await isDir(scratch)).toBe(true);
		});

		test(`isDir resolves false for a file`, async () => {
			expect(await isDir(join(scratch, "file.txt"))).toBe(false);
		});

		test(`isDir rejects ENOENT for a missing path`, async () => {
			await expect(isDir(join(scratch, "NOT_VALID.js"))).rejects.toMatchObject({ code:"ENOENT" });
		});

	});
});
