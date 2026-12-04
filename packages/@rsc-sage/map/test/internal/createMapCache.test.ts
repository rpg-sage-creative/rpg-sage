import { describe, expect, test } from "vitest";
import { createMapCache } from "../../build/internal/index.js";
import type { GameMapData } from "../../build/index.js";

const mapData = {background:null, grid:[4, 2, "#000"], layers:[]} as unknown as GameMapData;

describe("createMapCache", () => {
	test("collects mutable state with empty image tracking and identity passthrough", () => {
		const cache = createMapCache(mapData, "image/webp");
		expect(cache.mapData).toBe(mapData);
		expect(cache.mimeType).toBe("image/webp");
		expect(cache.images.size).toBe(0);
		expect(cache.invalidImages.size).toBe(0);
		expect(cache.invalidImageUrls.size).toBe(0);
	});

	test("context and mapMeta start as undefined placeholders", () => {
		const cache = createMapCache(mapData, "image/png") as any;
		expect(cache.context).toBeUndefined();
		expect(cache.mapMeta).toBeUndefined();
	});

	test("images is a Map and the invalid trackers are Sets", () => {
		const cache = createMapCache(mapData, "image/png");
		expect(cache.images instanceof Map).toBe(true);
		expect(cache.invalidImages instanceof Set).toBe(true);
		expect(cache.invalidImageUrls instanceof Set).toBe(true);
	});
});
