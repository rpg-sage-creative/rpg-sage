import { decodeJson } from "@rsc-utils/json-utils";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { readJson, readJsonFile } from "../build/index.js";

describe("fs", () => {
	describe("readJson", () => {

		let scratch: string;
		beforeAll(() => {
			scratch = mkdtempSync(join(tmpdir(), "fs-readJson-"));
			writeFileSync(join(scratch, "jsonFile.json"), `{"index":0,"name":"zero"}`);
		});
		afterAll(() => rmSync(scratch, { force:true, recursive:true }));

		test(`readJson parses the file into an object`, async () => {
			expect(await readJson(join(scratch, "jsonFile.json"))).toStrictEqual(decodeJson(`{"index":0,"name":"zero"}`));
		});

		test(`readJson revives encodeJson wrappers`, async () => {
			const wrapped = join(scratch, "wrapped.json");
			writeFileSync(wrapped, `{"big":{"$bigint":"9223372036854775807"}}`);
			expect(await readJson<{ big:bigint }>(wrapped)).toStrictEqual({ big:9223372036854775807n });
		});

		test(`readJson bubbles readText's ENOENT rejection`, async () => {
			await expect(readJson(join(scratch, "_jsonFile.json"))).rejects.toMatchObject({ code:"ENOENT" });
		});

		test(`readJson rejects with the SyntaxError from a malformed file`, async () => {
			const bad = join(scratch, "bad.json");
			writeFileSync(bad, "{oops");
			await expect(readJson(bad)).rejects.toBeInstanceOf(SyntaxError);
		});

		test(`@deprecated readJsonFile is the same function, kept as a name alias`, () => {
			expect(readJsonFile).toBe(readJson);
		});

	});
});
