import type { BufferHandlerJsonError, BufferHandlerResponse } from "@rsc-utils/https-utils";
import { decodeJson } from "@rsc-utils/json-utils";
import type { MapRenderError, MapRenderPayload, MapRenderResponse } from "../types.js";
import { renderMap } from "./renderMap.js";

function dataError(error: string): BufferHandlerResponse<MapRenderError> {
	return {
		statusCode: 500,
		contentType: "application/json",
		body: { error, dataError:true }
	};
}

/**
 * Receives a payload, renders the given map, and returns a json response.
 */
export async function serverHandler(bufferOrPayload: Buffer | MapRenderPayload): Promise<BufferHandlerResponse<MapRenderResponse | BufferHandlerJsonError>> {
	let payload: MapRenderPayload;
	try {
		payload = Buffer.isBuffer(bufferOrPayload) ? decodeJson(bufferOrPayload.toString()) as MapRenderPayload : bufferOrPayload;
	}catch(ex) {
		return dataError(`payload could not be parsed: ${ex instanceof Error ? ex.message : String(ex)}`);
	}

	try {
		const response = await renderMap(payload.mapData, payload.mimeType);
		if (response) {
			return {
				statusCode: 200,
				contentType: "application/json",
				body: response
			};
		}
		return dataError("Error rendering map!");
	}catch(ex) {
		return dataError(ex instanceof Error ? ex.message : String(ex));
	}
}