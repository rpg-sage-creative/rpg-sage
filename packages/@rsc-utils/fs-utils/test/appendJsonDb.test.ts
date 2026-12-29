import { decodeJson } from "@rsc-utils/json-utils";
import { mkdtempSync, readFileSync as fsReadText, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { appendJsonDb } from "../build/index.js";

const readText = (filePath: string) => fsReadText(filePath, "utf8");
const parseLines = (filePath: string) => readText(filePath).split("\n").filter(Boolean).map(line => decodeJson(line));

describe("fs", () => {
	describe("appendJsonDb", () => {

		let scratch: string;
		beforeAll(() => scratch = mkdtempSync(join(tmpdir(), "fs-appendJsonDb-")));
		afterAll(() => rmSync(scratch, { force:true, recursive:true }));

		test(`appendJsonDb rejects ENOENT creating a nested path without options`, async () => {
			await expect(appendJsonDb(join(scratch, "no/such/dir.json.db"), { index:0 })).rejects.toMatchObject({ code:"ENOENT" });
		});

		test(`appendJsonDb with makeDir creates the parent dirs and writes the first entry bare`, async () => {
			const filePath = join(scratch, "x/y/z.json.db");
			expect(await appendJsonDb(filePath, { index:0 }, { makeDir:true })).toBe(true);
			expect(readText(filePath)).toBe(`{"index":0}`);
		});

		test(`appendJsonDb writes the first entry bare`, async () => {
			const filePath = join(scratch, "first.json.db");
			await appendJsonDb(filePath, { index:0 });
			expect(readText(filePath)).toBe(`{"index":0}`);
		});

		test(`appendJsonDb separates later entries with a leading newline`, async () => {
			const filePath = join(scratch, "later.json.db");
			await appendJsonDb(filePath, { index:0 });
			await appendJsonDb(filePath, { index:1 });
			expect(readText(filePath)).toBe(`{"index":0}\n{"index":1}`);
		});

		test(`appendJsonDb round-trips through line-by-line decodeJson, reviving encodeJson wrappers`, async () => {
			const filePath = join(scratch, "wrapped.json.db");
			await appendJsonDb(filePath, { big:9223372036854775807n });
			expect(parseLines(filePath)).toStrictEqual([ { big:9223372036854775807n } ]);
		});

		test(`appendJsonDb applies encoder options to both the first and appended records`, async () => {
			const filePath = join(scratch, "encoder.json.db");
			await appendJsonDb(filePath, { d:new Date("2020-06-01T12:34:56.789Z") }, { encoder:"stringify" });
			await appendJsonDb(filePath, { d:new Date("2021-01-01T00:00:00.000Z") }, { encoder:"stringify" });
			expect(readText(filePath)).toBe(`{"d":"2020-06-01T12:34:56.789Z"}\n{"d":"2021-01-01T00:00:00.000Z"}`);
		});

		test(`appendJsonDb encodes non-object items as JSON instead of passing them through raw`, async () => {
			const filePath = join(scratch, "string-item.json.db");
			await appendJsonDb(filePath, "a");
			await appendJsonDb(filePath, "b");
			expect(readText(filePath)).toBe(`"a"\n"b"`);
		});

	});
});
