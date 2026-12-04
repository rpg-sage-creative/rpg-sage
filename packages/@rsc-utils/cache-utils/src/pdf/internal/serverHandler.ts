import { decodeJson } from "@rsc-utils/json-utils";
import type { BufferHandlerJsonError, BufferHandlerResponse } from "@rsc-utils/https-utils";
import { Logger } from "@rsc-utils/logger-utils";
import { PdfCacher } from "../PdfCacher.js";
import type { PdfJson, PdfParsePayload } from "../types.js";

/**
 * @private
 * Receives a payload, parses the pdf at the given url via PdfCacher, and returns a json response.
 * Always parses in this process (the instance pipeline), so a server with an endpoint of its own
 * can never forward work to another server.
 */
export async function serverHandler(bufferOrPayload: Buffer | PdfParsePayload): Promise<BufferHandlerResponse<PdfJson | BufferHandlerJsonError>> {
	const payload = Buffer.isBuffer(bufferOrPayload) ? decodeJson<PdfParsePayload>(bufferOrPayload.toString()) : bufferOrPayload;
	const url = payload?.url;
	if (!url) {
		return {
			statusCode: 400,
			contentType: "application/json",
			body: { error:"A pdf url is required." }
		};
	}
	try {
		const json = await new PdfCacher(url).read<PdfJson>();
		if (json) {
			return {
				statusCode: 200,
				contentType: "application/json",
				body: json
			};
		}
	}catch(ex) {
		Logger.package("@rsc-utils/cache-utils").error({ url, ex }, "Error parsing pdf.");
		const message = ex instanceof Error ? ex.message : String(ex);
		return {
			statusCode: 500,
			contentType: "application/json",
			body: { error:`Error parsing pdf: ${message}` }
		};
	}
	return {
		statusCode: 500,
		contentType: "application/json",
		body: { error:`Error parsing pdf: ${url}` }
	};
}
