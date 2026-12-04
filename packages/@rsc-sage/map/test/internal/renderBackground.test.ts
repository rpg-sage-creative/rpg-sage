import { createCanvas, loadImage as decodePng } from "@napi-rs/canvas";
import { describe, expect, test } from "vitest";
import { createMapCache, renderBackground } from "../../build/internal/index.js";

function solidDataUrl(width: number, height: number, color = "#ffffff"): string {
	const cc = createCanvas(width, height);
	const ctx = cc.getContext("2d");
	ctx.fillStyle = color;
	ctx.fillRect(0, 0, width, height);
	return `data:image/png;base64,${cc.toBuffer("image/png").toString("base64")}`;
}

function makeCache(background: any, grid: any) {
	return createMapCache({background, grid, layers:[]} as any, "image/png") as any;
}

async function sample(cache: any): Promise<(x:number, y:number) => number> {
	const png = cache.context.canvas.toBuffer("image/png");
	const out = await decodePng(png);
	const oc = createCanvas(80, 60);
	const octx = oc.getContext("2d");
	octx.drawImage(out, 0, 0);
	return (x, y) => octx.getImageData(x, y, 1, 1).data[0];
}

describe("renderBackground", () => {
	test("no background returns false and leaves the cache untouched", async() => {
		const cache = makeCache(null, [1, 1, null]);
		expect(await renderBackground(cache)).toBe(false);
		expect(cache.mapMeta).toBeUndefined();
		expect(cache.context).toBeUndefined();
	});

	test("an unloadable background returns false and tracks the url", async() => {
		const cache = makeCache({url:"bogus://x"}, [1, 1, null]);
		expect(await renderBackground(cache)).toBe(false);
		expect([...cache.invalidImageUrls]).toEqual(["bogus://x"]);
	});

	test("a real background creates the canvas and computes pxPerCol/pxPerRow", async() => {
		const cache = makeCache({url:solidDataUrl(80, 60)}, [4, 2, null]);
		expect(await renderBackground(cache)).toBe(true);
		expect(cache.mapMeta).toEqual({pxPerCol:20, pxPerRow:30});
		expect(typeof cache.context).toBe("object");
	});

	test("grid lines land on pxPerRow multiples, not pxPerCol", async() => {
		const cache = makeCache({url:solidDataUrl(80, 60)}, [4, 2, "#000"]);
		await renderBackground(cache);
		const lum = await sample(cache);
		// horizontal interior line at row 1 => y = 1 * pxPerRow = 30
		expect(lum(10, 30)).toBeLessThan(128);
		// the old pxPerCol bug would have drawn it at y = 1 * pxPerCol = 20
		expect(lum(10, 20)).toBeGreaterThan(200);
		// vertical interior lines at x = 20 and x = 40 are unaffected
		expect(lum(20, 10)).toBeLessThan(128);
		expect(lum(40, 10)).toBeLessThan(128);
	});

	test("QUIRK: a named grid color is silently ignored, so no grid is drawn", async() => {
		const cache = makeCache({url:solidDataUrl(80, 60)}, [4, 2, "red"]);
		await renderBackground(cache);
		const lum = await sample(cache);
		expect(lum(10, 30)).toBeGreaterThan(200);
		expect(lum(20, 10)).toBeGreaterThan(200);
	});

	test("grid defaults to 1x1 when absent", async() => {
		const cache = makeCache({url:solidDataUrl(80, 60)}, null);
		await renderBackground(cache);
		expect(cache.mapMeta).toEqual({pxPerCol:80, pxPerRow:60});
	});

	test("clip metadata shrinks the canvas to the clipped region", async() => {
		const cache = makeCache({clipHeight:40, clipWidth:20, clipX:10, clipY:5, url:solidDataUrl(80, 60)}, [1, 1, null]);
		await renderBackground(cache);
		expect(cache.mapMeta).toEqual({pxPerCol:20, pxPerRow:40});
	});

	test("a cached failed image short-circuits to false without refetching", async() => {
		const cache = makeCache({url:"bogus://y"}, [1, 1, null]);
		cache.images.set("bogus://y", null);
		const started = Date.now();
		expect(await renderBackground(cache)).toBe(false);
		expect(Date.now() - started).toBeLessThan(100);
	});
});
