import { describe, expect, test } from "vitest";
import { createMapCache, loadImage } from "../../build/internal/index.js";

function makeCache() {
	return createMapCache({background:null, grid:[1, 1, null], layers:[]} as any, "image/png");
}

describe("loadImage", () => {
	test("a cached url is returned by identity without any fetch", async() => {
		const cache = makeCache();
		const fakeImage = {naturalHeight:8, naturalWidth:4} as any;
		cache.images.set("u.png", fakeImage);
		expect(await loadImage(cache, {url:"u.png"})).toBe(fakeImage);
	});

	test("a failed url yields null, is tracked in invalidImageUrls, and the failure is cached", async() => {
		const cache = makeCache();
		expect(await loadImage(cache, {url:"bogus://x"})).toBeNull();
		expect([...cache.invalidImageUrls]).toEqual(["bogus://x"]);
		expect(cache.images.has("bogus://x")).toBe(true);
	});

	test("QUIRK: failed loads are cached, so a second call never retries", async() => {
		const cache = makeCache();
		await loadImage(cache, {url:"bogus://x"});
		const started = Date.now();
		expect(await loadImage(cache, {url:"bogus://x"})).toBeNull();
		expect(Date.now() - started).toBeLessThan(100);
	});

	test("a data url loads a real image with natural dimensions", async() => {
		const cache = makeCache();
		const canvas = await import("@napi-rs/canvas");
		const cc = canvas.createCanvas(4, 2);
		const dataUrl = "data:image/png;base64," + cc.toBuffer("image/png").toString("base64");
		const image = await loadImage(cache, {url:dataUrl});
		expect(image).not.toBeNull();
		expect([image!.naturalWidth, image!.naturalHeight]).toEqual([4, 2]);
		expect(cache.invalidImageUrls.size).toBe(0);
	});

	test("the same url is only fetched once across repeated calls", async() => {
		const cache = makeCache();
		const canvas = await import("@napi-rs/canvas");
		const dataUrl = "data:image/png;base64," + canvas.createCanvas(2, 2).toBuffer("image/png").toString("base64");
		const first = await loadImage(cache, {url:dataUrl});
		const second = await loadImage(cache, {url:dataUrl});
		expect(second).toBe(first);
		expect(cache.images.size).toBe(1);
	});
});
