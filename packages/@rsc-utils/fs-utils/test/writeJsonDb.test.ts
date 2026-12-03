import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { readFile, writeJsonDb } from "../build/index.js";

describe("fs", () => {
	describe("writeJsonDb", () => {

		const entries = [ { index:0, name:"zero" }, { index:1, name:"one", bigInt:9223372036854775807n } ];
		const lines = [ `{"index":0,"name":"zero"}`, `{"index":1,"name":"one","bigInt":{"$bigint":"9223372036854775807"}}` ];

		let scratch: string;
		beforeAll(() => scratch = mkdtempSync(join(tmpdir(), "fs-writeJsonDb-")));
		afterAll(() => rmSync(scratch, { force:true, recursive:true }));

		test(`writeJsonDb joins one encodeJson'd item per line and resolves true`, async () => {
			const filePath = join(scratch, "db.json.db");
			expect(await writeJsonDb(filePath, entries)).toBe(true);
			expect((await readFile(filePath)).toString()).toBe(lines.join("\n"));
		});

		test(`writeJsonDb takes a boolean makeDir`, async () => {
			const filePath = join(scratch, "a/b/db.json.db");
			expect(await writeJsonDb(filePath, entries, true)).toBe(true);
			expect((await readFile(filePath)).toString()).toBe(lines.join("\n"));
		});

		test(`writeJsonDb rejects ENOENT for a missing parent dir without makeDir`, async () => {
			await expect(writeJsonDb(join(scratch, "nope/db.json.db"), entries)).rejects.toMatchObject({ code:"ENOENT" });
		});

		test(`writeJsonDb of an empty array writes a single empty line's worth of content (join of nothing)`, async () => {
			const filePath = join(scratch, "empty.json.db");
			expect(await writeJsonDb(filePath, [])).toBe(true);
			expect((await readFile(filePath)).toString()).toBe("");
		});

	});
});
