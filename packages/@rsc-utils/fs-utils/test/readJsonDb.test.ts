import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { readJsonDb } from "../build/index.js";

const dbLines = [ `{"index":0,"name":"zero"}`, `{"index":1,"name":"one","bigInt":{"$bigint":"9223372036854775807"}}` ].join("\n");

describe("fs", () => {
	describe("readJsonDb", () => {

		const entries = [ { index:0, name:"zero" }, { index:1, name:"one", bigInt:9223372036854775807n } ];

		let scratch: string;
		beforeAll(() => {
			scratch = mkdtempSync(join(tmpdir(), "fs-readJsonDb-"));
			writeFileSync(join(scratch, "jsonDb.json.db"), dbLines); // exact bytes — no trailing newline
		});
		afterAll(() => rmSync(scratch, { force:true, recursive:true }));

		test(`readJsonDb parses one json item per line and revives encodeJson wrappers`, async () => {
			expect(await readJsonDb(join(scratch, "jsonDb.json.db"))).toStrictEqual(entries);
		});

		test(`readJsonDb bubbles readFile's ENOENT rejection for a missing file`, async () => {
			await expect(readJsonDb(join(scratch, "_jsonDb.json.db"))).rejects.toMatchObject({ code:"ENOENT" });
		});

		test(`QUIRK readJsonDb rejects with a plain string when nothing parses`, async () => {
			const empty = join(scratch, "empty.json.db");
			writeFileSync(empty, "");
			await expect(readJsonDb(empty)).rejects.toBe(`Unable to read "${empty}"`);
		});

		test(`QUIRK a file of only unparseable lines hits the same string rejection (bad lines are logged and skipped)`, async () => {
			const garbage = join(scratch, "garbage.json.db");
			writeFileSync(garbage, "{oops\n{also-oops\n");
			await expect(readJsonDb(garbage)).rejects.toBe(`Unable to read "${garbage}"`);
		});

	});
});
