import { AppServer, getJson, type AppServerEndpoint } from "@rsc-utils/https-utils";
import { rangeError, typeError } from "@rsc-utils/error-utils";
import { errorReturnUndefined, Logger } from "@rsc-utils/logger-utils";
import type { Awaitable } from "@rsc-utils/type-utils";
import { renderMap, serverHandler } from "./internal/index.js";
import type { GameMap, GameMapBackgroundImage, GameMapData, GameMapLayer, MapRenderPayload, MapRenderResponse, MimeType } from "./types.js";

/**
 * Catches an error when using an internal server to creating image buffers.
 * Returns false if the map server is down.
 * Returns null for any other error.
 */
function catchBufferFetch(err: any): false | null {
	if (String(err).includes("ECONNREFUSED")) {
		Logger.package("@rsc-sage/map").warn(`MapServer down.`);
		return false;
	}else {
		Logger.package("@rsc-sage/map").error(`MapServer error:`, err);
		return null;
	}
}

async function renderMapData(mapData: GameMapData, mimeType: MimeType = "image/webp"): Promise<MapRenderResponse> {
	const payload: MapRenderPayload = { mapData, mimeType };
	let response: MapRenderResponse | false | null = false;

	const awsEndpoint = RenderableMap.awsEndpointUrl;
	if (awsEndpoint) {
		Logger.package("@rsc-sage/map").trace(`Rendering Map via AWS Lambda.`);
		response = await getJson<MapRenderResponse>(awsEndpoint, payload).catch(catchBufferFetch);
	}

	if (!response) {
		const serverEndpoint = RenderableMap.endpointUrl;
		if (serverEndpoint) {
			Logger.package("@rsc-sage/map").trace(`Rendering Map via AppServer.`);
			response = await getJson<MapRenderResponse>(serverEndpoint, payload).catch(catchBufferFetch);
		}
	}

	if (response === false) {
		Logger.package("@rsc-sage/map").trace(`Rendering Map in main thread.`);
		response = await renderMap(mapData, mimeType);
	}

	// we have a response, let's use it
	if (response !== null) {
		/** @todo do something about these bad images */
		Logger.package("@rsc-sage/map").trace({ invalidImageUrls:response.invalidImageUrls }, `${response.invalidImageUrls.length ?? 0} invalidImageUrls`);
		Logger.package("@rsc-sage/map").trace({ invalidImages:response.invalidImages }, `${response.invalidImages.length ?? 0} invalidImages`);
		return response;
	}

	return {
		base64: undefined,
		invalidImages: [],
		invalidImageUrls: [],
		mapData: mapData,
		mimeType: mimeType
	};
}

/**
 * A template for creating maps that can be rendered through this library.
 */
export abstract class RenderableMap implements GameMap {
	abstract getBackground(): Awaitable<GameMapBackgroundImage>;
	abstract getGrid(): Awaitable<[number, number, string | undefined]>;
	abstract getLayers(): Awaitable<GameMapLayer[]>;
	public async render(mimeType?: MimeType): Promise<Buffer | null> {
		const mapData = await Promise.resolve().then(() => this.toJSON()).catch(errorReturnUndefined);
		const response = mapData ? await renderMapData(mapData, mimeType) : null;
		return response?.base64 ? Buffer.from(response.base64, "base64") : null;
	}
	public async renderWithResponse(mimeType?: MimeType): Promise<{ buffer?:Buffer; mapData?:GameMapData; mimeType?:MimeType; response?:MapRenderResponse; }> {
		const mapData = await Promise.resolve().then(() => this.toJSON()).catch(errorReturnUndefined);
		const response = mapData ? await renderMapData(mapData, mimeType) : undefined;
		const buffer = response?.base64 ? Buffer.from(response.base64, "base64") : undefined;
		return { buffer, mapData, mimeType, response };
	}
	abstract toJSON(): Awaitable<GameMapData>;

	protected static _testRender(mapData: GameMapData): Promise<MapRenderResponse> {
		return renderMapData(mapData);
	}

	public static awsEndpointUrl: string = "";
	public static setAwsEndpointUrl(awsEndpointUrl: string): void {
		RenderableMap.awsEndpointUrl = awsEndpointUrl;
		Logger.package("@rsc-sage/map").trace(`RenderableMap.setEndpoint("${awsEndpointUrl}") = ${RenderableMap.awsEndpointUrl}`);
	}

	public static endpointUrl: string = "";
	/**
	 * Sets the endpoint used to render maps via an AppServer.
	 * Accepts a url string or an endpoint object with an integer port from 1 to 65535.
	 * Invalid args throw rather than silently keeping the previous endpoint,
	 * which would quietly fall back to rendering maps in the main thread.
	 */
	public static setEndpoint(endpointUrl: string): void;
	public static setEndpoint(endpoint: Partial<AppServerEndpoint>): void;
	public static setEndpoint(endpointOrUrl: string | Partial<AppServerEndpoint>): void {
		if (typeof(endpointOrUrl) === "string") {
			const endpointUrl = endpointOrUrl.trim();
			if (!endpointUrl) {
				throw typeError({argKey:"endpointOrUrl", mustBe:"a non-empty url", value:endpointOrUrl});
			}
			RenderableMap.endpointUrl = endpointUrl;
		}else if (endpointOrUrl !== null && typeof(endpointOrUrl) === "object") {
			const { hostname, port, secure } = endpointOrUrl;
			if (port === undefined || !Number.isInteger(port)) {
				throw typeError({argKey:"endpointOrUrl.port", mustBe:"an integer port from 1 to 65535", value:port});
			}
			if (port < 1 || port > 65535) {
				throw rangeError({argKey:"endpointOrUrl.port", mustBe:"an integer port from 1 to 65535", value:port});
			}
			if (hostname !== undefined && (typeof(hostname) !== "string" || !hostname.trim())) {
				throw typeError({argKey:"endpointOrUrl.hostname", mustBe:"a non-empty hostname", value:hostname});
			}
			const protocol = secure ? "https" : "http";
			RenderableMap.endpointUrl = `${protocol}://${hostname ?? "localhost"}:${port}`;
		}else {
			throw typeError({argKey:"endpointOrUrl", mustBe:"a url string or an endpoint object with a port from 1 to 65535", value:endpointOrUrl});
		}
		Logger.package("@rsc-sage/map").trace("RenderableMap.setEndpoint('%s') = %s", endpointOrUrl, RenderableMap.endpointUrl);
	}

	public static setEndpoints(data: { aws:string; port:number; }): void {
		RenderableMap.setAwsEndpointUrl(data.aws);
		RenderableMap.setEndpoint(data);
	}

	public static startServer(port: number, childProcess = false, maxRestarts?: number): AppServer<MapRenderResponse> {
		const options = { childProcess, entryModule:new URL("./internal/startChildServer.js", import.meta.url), maxRestarts };
		return AppServer.start("Map", port, { bufferHandler:serverHandler }, options);
	}
}
