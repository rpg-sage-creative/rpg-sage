import { anchorRegExp, wrapExactRegExp } from "@rsc-utils/regexp-utils";
import { AnchoredUrlRegExp, UrlRegExp } from "./UrlRegExp.js";
import type { VALID_URL, WRAPPED_URL } from "./types.js";

type WrapRequired = { wrapChars:string; wrapOptional?:false; };

type WrapOptional = { wrapChars:string; wrapOptional:true; };

export type IsUrlOptions = {
	/** expects the two characters used to wrap the url, ex: <> for discord */
	wrapChars?: string;

	/** determines if the .wrapped value is optional or not */
	wrapOptional?: boolean;
};

/** One compiled RegExp per option shape; hot in urlOrUndefined/wrapUrls loops. */
const WrappedRegExpCache = new Map<string, RegExp>();

function getWrappedRegExp(wrapChars: string, wrapOptional: boolean): RegExp {
	const cacheKey = `${wrapChars}|${wrapOptional}`;
	let regex = WrappedRegExpCache.get(cacheKey);
	if (!regex) {
		regex = anchorRegExp(wrapExactRegExp(UrlRegExp, wrapChars, { optional:wrapOptional }));
		WrappedRegExpCache.set(cacheKey, regex);
	}
	return regex;
}

/** Returns true if the value tests successfully against the url regex. The match is exact: surrounding whitespace is never trimmed (unlike parseUrl/resolveUrl); unwrap and trim first. */
export function isUrl(value: unknown): value is VALID_URL;

/** Returns true if the value tests successfully against the wrapped url regex */
export function isUrl(value: unknown, options: WrapRequired): value is WRAPPED_URL;

/** Returns true if the value tests successfully against the url regex and allows for the given wrap chars */
export function isUrl(value: unknown, options: WrapOptional): value is VALID_URL | WRAPPED_URL;

/** Same as above, but when wrapOptional has widened to boolean we can only promise it is one or the other */
export function isUrl(value: unknown, options: IsUrlOptions): value is VALID_URL | WRAPPED_URL;

export function isUrl(value: unknown, options?: IsUrlOptions): boolean {
	if (typeof(value) !== "string") return false;
	const regex = options?.wrapChars
		? getWrappedRegExp(options.wrapChars, options.wrapOptional === true)
		: AnchoredUrlRegExp;
	return regex.test(value);
}
