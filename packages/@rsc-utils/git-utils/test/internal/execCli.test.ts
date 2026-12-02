import { resolve } from "node:path";
import { describe, expect, test } from "vitest";
import * as execCliModule from "../../build/internal/execCli.js";

// TYPING GAP: execCli is @internal, so stripInternal drops it from the emitted .d.ts (export {}) — but the runtime export remains.
const { execCli } = execCliModule as unknown as {
	execCli: (cmd: string, cwd: string) => Promise<string>;
};

// DESIGN NOTE: git writes informational messages to stderr, so any command that prints one rejects even at exit 0 —
// the reason every read* wrapper carries a catch. Not pinned live: triggering it would mutate repo state (e.g. checkout -b).

const repoPath = resolve(".");

describe("execCli", () => {

	test(`stdout resolves — git rev-parse --short HEAD in this repo is lowercase hex`, async () => {
		const out = await execCli("git rev-parse --short HEAD", repoPath);
		expect(out.trim()).toMatch(/^[0-9a-f]{7,40}$/);
	});

	test(`QUIRK: rev-parse --not-a-flag exits 0 and echoes the flag — git's unknown-option fatal lands on stderr while stdout still resolves`, async () => {
		expect(await execCli("git rev-parse --not-a-flag", repoPath)).toBe("--not-a-flag\n");
	});

	test(`QUIRK: rejection type depends on the failure — a git exit code rejects with an Error whose message embeds the fatal, while a spawn failure rejects with a bare ENOENT Error`, async () => {
		const gitFailure = await execCli("git rev-parse --verify no-such-ref-anywhere", repoPath).then(() => undefined, (ex: unknown) => ex);
		expect(gitFailure).toBeInstanceOf(Error); // exec errors are Errors, not the stderr string — that branch only fires on exit 0
		expect((gitFailure as { code?: number }).code).toBe(128); // git's usage/invalid-ref exit status
		expect(String((gitFailure as { message?: string }).message)).toContain("fatal: Needed a single revision");

		const spawnFailure = await execCli("git branch --show-current", "/does/not/exist").then(() => undefined, (ex: unknown) => ex);
		expect(spawnFailure).toBeInstanceOf(Error);
		expect(String((spawnFailure as { message?: string }).message)).toContain("ENOENT");
	});

});
