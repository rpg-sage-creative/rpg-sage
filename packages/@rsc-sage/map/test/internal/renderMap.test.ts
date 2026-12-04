import { createCanvas, loadImage as decodePng } from "@napi-rs/canvas";
import { describe, expect, test } from "vitest";
import { renderMap } from "../../build/internal/index.js";

function solidDataUrl(width: number, height: number, color = "#ffffff"): string {
	const cc = createCanvas(width, height);
	const ctx = cc.getContext("2d");
	ctx.fillStyle = color;
	ctx.fillRect(0, 0, width, height);
	return `data:image/png;base64,${cc.toBuffer("image/png").toString("base64")}`;
}

const WHITE = solidDataUrl(80, 60);
const RED = solidDataUrl(4, 4, "#ff0000");

describe("renderMap", () => {
	test("a background-only map renders to base64 png with empty invalid trackers", async() => {
		const response = await renderMap({background:{url:WHITE}, grid:null, layers:[]}, "image/png");
		expect(typeof response.base64).toBe("string");
		expect(Buffer.from(response.base64!, "base64").subarray(1, 4).toString("ascii")).toBe("PNG");
		expect(response.invalidImages).toEqual([]);
		expect(response.invalidImageUrls).toEqual([]);
	});

	test("webp output is encoded as RIFF", async() => {
		const response = await renderMap({background:{url:WHITE}, grid:null, layers:[]}, "image/webp");
		expect(Buffer.from(response.base64!, "base64").subarray(0, 4).toString("ascii")).toBe("RIFF");
	});

	test("mapData and mimeType echo back by identity/value", async() => {
		const mapData = {background:{url:WHITE}, grid:[4, 2, undefined], layers:[]};
		const response = await renderMap(mapData as any, "image/jpeg");
		expect(response.mapData).toBe(mapData);
		expect(response.mimeType).toBe("image/jpeg");
	});

	test("layer images are drawn at their grid offsets", async() => {
		const response = await renderMap({background:{url:WHITE}, grid:[4, 2, undefined], layers:[{images:[{gridOffset:[2, 2], size:[1, 1], url:RED}], offset:null}]}, "image/png");
		const out = await decodePng(Buffer.from(response.base64!, "base64"));
		const oc = createCanvas(80, 60);
		const octx = oc.getContext("2d");
		octx.drawImage(out, 0, 0);
		// token covers the cell from (20,30) to (40,60); sample its center
		expect([...octx.getImageData(30, 45, 1, 1).data].slice(0, 3)).toEqual([255, 0, 0]);
		// background remains outside the token cell
		expect([...octx.getImageData(5, 5, 1, 1).data].slice(0, 3)).toEqual([255, 255, 255]);
	});

	test("an unloadable layer image is tracked without failing the render", async() => {
		const response = await renderMap({background:{url:WHITE}, grid:null, layers:[{images:[{gridOffset:[1, 1], size:[1, 1], url:"bogus://x"}], offset:null}]}, "image/png");
		expect(response.base64).toBeTruthy();
		expect(response.invalidImageUrls).toEqual(["bogus://x"]);
	});

	test("a map with no background yields a null base64", async() => {
		const response = await renderMap({background:null, grid:[1, 1, undefined], layers:[]}, "image/png");
		expect(response.base64).toBeNull();
	});

	test("QUIRK: a null mapData crashes inside renderBackground rather than validating", async() => {
		await expect(renderMap(null as any, "image/png")).rejects.toThrow(/reading 'background'/);
	});

	test("grid lines and tokens compose in one render", async() => {
		const response = await renderMap({background:{url:WHITE}, grid:[4, 2, "#000"], layers:[{images:[{gridOffset:[1, 1], size:[4, 2], url:RED}], offset:null}]}, "image/png");
		const out = await decodePng(Buffer.from(response.base64!, "base64"));
		const oc = createCanvas(80, 60);
		const octx = oc.getContext("2d");
		octx.drawImage(out, 0, 0);
		// full-map token covers everything; grid lines were drawn before it
		expect([...octx.getImageData(40, 30, 1, 1).data].slice(0, 3)).toEqual([255, 0, 0]);
	});
});
