import { decodeJson } from "@rsc-utils/json-utils";
import { getText, type GetTextOpts } from "./getText.js";
import { getLogger } from "./internal/getLogger.js";

type GetJsonOpts = GetTextOpts;

/** Convenience wrapper for getText(url).then(decodeJson) */
export async function getJson<T = any, U = any>(url: string, postData?: U, opts?: GetJsonOpts): Promise<T> {
	const options = { ...opts };
	options.headers = {
		"Accept": "application/json, */*",
		...options.headers
	};
	const text = await getText(url, postData, options);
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