import { encodeJson, type EncodeJsonOptions } from "./encodeJson.js";

/** Options for prettifyJson's options form. */
export type PrettifyJsonOptions = {
	/** Collapses short lines when greater than 0, same as the positional form's maxLineLength. */
	maxLineLength?: number;
	/** The serializer: "encodeJson" wraps special values losslessly; "stringify" uses raw JSON.stringify — but only when encodeOptions.preserve is not given, since preservation rules require encodeJson and fall back to it regardless. */
	encoder?: "encodeJson" | "stringify";
	/** Forwarded to the encoder — encodeJson receives replacer, space, and preserve; JSON.stringify receives replacer and space. */
	encodeOptions?: EncodeJsonOptions;
};

// @todo look into this: https://www.npmjs.com/package/json-beautify

const WhitespaceRegExpG = /\s+/g;

function cleanWhitespaceIfShort(value: string, maxLineLength: number): string {
	return value.length > maxLineLength
		? value
		: value.replace(WhitespaceRegExpG, " ").trim();
}

const CurlyBracesRegExpG = /\{[^{[]*?\}/g;

function inlineCurlyBraces(value: string, maxLineLength: number): string {
	return value.replace(CurlyBracesRegExpG, match => cleanWhitespaceIfShort(match, maxLineLength));
}

const SquareBracketsRegExpG = /\[((,\s*)?)("[^"]*"|[\w",\s-.])*?\]/g;

function inlineSquareBrackets(value: string, maxLineLength: number): string {
	return value.replace(SquareBracketsRegExpG, match => cleanWhitespaceIfShort(match, maxLineLength));
}

/**
 * Pretty-prints the value and collapses short lines when maxLineLength is given.
 * The positional form encodes with encodeJson; the options form forwards encodeOptions (replacer, space, preserve) and picks the encoder.
 * "stringify" uses raw JSON.stringify only when encodeOptions.preserve is not given — preservation rules require encodeJson, so a preserve option falls back to it regardless of the encoder.
 * A falsy space is forced to "\t" in both forms, matching the deprecated stringifyJson path.
 */
export function prettifyJson(value: any, options?: PrettifyJsonOptions): string {
	const maxLineLength = Number.isFinite(options?.maxLineLength) ? Math.max(options!.maxLineLength!, 0) : 0;
	const encodeOptions = options?.encodeOptions ?? {};
	const space = encodeOptions.space || "\t";

	// raw JSON.stringify only when explicitly requested and no preservation rules need encodeJson
	const stringified = options?.encoder === "stringify" && !encodeOptions.preserve
		? JSON.stringify(value, encodeOptions.replacer as never, space)
		: encodeJson(value, { ...encodeOptions, space });

	return maxLineLength > 0 && stringified
		? inlineCurlyBraces(inlineSquareBrackets(stringified, maxLineLength), maxLineLength)
		: stringified;
}
