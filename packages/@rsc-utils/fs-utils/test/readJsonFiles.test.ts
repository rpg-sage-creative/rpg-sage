import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { readJsonFiles } from "../build/index.js";

type Named = { index:number; name:string };

describe("fs", () => {
	describe("readJsonFiles", () => {

		const one = { index:0, name:"one" };
		const two = { index:0, name:"two" };

		let scratch: string;
		beforeAll(() => {
			scratch = mkdtempSync(join(tmpdir(), "fs-readJsonFiles-"));
			writeFileSync(join(scratch, "jsonFile.json"), `{"index":0,"name":"zero"}`);
			writeFileSync(join(scratch, "jsonFileOne.json"), `{"index":0,"name":"one"}`);
			writeFileSync(join(scratch, "jsonFileTwo.json"), `{"index":0,"name":"two"}`);
		});
		afterAll(() => rmSync(scratch, { force:true, recursive:true }));

		test(`readJsonFiles with a contentFilter returns just the matching objects`, async () => {
			const json = await readJsonFiles<Named>(scratch, { contentFilter:json => json.name === "one" });
			expect(json).toStrictEqual([ one ]);
		});

		test(`readJsonFiles keeps readdir order (jsonFile.json, jsonFileOne.json, jsonFileTwo.json)`, async () => {
			const contentFilter = (json:Named) => [ "one", "two" ].includes(json.name);
			const json = await readJsonFiles<Named>(scratch, { contentFilter });
			expect(json).toStrictEqual([ one, two ]);
		});

		test(`readJsonFiles with no match returns []`, async () => {
			const json = await readJsonFiles<Named>(scratch, { contentFilter:json => json.name === "nope" });
			expect(json).toStrictEqual([]);
		});

		test(`readJsonFiles with no options defaults to every .json file`, async () => {
			const json = await readJsonFiles<Named>(scratch);
			expect(json.map(({ name }) => name)).toStrictEqual([ "zero", "one", "two" ]);
		});

		test(`readJsonFiles returns [] for a dir with no candidate files`, async () => {
			expect(await readJsonFiles(scratch, { fileExt:"md", contentFilter:() => true })).toStrictEqual([]);
		});

	});
});
