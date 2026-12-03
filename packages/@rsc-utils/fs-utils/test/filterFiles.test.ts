import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { filterFiles } from "../build/index.js";

describe("fs", () => {
	describe("filterFiles", () => {

		let tree: string;
		beforeAll(() => {
			tree = mkdtempSync(join(tmpdir(), "fs-filterFiles-"));
			writeFileSync(join(tree, "one.json"), `{"index":0,"name":"one"}`);
			writeFileSync(join(tree, "two.json"), `{"index":0,"name":"two"}`);
			writeFileSync(join(tree, "notes.txt"), "not json");
			mkdirSync(join(tree, "sub"));
			writeFileSync(join(tree, "sub", "three.json"), `{"index":0,"name":"three"}`);
			writeFileSync(join(tree, "sub", "skip.txt"), "skipped");
		});
		afterAll(() => rmSync(tree, { force:true, recursive:true }));

		const p = (...parts: string[]) => join(tree, ...parts);
		const one = () => p("one.json");
		const two = () => p("two.json");
		const three = () => p("sub", "three.json");

		test(`filterFiles with fileExt resolves full paths of the matching files`, async () => {
			const found = await filterFiles(tree, { fileExt:"json" });
			expect([...found].sort()).toStrictEqual([ one(), two() ].sort());
		});

		test(`filterFiles with a fileFilter resolves the paths the filter accepts`, async () => {
			expect(await filterFiles(tree, { fileFilter:name => name.endsWith(".txt") })).toStrictEqual([ p("notes.txt") ]);
		});

		test(`filterFiles combines fileExt and fileFilter with AND`, async () => {
			expect(await filterFiles(tree, { fileExt:"json", fileFilter:name => name !== "two.json" })).toStrictEqual([ one() ]);
		});

		test(`filterFiles recursive descends into dirs (children land in readdir order, not sorted)`, async () => {
			const found = await filterFiles(tree, { fileExt:"json", recursive:true });
			expect([...found].sort()).toStrictEqual([ one(), two(), three() ].sort());
		});

		test(`filterFiles recursive honors dirFilter`, async () => {
			const found = await filterFiles(tree, { fileExt:"json", recursive:true, dirFilter:name => name !== "sub" });
			expect([...found].sort()).toStrictEqual([ one(), two() ].sort());
		});

		test(`filterFiles without a fileExt or fileFilter throws`, async () => {
			// TYPING GAP: the Options union requires one of fileExt/fileFilter, but the runtime guard exists and is worth pinning.
			await expect(filterFiles(tree, {} as { fileExt:string })).rejects.toThrow(`filterFiles must be given a fileExt or fileFilter`);
		});

		test(`QUIRK filterFiles swallows the readdir rejection and resolves [] for a missing dir`, async () => {
			expect(await filterFiles(p("no-such-dir"), { fileExt:"json" })).toStrictEqual([]);
		});

	});
});
