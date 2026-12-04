import { describe, expect, test } from "vitest";
import { createMapCache, drawMapImage } from "../../build/internal/index.js";

const fakeImage = {naturalHeight:8, naturalWidth:4} as any;

function makeCache(url = "u.png") {
	const cache = createMapCache({background:null, grid:[1, 1, null], layers:[]} as any, "image/png") as any;
	cache.images.set(url, fakeImage);
	cache.mapMeta = {pxPerCol:10, pxPerRow:20};
	const calls: any[][] = [];
	cache.context = {drawImage:(...args:any[]) => void calls.push(args), globalAlpha:0};
	return {cache, calls};
}

const layerMeta = {layerOffsetX:0, layerOffsetY:0, pxPerCol:10, pxPerRow:20};

describe("drawMapImage", () => {
	test("gridOffset 1,1 draws at the layer origin with full natural clip", async() => {
		const {cache, calls} = makeCache();
		await drawMapImage(cache, layerMeta as any, {gridOffset:[1, 1], size:[1, 1], url:"u.png"} as any);
		expect(calls).toHaveLength(1);
		expect(calls[0]).toEqual([fakeImage, 0, 0, 4, 8, 0, 0, 10, 20]);
	});

	test("grid offsets convert from a 1,1 origin to pixels", async() => {
		const {cache, calls} = makeCache();
		await drawMapImage(cache, layerMeta as any, {gridOffset:[3, 4], size:[1, 1], url:"u.png"} as any);
		expect(calls[0].slice(5, 7)).toEqual([20, 60]);
	});

	test("scale grows the destination around its center", async() => {
		const {cache, calls} = makeCache();
		await drawMapImage(cache, layerMeta as any, {gridOffset:[1, 1], scale:2, size:[1, 1], url:"u.png"} as any);
		expect(calls[0]).toEqual([fakeImage, 0, 0, 4, 8, -5, -10, 20, 40]);
	});

	test("pixelOffset overrides the grid offset and layer offsets are added", async() => {
		const {cache, calls} = makeCache();
		await drawMapImage(cache, {layerOffsetX:5, layerOffsetY:7, pxPerCol:10, pxPerRow:20} as any, {gridOffset:[3, 3], pixelOffset:[100, 200], size:[2, 2], url:"u.png"} as any);
		expect(calls[0].slice(5, 7)).toEqual([105, 207]);
		expect(calls[0].slice(7)).toEqual([20, 40]);
	});

	test("opacity is applied to globalAlpha before drawing", async() => {
		const {cache} = makeCache();
		await drawMapImage(cache, layerMeta as any, {gridOffset:[1, 1], opacity:0.5, size:[1, 1], url:"u.png"} as any);
		expect(cache.context.globalAlpha).toBe(0.5);
	});

	test("a drawImage failure is caught and the url tracked in invalidImages", async() => {
		const cache = createMapCache({background:null, grid:[1, 1, null], layers:[]} as any, "image/png") as any;
		cache.images.set("u.png", fakeImage);
		cache.mapMeta = {pxPerCol:10, pxPerRow:20};
		cache.context = {drawImage:() => {
			throw new Error("canvas boom");
		}, globalAlpha:1};
		await drawMapImage(cache, layerMeta as any, {gridOffset:[1, 1], size:[1, 1], url:"u.png"} as any);
		expect([...cache.invalidImages]).toEqual(["u.png"]);
	});

	test("QUIRK: a cached null image is a silent no-op, not an invalidImage", async() => {
		const cache = createMapCache({background:null, grid:[1, 1, null], layers:[]} as any, "image/png") as any;
		cache.images.set("u.png", null);
		cache.mapMeta = {pxPerCol:10, pxPerRow:20};
		cache.context = {drawImage:() => {
			throw new Error("should not draw");
		}, globalAlpha:1};
		await expect(drawMapImage(cache, layerMeta as any, {gridOffset:[1, 1], size:[1, 1], url:"u.png"} as any)).resolves.toBeUndefined();
		expect(cache.invalidImages.size).toBe(0);
	});

	test("clip metadata is honored, with width clamped to the columns remaining after x", async() => {
		const {cache, calls} = makeCache();
		await drawMapImage(cache, layerMeta as any, {clipHeight:4, clipWidth:2, clipX:-1, clipY:0, gridOffset:[1, 1], size:[1, 1], url:"u.png"} as any);
		// clipX -1 on a 4px image lands at x=3, leaving only one column of width
		expect(calls[0].slice(1, 5)).toEqual([3, 0, 1, 4]);
	});
});
