import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { readFile } from "../build/index.js";

describe("fs", () => {
	describe("readFile", () => {

		let scratch: string;
		beforeAll(() => {
			scratch = mkdtempSync(join(tmpdir(), "fs-readFile-"));
			writeFileSync(join(scratch, "jsonFile.json"), `{"index":0,"name":"zero"}`);
		});
		afterAll(() => rmSync(scratch, { force:true, recursive:true }));

		test(`readFile resolves with a Buffer of the file's contents`, async () => {
			expect(Buffer.isBuffer(await readFile(join(scratch, "jsonFile.json")))).toBe(true);
		});

		test(`readFile rejects with ENOENT for a missing file`, async () => {
			await expect(readFile(join(scratch, "_jsonFile.json"))).rejects.toMatchObject({ code:"ENOENT" });
		});

	});
});
