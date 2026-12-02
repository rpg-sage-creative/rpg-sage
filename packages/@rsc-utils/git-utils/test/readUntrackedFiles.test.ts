import { resolve } from "node:path";
import { describe, expect, test } from "vitest";
import { readUntrackedFiles } from "../build/index.js";

const repoPath = resolve(".");

describe("readUntrackedFiles", () => {

	test(`this repo reads an array of path strings — shape only, since live untracked state varies`, async () => {
		const files = await readUntrackedFiles(repoPath);
		expect(Array.isArray(files)).toBe(true);
		for (const file of files) {
			expect(typeof file).toBe("string");
			expect(file).toBe(file.trim()); // each line is trimmed, so paths keep internal spaces intact
		}
	});

	test(`a nonexistent repoPath resolves [] — the rejection is caught and the optional chain collapses`, async () => {
		expect(await readUntrackedFiles("/does/not/exist")).toStrictEqual([]);
	});

});
