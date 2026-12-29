import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { readFile, writeFile } from "../build/index.js";

describe("fs", () => {
	describe("writeFile", () => {

		let scratch: string;
		beforeAll(() => scratch = mkdtempSync(join(tmpdir(), "fs-writeFile-")));
		afterAll(() => rmSync(scratch, { force:true, recursive:true }));

		test(`writeFile encodes objects with encodeJson and resolves true`, async () => {
			const filePath = join(scratch, "object.json");
			expect(await writeFile(filePath, { index:0, name:"zero" })).toBe(true);
			expect((await readFile(filePath)).toString()).toBe(`{"index":0,"name":"zero"}`);
		});

		test(`writeFile wraps bigints the way encodeJson does`, async () => {
			const filePath = join(scratch, "bigint.json");
			await writeFile(filePath, { index:2, bigInt:9223372036854775807n });
			expect((await readFile(filePath)).toString()).toBe(`{"index":2,"bigInt":{"$bigint":"9223372036854775807"}}`);
		});

		test(`writeFile passes strings through unchanged`, async () => {
			const filePath = join(scratch, "text.txt");
			await writeFile(filePath, `{"index":0,"name":"zero"}`);
			expect((await readFile(filePath)).toString()).toBe(`{"index":0,"name":"zero"}`);
		});

		test(`writeFile passes Buffers through unchanged`, async () => {
			const filePath = join(scratch, "bytes.bin");
			await writeFile(filePath, Buffer.from([1, 2, 3]));
			expect([...await readFile(filePath)]).toEqual([1, 2, 3]);
		});

		test(`writeFile with makeDir creates missing parent dirs`, async () => {
			const filePath = join(scratch, "a/b/c/file.txt");
			expect(await writeFile(filePath, "x", { makeDir:true })).toBe(true);
			expect((await readFile(filePath)).toString()).toBe("x");
		});

		test(`writeFile without makeDir rejects ENOENT for a missing parent dir`, async () => {
			await expect(writeFile(join(scratch, "nope/deep/file.txt"), "x")).rejects.toMatchObject({ code:"ENOENT" });
		});

		test(`QUIRK a boolean passed as options silently disables makeDir (options?.makeDir reads a property off true)`, async () => {
			// TYPING GAP: the old tests passed `true` here; TS now rejects it, and at runtime makeDir never fires — the ENOENT rejection proves the dir was not created.
			const writeWithBoolean = writeFile as (filePath: string, content: unknown, options?: unknown) => Promise<boolean>;
			await expect(writeWithBoolean(join(scratch, "bool/deep/file.txt"), "x", true)).rejects.toMatchObject({ code:"ENOENT" });
		});

		test(`writeFile with prettify:true pretty-prints json (tabs, no inlining)`, async () => {
			const filePath = join(scratch, "prettify.json");
			await writeFile(filePath, { a:1, b:[1, 2] }, { prettify:true });
			expect((await readFile(filePath)).toString()).toBe(`{\n\t"a": 1,\n\t"b": [\n\t\t1,\n\t\t2\n\t]\n}`);
		});

		test(`writeFile prettify honors an explicit maxLineLength`, async () => {
			const filePath = join(scratch, "prettify-max.json");
			await writeFile(filePath, { one:"One" }, { prettify:{ maxLineLength:250 } });
			expect((await readFile(filePath)).toString()).toBe('{ "one": "One" }');
		});

		test(`writeFile with encoder stringify writes raw JSON (Date becomes an ISO string)`, async () => {
			const filePath = join(scratch, "stringify.json");
			await writeFile(filePath, { d:new Date("2020-06-01T12:34:56.789Z") }, { encoder:"stringify" });
			expect((await readFile(filePath)).toString()).toBe(`{"d":"2020-06-01T12:34:56.789Z"}`);
		});

		test(`writeFile forwards encodeOptions space`, async () => {
			const filePath = join(scratch, "space.json");
			await writeFile(filePath, { a:1 }, { encodeOptions:{ space:2 } });
			expect((await readFile(filePath)).toString()).toBe(`{\n  "a": 1\n}`);
		});

	});
});
