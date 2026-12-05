import { getBuffer, type GetBufferOptions } from "./getBuffer.js";

export type GetTextOptions = GetBufferOptions & {
	/** defaults to "utf8" */
	bufferEncoding?: BufferEncoding;
};

/**
 * You can pass in a fully formed url or leave off the protocol and allow it to prepend "https://".
 * If you pass in a url with "http://" it will downgrade to use http protocol instead of https.
 * Sending options.postData will stringify the value and then do a POST instead of a GET.
*/
export async function getText(url: string, options?: GetTextOptions): Promise<string> {
	const { bufferEncoding = "utf8", postData, ...bufferOptions } = options ?? {};
	return await getBuffer(url, { ...bufferOptions, postData }).then(buffer => buffer.toString(bufferEncoding));
}
