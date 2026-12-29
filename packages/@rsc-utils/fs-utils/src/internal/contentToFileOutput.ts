import { prettifyJson, type EncodeOptions } from "@rsc-utils/json-utils";
import { encodeContent } from "./encodeContent.js";

type Options = EncodeOptions & {
	prettify?: { maxLineLength?:number; } | boolean;
};

/**
 * @internal
 * Ensures we have content that can be written to file.
 * Buffers and strings are passed on; an Object is encoded per the options — prettify routes through prettifyJson (true or a missing maxLineLength pretty-prints without inlining, a positive maxLineLength also collapses short lines), otherwise encodeContent picks encodeJson (default) or raw stringify.
 */
export function contentToFileOutput<T>(content: T, options?: Options): string | Buffer {
	if (Buffer.isBuffer(content)) {
		return content;
	}

	if (typeof(content) === "string") {
		return content;
	}

	const { encoder, encodeOptions, prettify } = options ?? {};

	// get a valid maxLineLength — prettify without one behaves like prettify:true (pretty-print, no inlining)
	const maxLineLength = !prettify ? undefined : prettify === true ? 0 : (prettify.maxLineLength ?? 0);

	// only prettify if maxLineLength is a number
	if (typeof(maxLineLength) === "number") {
		return prettifyJson(content, { maxLineLength, encoder, encodeOptions });
	}

	// otherwise simply encode
	return encodeContent(content, { encoder, encodeOptions });
}