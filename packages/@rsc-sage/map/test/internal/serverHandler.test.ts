import { createCanvas } from "@napi-rs/canvas";
import { describe, expect, test } from "vitest";
import { serverHandler } from "../../build/internal/index.js";

function solidDataUrl(width: number, height: number): string {
	const cc = createCanvas(width, height);
	return `data:image/png;base64,${cc.toBuffer("image/png").toString("base64")}`;
}

const WHITE = solidDataUrl(80, 60);

function makePayload() {
	return {mapData:{background:{url:WHITE}, grid:[4, 2, null], layers:[]}, mimeType:"image/png"} as any;
}

describe("serverHandler", () => {
	test("an object payload renders a 200 json response with base64", async() => {
		const result = await serverHandler(makePayload());
		expect(result.statusCode).toBe(200);
		expect(result.contentType).toBe("application/json");
		expect(typeof (result.body as any).base64).toBe("string");
	});

	test("a Buffer payload is parsed as json first", async() => {
		const result = await serverHandler(Buffer.from(JSON.stringify(makePayload())) as any);
		expect(result.statusCode).toBe(200);
	});

	test("malformed json yields a 500 data-error envelope", async() => {
		const result = await serverHandler(Buffer.from("{bad") as any);
		expect(result.statusCode).toBe(500);
		const body = result.body as any;
		expect(body.dataError).toBe(true);
		expect(body.error).toMatch(/payload could not be parsed/);
	});

	test("a null mapData yields a 500 data-error envelope naming the failure", async() => {
		const result = await serverHandler({mapData:null, mimeType:"image/png"} as any);
		expect(result.statusCode).toBe(500);
		const body = result.body as any;
		expect(body.dataError).toBe(true);
		expect(body.error).toMatch(/background/);
	});

	test("the render response is echoed in the body", async() => {
		const payload = makePayload();
		const result: any = await serverHandler(payload);
		expect(result.body.mapData).toBe(payload.mapData);
		expect(result.body.mimeType).toBe("image/png");
	});

	test("invalidImageUrls from the render flow through to the body", async() => {
		const payload = makePayload();
		payload.mapData.background.url = "bogus://x";
		const result: any = await serverHandler(payload);
		expect(result.statusCode).toBe(200);
		expect(result.body.base64).toBeNull();
		expect(result.body.invalidImageUrls).toEqual(["bogus://x"]);
	});
});
