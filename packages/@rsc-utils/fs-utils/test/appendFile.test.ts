import { mkdtempSync, readFileSync as fsReadBytes, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { appendFile } from "../build/index.js";

const readBytes = (filePath: string) => fsReadBytes(filePath);

describe("fs", () => {
	describe("appendFile", () => {

		let scratch: string;
		beforeAll(() => scratch = mkdtempSync(join(tmpdir(), "fs-appendFile-")));
		afterAll(() => rmSync(scratch, { force:true, recursive:true }));

		test(`appendFile creates the file when it doesn't exist and resolves true`, async () => {
			const filePath = join(scratch, "append.txt");
			expect(await appendFile(filePath, "one")).toBe(true);
			expect(readBytes(filePath).toString()).toBe("one");
		});

		test(`appendFile concatenates string data`, async () => {
			const filePath = join(scratch, "strings.txt");
			await appendFile(filePath, "one");
			await appendFile(filePath, "two");
			expect(readBytes(filePath).toString()).toBe("onetwo");
		});

		test(`appendFile accepts Buffer data`, async () => {
			const filePath = join(scratch, "buffers.bin");
			await appendFile(filePath, Buffer.from([1, 2]));
			await appendFile(filePath, Buffer.from([3]));
			expect([...readBytes(filePath)]).toEqual([1, 2, 3]);
		});

		test(`appendFile rejects with ENOENT when the directory doesn't exist`, async () => {
			await expect(appendFile(join(scratch, "no/such/dir/file.txt"), "x")).rejects.toMatchObject({ code:"ENOENT" });
		});

	});
});
