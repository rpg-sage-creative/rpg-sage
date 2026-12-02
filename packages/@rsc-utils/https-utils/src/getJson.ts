import { decodeJson } from "@rsc-utils/json-utils";
import { Logger } from "@rsc-utils/logger-utils";
import { getText, type GetTextOpts } from "./getText.js";

type GetJsonOpts = GetTextOpts;

/** Convenience wrapper for getText(url).then(text => parse(text)) */
export function getJson<T = any>(url: string): Promise<T>;

export function getJson<T = any, U = any>(url: string, postData: U, opts?: GetJsonOpts): Promise<T>;

export function getJson<T = any, U = any>(url: string, postData?: U, opts?: GetJsonOpts): Promise<T> {
	const options = { ...opts };
	options.headers = {
		"Accept": "application/json, */*",
		...options.headers
	};
	return getText(url, postData, options).then(text => {
		try {
			return decodeJson(text);
		}catch(ex) {
			if (text === "Internal Server Error") {
				throw text;
			}
			Logger.package("@rsc-utils/io-utils").trace(text?.slice(0, 50) + "...");
			throw ex;
		}
	});
}