import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { listFiles } from "../build/index.js";

describe("fs", () => {
	describe("listFiles", () => {

		let tree: string;
		beforeAll(() => {
			tree = mkdtempSync(join(tmpdir(), "fs-listFiles-"));
			writeFileSync(join(tree, "one.json"), `{"index":0,"name":"one"}`);
			writeFileSync(join(tree, "two.json"), `{"index":0,"name":"two"}`);
			writeFileSync(join(tree, "notes.txt"), "not json");
			mkdirSync(join(tree, "sub"));
			writeFileSync(join(tree, "sub", "three.json"), `{"index":0,"name":"three"}`);
		});
		afterAll(() => rmSync(tree, { force:true, recursive:true }));

		test(`listFiles resolves every entry, files and dirs alike`, async () => {
			const names = await listFiles(tree);
			expect([...names].sort()).toStrictEqual([ "notes.txt", "one.json", "sub", "two.json" ]);
		});

		test(`listFiles with an extension filters to just the matching names`, async () => {
			expect(await listFiles(tree, "json")).toStrictEqual([ "one.json", "two.json" ]);
		});

		test(`listFiles with a non-matching extension resolves []`, async () => {
			expect(await listFiles(tree, "md")).toStrictEqual([]);
		});

		test(`listFiles rejects ENOENT for a missing dir`, async () => {
			await expect(listFiles(join(tree, "no-such-dir"))).rejects.toMatchObject({ code:"ENOENT" });
		});

	});
});
