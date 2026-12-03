import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { deleteFile, fileExists, writeFile } from "../build/index.js";

// TYPING GAP: the implementation accepts checkExists "before" | "after", but the public overloads only expose true.
const deleteFileWith = deleteFile as (path: string, options?: { checkExists?:true | "before" | "after"; force?:boolean }) => Promise<"NotFound" | boolean>;

describe("fs", () => {
	describe("deleteFile", () => {

		let scratch: string;
		beforeAll(() => scratch = mkdtempSync(join(tmpdir(), "fs-deleteFile-")));
		afterAll(() => rmSync(scratch, { force:true, recursive:true }));

		const missing = () => join(scratch, "made-up.txt");

		test(`deleteFile resolves true for a missing path (default force:true bypasses ENOENT)`, async () => {
			expect(await deleteFile(missing())).toBe(true);
		});

		test(`deleteFile with force:false rejects ENOENT for a missing path`, async () => {
			await expect(deleteFile(missing(), { force:false })).rejects.toMatchObject({ code:"ENOENT" });
		});

		test(`deleteFile resolves true after deleting an existing file`, async () => {
			const filePath = join(scratch, "exists.txt");
			await writeFile(filePath, "x", { makeDir:true });
			expect(await deleteFile(filePath)).toBe(true);
			expect(await fileExists(filePath)).toBe(false);
		});

		test(`deleteFile with checkExists:true resolves "NotFound" for a missing path`, async () => {
			expect(await deleteFile(missing(), { checkExists:true })).toBe("NotFound");
		});

		test(`deleteFile with checkExists:true resolves true when the after-check confirms removal`, async () => {
			const filePath = join(scratch, "checked.txt");
			await writeFile(filePath, "x", { makeDir:true });
			expect(await deleteFile(filePath, { checkExists:true })).toBe(true);
		});

		test(`deleteFile with checkExists:"before" resolves "NotFound" without attempting rm`, async () => {
			expect(await deleteFileWith(missing(), { checkExists:"before" })).toBe("NotFound");
		});

		test(`deleteFile with checkExists:"after" resolves true once the after-check confirms removal`, async () => {
			const filePath = join(scratch, "after.txt");
			await writeFile(filePath, "x", { makeDir:true });
			expect(await deleteFileWith(filePath, { checkExists:"after" })).toBe(true);
		});

		test(`deleteFile with checkExists:"before" deletes when the file does exist`, async () => {
			const filePath = join(scratch, "before-exists.txt");
			await writeFile(filePath, "x", { makeDir:true });
			expect(await deleteFileWith(filePath, { checkExists:"before" })).toBe(true);
			expect(await fileExists(filePath)).toBe(false);
		});

	});
});
