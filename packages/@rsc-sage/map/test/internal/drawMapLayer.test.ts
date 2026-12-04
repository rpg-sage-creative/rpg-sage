import { describe, expect, test } from "vitest";
import { createMapCache, drawMapLayer } from "../../build/internal/index.js";

const fakeImage = {naturalHeight:8, naturalWidth:4} as any;
const imageMeta = {gridOffset:[1, 1], size:[1, 1], url:"u.png"};

function makeCache() {
	const cache = createMapCache({background:null, grid:[1, 1, null], layers:[]} as any, "image/png") as any;
	cache.images.set("u.png", fakeImage);
	cache.mapMeta = {pxPerCol:10, pxPerRow:20};
	const calls: any[][] = [];
	cache.context = {drawImage:(...args:any[]) => void calls.push(args), globalAlpha:1};
	return {cache, calls};
}

describe("drawMapLayer", () => {
	test("layer gridOffset converts to pixel layer offsets", async() => {
		const {cache, calls} = makeCache();
		await drawMapLayer(cache, {images:[imageMeta], offset:{gridOffset:[3, 4]}} as any);
		expect(calls).toHaveLength(1);
		// image gridOffset [1,1] => (0,0) plus layer offset (2*10, 3*20)
		expect(calls[0].slice(5, 7)).toEqual([20, 60]);
	});

	test("layer pixelOffset overrides its gridOffset", async() => {
		const {cache, calls} = makeCache();
		await drawMapLayer(cache, {images:[imageMeta], offset:{gridOffset:[9, 9], pixelOffset:[50, 60]}} as any);
		expect(calls[0].slice(5, 7)).toEqual([50, 60]);
	});

	test("a null offset puts images at the layer origin", async() => {
		const {cache, calls} = makeCache();
		await drawMapLayer(cache, {images:[imageMeta], offset:null} as any);
		expect(calls[0].slice(5, 7)).toEqual([0, 0]);
	});

	test("every image in the layer is drawn in order", async() => {
		const {cache, calls} = makeCache();
		await drawMapLayer(cache, {images:[imageMeta, {...imageMeta, gridOffset:[2, 1]}], offset:null} as any);
		expect(calls).toHaveLength(2);
		expect(calls[1].slice(5, 7)).toEqual([10, 0]);
	});

	test("an empty layer is a no-op", async() => {
		const {cache, calls} = makeCache();
		await drawMapLayer(cache, {images:[], offset:null} as any);
		expect(calls).toHaveLength(0);
	});

	test("a null layer is a no-op", async() => {
		const {cache, calls} = makeCache();
		await expect(drawMapLayer(cache, null as any)).resolves.toBeUndefined();
		expect(calls).toHaveLength(0);
	});

	test("QUIRK: a layer without an images array is silently skipped", async() => {
		const {cache, calls} = makeCache();
		await drawMapLayer(cache, {offset:null} as any);
		expect(calls).toHaveLength(0);
	});
});
