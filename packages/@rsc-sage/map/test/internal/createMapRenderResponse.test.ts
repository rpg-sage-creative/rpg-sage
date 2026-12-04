import { describe, expect, test } from "vitest";
import { createMapCache, createMapRenderResponse } from "../../build/internal/index.js";
import type { GameMapData } from "../../build/index.js";

const mapData = {background:null, grid:[4, 2, "#000"], layers:[]} as unknown as GameMapData;

function makeCache(mimeType = "image/png") {
	return createMapCache(mapData, mimeType as any) as any;
}

describe("createMapRenderResponse", () => {
	test("a null buffer becomes a null base64", () => {
		const response = createMapRenderResponse(makeCache(), null);
		expect(response.base64).toBeNull();
	});

	test("a buffer becomes its base64 string", () => {
		const response = createMapRenderResponse(makeCache(), Buffer.from("abc"));
		expect(response.base64).toBe(Buffer.from("abc").toString("base64"));
	});

	test("the invalid Sets are spread into arrays", () => {
		const cache = makeCache();
		cache.invalidImages.add("bad.png");
		cache.invalidImageUrls.add("bogus://x");
		const response = createMapRenderResponse(cache, null);
		expect(response.invalidImages).toEqual(["bad.png"]);
		expect(response.invalidImageUrls).toEqual(["bogus://x"]);
	});

	test("mapData and mimeType pass through by identity", () => {
		const cache = makeCache("image/jpeg");
		const response = createMapRenderResponse(cache, null);
		expect(response.mapData).toBe(mapData);
		expect(response.mimeType).toBe("image/jpeg");
	});
});
