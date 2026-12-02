import { resolve } from "node:path";
import { describe, expect, test } from "vitest";
import { readUnstagedChanges } from "../build/index.js";

const repoPath = resolve(".");

describe("readUnstagedChanges", () => {

	test(`this repo reads an array of path strings — shape only, since live working-tree state varies`, async () => {
		const unstaged = await readUnstagedChanges(repoPath);
		expect(Array.isArray(unstaged)).toBe(true);
		for (const file of unstaged) {
			expect(typeof file).toBe("string");
		}
	});

	test(`a nonexistent repoPath resolves [] — the execCli rejection is caught via noop`, async () => {
		expect(await readUnstagedChanges("/does/not/exist")).toStrictEqual([]);
	});

});
