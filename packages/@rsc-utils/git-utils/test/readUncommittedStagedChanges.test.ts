import { resolve } from "node:path";
import { describe, expect, test } from "vitest";
import { readUncommittedStagedChanges } from "../build/index.js";

const repoPath = resolve(".");

describe("readUncommittedStagedChanges", () => {

	test(`this repo reads an array of path strings — shape only, since live staged state varies between commits`, async () => {
		const staged = await readUncommittedStagedChanges(repoPath);
		expect(Array.isArray(staged)).toBe(true);
		for (const file of staged) {
			expect(typeof file).toBe("string");
		}
	});

	test(`a nonexistent repoPath resolves [] — the execCli rejection is caught via noop`, async () => {
		expect(await readUncommittedStagedChanges("/does/not/exist")).toStrictEqual([]);
	});

});
