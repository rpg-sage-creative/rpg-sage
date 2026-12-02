import { afterAll, describe, expect, test } from "vitest";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { formatDataFilePath } from "../build/index.js";

// TYPING GAP: setDataRoot is @internal — stripped from the emitted .d.ts but still exported at
// runtime. The scratch-root seam reaches it via cast (see getDataRoot.test.ts).
import * as dataRootModule from "../build/index.js";

const { setDataRoot } = dataRootModule as unknown as { setDataRoot: (dataPath: string) => string };

const scratch = mkdtempSync(join(tmpdir(), "env-formatDataFilePath-"));
setDataRoot(scratch);

afterAll(() => {
	rmSync(scratch, { recursive:true, force:true });
});

describe("formatDataFilePath", () => {

	test(`formatDataFilePath(["sub"], "character") appends the default ".json" extension: <scratch>/sub/character.json`, () => {
		expect(formatDataFilePath(["sub"], "character")).toBe(join(scratch, "sub", "character.json"));
	});

	test(`formatDataFilePath("sub", "character.json") does not double-append — a name already ending in ".json" skips the default ext`, () => {
		expect(formatDataFilePath("sub", "character.json")).toBe(join(scratch, "sub", "character.json"));
	});

	test(`formatDataFilePath("sub", "data", "csv") passes the explicit ext through: <scratch>/sub/data.csv`, () => {
		expect(formatDataFilePath("sub", "data", "csv")).toBe(join(scratch, "sub", "data.csv"));
	});

	test(`QUIRK: an explicit ext is still appended to a ".json" name — formatDataFilePath("sub", "character.json", "csv") yields the double extension character.json.csv`, () => {
		expect(formatDataFilePath("sub", "character.json", "csv")).toBe(join(scratch, "sub", "character.json.csv"));
	});

	test(`QUIRK: options.base ignores ext entirely — path.format drops ext when base is set, so { dir:"sub", base:"notes.txt", ext:"csv" } returns notes.txt (the docstring promises the ext is appended)`, () => {
		expect(formatDataFilePath({ dir:"sub", base:"notes.txt" })).toBe(join(scratch, "sub", "notes.txt"));
		// TYPING GAP: the Options union declares ext?: never alongside base, so passing both is a compile error —
		// the type system prevents expressing the docstring's promise; at runtime path.format would drop ext anyway.
		expect(formatDataFilePath({ dir:"sub", base:"notes.txt", ext:"csv" } as never)).toBe(join(scratch, "sub", "notes.txt"));
	});

	test(`formatDataFilePath({ dir:"sub", subDir:"deep", name:"thing" }) joins the un-created childPath into dir: <scratch>/sub/deep/thing.json`, () => {
		expect(formatDataFilePath({ dir:"sub", subDir:"deep", name:"thing" })).toBe(join(scratch, "sub", "deep", "thing.json"));
	});

	test(`DESIGN NOTE: subDir is NOT ensured by getDataRoot (unlike dir) — the returned path may not exist on disk`, () => {
		const filePath = formatDataFilePath({ dir:"sub", subDir:"ghost", name:"thing" });
		expect(filePath).toBe(join(scratch, "sub", "ghost", "thing.json"));
		expect(existsSync(join(scratch, "sub", "ghost"))).toBe(false);
	});

});
