import { describe, expect, test } from "vitest";
import { readJsonFetchHeaders } from "../build/index.js";

// DESIGN NOTE: resolves ./config/json-fetch-headers.json relative to the process cwd —
// vitest runs from the repo root, so these pins read the REAL config file.
// A missing file would degrade to {} via errorReturnUndefined, but that path is unreachable from repo root.

describe("readJsonFetchHeaders", () => {

	test(`readJsonFetchHeaders() returns the repo's config/json-fetch-headers.json contents`, async () => {
		expect(await readJsonFetchHeaders()).toEqual({ "User-Agent":"RPG Sage Pathbuilder Character Importer - rpgsage.app" });
	});

	test(`readJsonFetchHeaders() caches on first use — the second call returns the identical object`, async () => {
		const first = await readJsonFetchHeaders();
		const second = await readJsonFetchHeaders();
		expect(second).toBe(first);
	});

	test(`the cached record is a plain string map usable as fetch headers`, async () => {
		const headers = await readJsonFetchHeaders();
		expect(Object.entries(headers).every(([key, value]) => typeof(key) === "string" && typeof(value) === "string")).toBe(true);
	});

});
