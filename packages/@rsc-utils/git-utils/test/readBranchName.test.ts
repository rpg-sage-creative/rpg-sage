import { resolve } from "node:path";
import { describe, expect, test } from "vitest";
import { readBranchName } from "../build/index.js";

const repoPath = resolve(".");

describe("readBranchName", () => {

	test(`this repo reads a single-line branch name — no newlines, already trimmed`, async () => {
		const branch = await readBranchName(repoPath);
		expect(branch).toBeTruthy();
		expect(branch).toMatch(/^[^\s/]+(\/[^\s/]+)*$/); // e.g. "develop" or "feature/search"
		expect(branch).toBe(branch?.trim());
	});

	test(`a nonexistent repoPath resolves undefined — the execCli rejection is caught via noop`, async () => {
		expect(await readBranchName("/does/not/exist")).toBe(undefined);
	});

});
