import { encodeJson, type EncodeOptions } from "@rsc-utils/json-utils";

/**
 * @internal
 * Encodes content into a string per the chosen encoder — encodeJson (default, lossless) or raw JSON.stringify.
 * Shared by the write functions so the .json.db line format and contentToFileOutput's non-formatted path encode identically.
 */
export function encodeContent<T>(content: T, encode?: EncodeOptions): string {
	const encodeOptions = encode?.encodeOptions;

	if (encode?.encoder === "stringify" && !encodeOptions?.preserve) {
		return JSON.stringify(content, encodeOptions?.replacer as never, encodeOptions?.space);
	}

	return encodeJson(content, encodeOptions);
}