import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { findJsonFile } from "../build/index.js";

describe("fs", () => {
	describe("findJsonFile", () => {

		let scratch: string;
		beforeAll(() => {
			scratch = mkdtempSync(join(tmpdir(), "fs-findJsonFile-"));
			writeFileSync(join(scratch, "jsonFile.json"), `{"index":0,"name":"zero"}`);
			writeFileSync(join(scratch, "jsonFileOne.json"), `{"index":0,"name":"one"}`);
			writeFileSync(join(scratch, "jsonFileTwo.json"), `{"index":0,"name":"two"}`);
		});
		afterAll(() => rmSync(scratch, { force:true, recursive:true }));

		test(`findJsonFile returns the first json whose content passes the filter`, async () => {
			const json = await findJsonFile<{ index:number; name:string }>(scratch, { contentFilter:json => json.name === "one" });
			expect(json).toStrictEqual({ index:0, name:"one" });
		});

		test(`findJsonFile matches a different contentFilter`, async () => {
			const json = await findJsonFile<{ index:number; name:string }>(scratch, { contentFilter:json => json.name === "two" });
			expect(json).toStrictEqual({ index:0, name:"two" });
		});

		test(`findJsonFile resolves undefined when nothing matches`, async () => {
			const json = await findJsonFile<{ index:number; name:string }>(scratch, { contentFilter:json => json.name === "nope" });
			expect(json).toBeUndefined();
		});

		test(`findJsonFile resolves undefined for a dir with no candidate files`, async () => {
			const empty = mkdtempSync(join(tmpdir(), "fs-findJsonFile-empty-"));
			const json = await findJsonFile(empty, { fileExt:"md", contentFilter:() => true });
			expect(json).toBeUndefined();
		});

		test(`QUIRK findJsonFile mutates the caller's options object (defaults fileExt to "json" in place)`, async () => {
			const options = { contentFilter:() => true };
			await findJsonFile(scratch, options);
			expect(options).toStrictEqual({ contentFilter:expect.any(Function), fileExt:"json" });
		});

	});
});
