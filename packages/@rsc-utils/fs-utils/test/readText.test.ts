import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { readText } from "../build/index.js";

const jsonText = `{"index":0,"name":"zero"}`;

describe("fs", () => {
	describe("readText", () => {

		let scratch: string;
		beforeAll(() => {
			scratch = mkdtempSync(join(tmpdir(), "fs-readText-"));
			writeFileSync(join(scratch, "jsonFile.json"), jsonText); // exact bytes — no trailing newline
		});
		afterAll(() => rmSync(scratch, { force:true, recursive:true }));

		test(`readText decodes the file as utf8 by default`, async () => {
			expect(await readText(join(scratch, "jsonFile.json"))).toBe(jsonText);
		});

		test(`readText honors an explicit encoding`, async () => {
			expect(await readText(join(scratch, "jsonFile.json"), "base64")).toBe(Buffer.from(jsonText).toString("base64"));
		});

		test(`readText bubbles readFile's ENOENT rejection`, async () => {
			await expect(readText(join(scratch, "_jsonFile.json"))).rejects.toMatchObject({ code:"ENOENT" });
		});

	});
});
