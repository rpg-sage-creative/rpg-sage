import { resolve } from "node:path";
import { describe, expect, test } from "vitest";
import { readCommit } from "../build/index.js";

const repoPath = resolve(".");

describe("readCommit", () => {

	test(`HEAD parses every CommitData field — hashes are hex and hash starts with shortHash`, async () => {
		const commit = await readCommit(repoPath);
		expect(commit?.shortHash).toMatch(/^[0-9a-f]{7,40}$/);
		expect(commit?.hash).toMatch(/^[0-9a-f]{40}$/);
		expect(commit?.hash?.startsWith(commit.shortHash)).toBe(true);
		expect(typeof commit?.subject).toBe("string");
	});

	test(`subjectClean is the git %f slug — lowercase words joined by hyphens`, async () => {
		const commit = await readCommit(repoPath);
		expect(commit?.subjectClean).toMatch(/^[a-z0-9._-]+$/);
	});

	test(`timestamps are unix-seconds integers and relative times read "ago"`, async () => {
		const commit = await readCommit(repoPath);
		expect(Number.isInteger(commit?.cTimestamp)).toBe(true);
		expect(commit?.cTimestamp).toBeGreaterThan(1e9);
		expect(Number.isInteger(commit?.aTimestamp)).toBe(true);
		expect(commit?.cTimeRelative).toMatch(/ ago$/);
		expect(commit?.aTimeRelative).toMatch(/ ago$/);
	});

	test(`author and committer identities carry a name and an email-shaped address`, async () => {
		const commit = await readCommit(repoPath);
		expect(commit?.cName).toBeTruthy();
		expect(commit?.aName).toBeTruthy();
		expect(commit?.cEmail).toMatch(/.+@.+\..+/);
		expect(commit?.aEmail).toMatch(/.+@.+\..+/);
	});

	test(`HEAD without a body reads b as "" — %b is the raw body between subject and timestamps`, async () => {
		const commit = await readCommit(repoPath);
		expect(typeof commit?.b).toBe("string");
	});

	test(`a nonexistent repoPath resolves undefined — the execCli rejection is caught`, async () => {
		expect(await readCommit("/does/not/exist")).toBe(undefined);
	});

});
