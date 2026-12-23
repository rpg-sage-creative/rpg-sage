import { createCanvas } from "@napi-rs/canvas";
import { getJson } from "@rsc-utils/https-utils";
import { createServer, type AddressInfo } from "node:http";
import { beforeEach, describe, expect, test } from "vitest";
import { RenderableMap } from "../build/index.js";
import type { GameMapData, MapRenderResponse } from "../build/index.js";
import type { Awaitable } from "@rsc-utils/type-utils";

function solidDataUrl(width: number, height: number): string {
	const cc = createCanvas(width, height);
	return `data:image/png;base64,${cc.toBuffer("image/png").toString("base64")}`;
}

const WHITE = solidDataUrl(80, 60);

class GoodMap extends RenderableMap {
	public getBackground() {
		return {url:WHITE};
	}
	public getGrid(): [number, number, string | undefined] {
		return [4, 2, undefined];
	}
	public getLayers() {
		return [];
	}
	public toJSON(): GameMapData {
		return {background:{url:WHITE}, grid:[4, 2, undefined], layers:[]};
	}
	public static async testRender(mapData: GameMapData) {
		return this._testRender(mapData);
	}
}

class SyncThrowingMap extends RenderableMap {
	public getBackground() {
		return null as any;
	}
	public getGrid(): [number, number, string | undefined] {
		return [1, 1, undefined];
	}
	public getLayers() {
		return [];
	}
	public toJSON(): Awaitable<GameMapData> {
		throw new Error("boom");
	}
}

class AsyncRejectingMap extends SyncThrowingMap {
	public toJSON(): Awaitable<GameMapData> {
		return Promise.reject(new Error("nope"));
	}
}

beforeEach(() => {
	RenderableMap.awsEndpointUrl = "";
	RenderableMap.endpointUrl = "";
});

describe("RenderableMap.setEndpoint", () => {
	test("a string url is stored verbatim", () => {
		RenderableMap.setEndpoint("http://x:1");
		expect(RenderableMap.endpointUrl).toBe("http://x:1");
	});

	test("a port builds a localhost http url", () => {
		RenderableMap.setEndpoint({port:8080});
		expect(RenderableMap.endpointUrl).toBe("http://localhost:8080");
	});

	test("secure and hostname are honored", () => {
		RenderableMap.setEndpoint({hostname:"h", port:8443, secure:true});
		expect(RenderableMap.endpointUrl).toBe("https://h:8443");
	});

	test("a padded url is trimmed before it is stored", () => {
		RenderableMap.setEndpoint("  http://x:1  ");
		expect(RenderableMap.endpointUrl).toBe("http://x:1");
	});

	test("QUIRK: url syntax is not validated, only emptiness", () => {
		RenderableMap.setEndpoint("not-a-url");
		expect(RenderableMap.endpointUrl).toBe("not-a-url");
	});

	test("an empty url throws TypeError", () => {
		RenderableMap.endpointUrl = "http://keep";
		expect(() => RenderableMap.setEndpoint("")).toThrow(TypeError);
		expect(() => RenderableMap.setEndpoint("")).toThrow(/endpointOrUrl.*non-empty url/);
		expect(RenderableMap.endpointUrl).toBe("http://keep");
	});

	test("a whitespace-only url throws TypeError", () => {
		expect(() => RenderableMap.setEndpoint("   ")).toThrow(/non-empty url/);
	});

	test("a port-less endpoint throws TypeError and keeps the previous url", () => {
		RenderableMap.setEndpoint("http://keep");
		expect(() => RenderableMap.setEndpoint({})).toThrow(TypeError);
		expect(() => RenderableMap.setEndpoint({})).toThrow(/endpointOrUrl\.port.*integer between 1 and 65535 \(inclusive\)/);
		expect(RenderableMap.endpointUrl).toBe("http://keep");
	});

	test("port 0 throws RangeError, not a silent no-op", () => {
		RenderableMap.setEndpoint("http://keep");
		expect(() => RenderableMap.setEndpoint({port:0})).toThrow(RangeError);
		expect(() => RenderableMap.setEndpoint({port:0})).toThrow(/endpointOrUrl\.port.*integer between 1 and 65535 \(inclusive\)/);
		expect(RenderableMap.endpointUrl).toBe("http://keep");
	});

	test("out-of-range ports throw RangeError", () => {
		expect(() => RenderableMap.setEndpoint({port:99999})).toThrow(RangeError);
		expect(() => RenderableMap.setEndpoint({port:-1})).toThrow(RangeError);
	});

	test("non-integer ports throw TypeError", () => {
		expect(() => RenderableMap.setEndpoint({port:80.5})).toThrow(TypeError);
		expect(() => RenderableMap.setEndpoint({port:NaN})).toThrow(TypeError);
	});

	test("an empty hostname throws TypeError", () => {
		expect(() => RenderableMap.setEndpoint({hostname:"", port:8080})).toThrow(/endpointOrUrl\.hostname.*non-empty hostname/);
	});

	test("null and undefined endpoints throw TypeError", () => {
		expect(() => RenderableMap.setEndpoint(null as any)).toThrow(/endpointOrUrl.*url string or an endpoint object.*Received null/);
		expect(() => RenderableMap.setEndpoint(undefined as any)).toThrow(/url string or an endpoint object/);
	});

	test("a number endpoint throws TypeError naming the received type", () => {
		expect(() => RenderableMap.setEndpoint(8080 as any)).toThrow(/Received type number \(8080\)/);
	});

	test("setEndpoints sets both aws and local endpoints", () => {
		RenderableMap.setEndpoints({aws:"http://aws", port:9000});
		expect(RenderableMap.awsEndpointUrl).toBe("http://aws");
		expect(RenderableMap.endpointUrl).toBe("http://localhost:9000");
	});

	test("setAwsEndpointUrl stores the aws url", () => {
		RenderableMap.setAwsEndpointUrl("http://aws2");
		expect(RenderableMap.awsEndpointUrl).toBe("http://aws2");
	});
});

describe("RenderableMap.render", () => {
	test("a sync toJSON throw renders null instead of crashing", async() => {
		expect(await new SyncThrowingMap().render()).toBeNull();
	});

	test("an async toJSON rejection renders null", async() => {
		expect(await new AsyncRejectingMap().render()).toBeNull();
	});

	test("a toJSON failure in renderWithResponse yields all-undefined parts", async() => {
		const result = await new SyncThrowingMap().renderWithResponse("image/png");
		expect(result).toEqual({buffer:undefined, mapData:undefined, mimeType:"image/png", response:undefined});
	});

	test("with no endpoints it renders in the main thread", async() => {
		const buffer = await new GoodMap().render("image/png");
		expect(Buffer.isBuffer(buffer)).toBe(true);
		expect(buffer!.length).toBeGreaterThan(0);
	});

	test("unreachable aws and map endpoints fall back to the main thread", async() => {
		RenderableMap.setAwsEndpointUrl("http://127.0.0.1:1");
		RenderableMap.setEndpoint("http://127.0.0.1:1");
		const started = Date.now();
		const buffer = await new GoodMap().render("image/png");
		expect(Buffer.isBuffer(buffer)).toBe(true);
		expect(Date.now() - started).toBeLessThan(5000);
	});

	test("localhost endpoints are detected as down and fall back to local rendering", async() => {
		RenderableMap.setEndpoint("http://localhost:1");
		const buffer = await new GoodMap().render();
		expect(Buffer.isBuffer(buffer)).toBe(true); // classifyError sees the connect failure, so the cascade renders in-process
	});

	test("a hostname that does not resolve falls back to local rendering", async() => {
		RenderableMap.setEndpoint("http://sage-map-does-not-exist.invalid:3999");
		const buffer = await new GoodMap().render("image/png");
		expect(Buffer.isBuffer(buffer)).toBe(true); // classifyError sees the dns failure, so the cascade renders in-process
	});

	test("an unsupported-protocol endpoint falls back to local rendering", async() => {
		RenderableMap.setEndpoint("ftp://localhost:1");
		const buffer = await new GoodMap().render("image/png");
		expect(Buffer.isBuffer(buffer)).toBe(true); // any transport failure falls back, so the cascade renders in-process
	});

	test("renderWithResponse carries the full response through", async() => {
		const result = await new GoodMap().renderWithResponse("image/webp");
		expect(result.buffer!.length).toBeGreaterThan(0);
		expect(result.response!.mimeType).toBe("image/webp");
		expect(result.mapData).toBeDefined();
	});

	test("_testRender renders arbitrary map data through the cascade", async() => {
		const response = await GoodMap.testRender({background:{url:WHITE}, grid:null, layers:[]});
		expect(typeof response.base64).toBe("string");
	});

	test("a server-side data-error envelope surfaces as a throw", async() => {
		const server = createServer((req, res) => {
			res.writeHead(500, { "Content-Type":"application/json" });
			res.end(JSON.stringify({ error:"Error rendering map!", dataError:true }));
		});
		await new Promise<void>(resolve => server.listen(0, resolve));
		const port = (server.address() as AddressInfo).port;
		try {
			RenderableMap.setEndpoint(`http://localhost:${port}`);
			await expect(new GoodMap().render()).rejects.toThrow("Error rendering map!");
		}finally {
			server.close();
			server.closeAllConnections();
		}
	});

	test("a server error without dataError falls back to local rendering", async() => {
		const server = createServer((req, res) => {
			res.writeHead(500, { "Content-Type":"application/json" });
			res.end(JSON.stringify({ error:"Unknown Error" }));
		});
		await new Promise<void>(resolve => server.listen(0, resolve));
		const port = (server.address() as AddressInfo).port;
		try {
			RenderableMap.setEndpoint(`http://localhost:${port}`);
			const buffer = await new GoodMap().render("image/png");
			expect(Buffer.isBuffer(buffer)).toBe(true); // a non-data server error retries in-process, where it may still succeed
		}finally {
			server.close();
			server.closeAllConnections();
		}
	});

	test("render defaults the mimeType to image/webp", async() => {
		const result = await new GoodMap().renderWithResponse();
		expect(result.response!.mimeType).toBe("image/webp");
	});
});

describe("RenderableMap.startServer", () => {
	test("an in-process server renders over HTTP and destroys cleanly", async() => {
		const port = 20000 + Math.floor(Math.random() * 10000);
		const server = RenderableMap.startServer(port);
		try {
			await new Promise(resolve => setTimeout(resolve, 50));
			RenderableMap.setEndpoint(`http://localhost:${port}`);
			const response = await getJson<MapRenderResponse>(`http://localhost:${port}`, { postData:{mapData:{background:{url:WHITE}, grid:[4, 2, undefined], layers:[]}, mimeType:"image/png"} });
			expect(typeof response.base64).toBe("string");
			const buffer = await new GoodMap().render("image/png");
			expect(Buffer.isBuffer(buffer)).toBe(true);
		} finally {
			server.destroy();
		}
	}, 15000);

	test("childProcess mode requires an entryModule and is wired by startServer", () => {
		const port = 20000 + Math.floor(Math.random() * 10000);
		const server = RenderableMap.startServer(port, true);
		try {
			expect(server).toBeDefined();
		} finally {
			server.destroy();
		}
	});
});
