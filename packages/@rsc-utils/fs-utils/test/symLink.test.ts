import { mkdtempSync, readlinkSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { fileExists, readJson, symLink } from "../build/index.js";

describe("fs", () => {
	describe("symLink", () => {

		let scratch: string;
		beforeAll(() => {
			scratch = mkdtempSync(join(tmpdir(), "fs-symLink-"));
			writeFileSync(join(scratch, "target.json"), `{"index":0,"name":"zero"}`);
		});
		afterAll(() => rmSync(scratch, { force:true, recursive:true }));

		const target = () => join(scratch, "target.json");

		test(`symLink creates the link (makeDir builds the parent) and resolves true`, async () => {
			const link = join(scratch, "links/a.link");
			expect(await symLink(target(), link, { makeDir:true })).toBe(true);
			expect(await fileExists(link)).toBe(true);
			expect(await readJson(link)).toStrictEqual(await readJson(target()));
		});

		test(`BUG FIX EEXIST without overwrite resolves false (the callback error used to be swallowed and resolve true)`, async () => {
			const link = join(scratch, "exists.link");
			await symLink(target(), link);
			expect(await symLink(target(), link)).toBe(false);
		});

		test(`BUG FIX EEXIST with overwrite deletes and re-links to the new target`, async () => {
			const other = join(scratch, "other.json");
			writeFileSync(other, `{"index":1,"name":"one"}`);
			const link = join(scratch, "overwritten.link");
			await symLink(target(), link);
			expect(await symLink(other, link, { overwrite:true })).toBe(true);
			expect(readlinkSync(link)).toBe(other);
		});

		test(`symLink without makeDir resolves false when the parent dir is missing (the error is logged, not bubbled)`, async () => {
			expect(await symLink(target(), join(scratch, "no/such/dir/x.link"))).toBe(false);
		});

	});
});
