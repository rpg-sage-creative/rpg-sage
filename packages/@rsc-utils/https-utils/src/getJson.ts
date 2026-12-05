import { decodeJson } from "@rsc-utils/json-utils";
import { getText, type GetTextOptions } from "./getText.js";
import { getLogger } from "./internal/getLogger.js";

/** Convenience wrapper for getText(url).then(decodeJson) */
export async function getJson<T = any>(url: string, options?: GetTextOptions): Promise<T> {
	const headers = {
		"Accept": "application/json, */*",
		...options?.headers
	};
	const text = await getText(url, { ...options, headers });
	try {
		return decodeJson(text);
	}catch(ex) {
		// TODO: what is this log trace for ?
		if (text !== "Internal Server Error") {
			getLogger().trace(text?.slice(0, 50) + "...");
		}
		throw ex;
	}
}
