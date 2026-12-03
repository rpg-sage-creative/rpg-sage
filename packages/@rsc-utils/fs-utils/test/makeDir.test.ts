import { existsSync, mkdtempSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { makeDir } from "../build/index.js";

const isDirectory = (path: string) => existsSync(path) && statSync(path).isDirectory();

describe("fs", () => {
	describe("makeDir", () => {

		let scratch: string;
		beforeAll(() => scratch = mkdtempSync(join(tmpdir(), "fs-makeDir-")));
		afterAll(() => rmSync(scratch, { force:true, recursive:true }));

		test(`makeDir creates nested missing dirs (recursive) and resolves true`, async () => {
			const dirPath = join(scratch, "a/b/c");
			expect(await makeDir(dirPath)).toBe(true);
			expect(isDirectory(dirPath)).toBe(true);
		});

		test(`makeDir is idempotent on an existing dir`, async () => {
			const dirPath = join(scratch, "exists");
			await makeDir(dirPath);
			expect(await makeDir(dirPath)).toBe(true);
		});

	});
});
