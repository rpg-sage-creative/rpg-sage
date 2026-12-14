import type { AltHexColorString, HexColorString } from "@rsc-utils/color-utils";
import { captureRegExp, wrapExactRegExp, type TypedRegExp } from "@rsc-utils/regexp-utils";
import { UrlRegExp as HttpUrlRegExp } from "@rsc-utils/url-utils";
import { OptionalHorizontalWhitespaceRegExp as HWS, OptionalWhitespaceRegExp as WS } from "@rsc-utils/whitespace-string-utils";
import { regex } from "regex";

/** A url with optional <> wrap chars. */
const WrappedUrlRegExp = wrapExactRegExp(HttpUrlRegExp, "<>", { optional:true });

/** captures :: character name (display name) :: — spaces are allowed inside each entry but not captured at its edges */
const DialogNameAndDisplayNameRegExp = regex`
	^
	::
	${HWS}
	(?<dialogName>
		\g<noOpenParen>
		(?: [^\(](?!::) )*
		\g<noOpenParen>       # first/last char: not whitespace or "("; middle may contain spaces and must not cross "::"
		|
		\g<noOpenParen>       # or a single non-whitespace char
	)
	${HWS}
	\(
	${HWS}
	(?<displayName>
		\g<noCloseParen>
		(?: [^\)] )*
		\g<noCloseParen>      # first/last char: not whitespace or ")"; middle may contain spaces
		|
		\g<noCloseParen>
	)
	${HWS}                    # inner padding is not captured, before or after the group
	\)
	${HWS}
	::

	(?(DEFINE)
		(?<noOpenParen>  [^\s\(] )
		(?<noCloseParen> [^\s\)] )
	)
` as TypedRegExp<{ dialogName:string; displayName:string; }>;

/** captures :: (display name) :: — spaces are allowed inside but not captured at the edges */
const DialogDisplayNameRegExp = regex`
	^
	::
	${HWS}
	\(
	${HWS}
	(?<displayName>
		\g<noCloseParen>
		(?: [^\)] )*
		\g<noCloseParen>      # first/last char: not whitespace or ")"; middle may contain spaces
		|
		\g<noCloseParen>
	)
	${HWS}                    # inner padding is not captured, before or after the group
	\)
	${HWS}
	::

	(?(DEFINE)
		(?<noCloseParen> [^\s\)] )
	)
` as TypedRegExp<{ displayName:string; }>;

const DialogPostTypeRegExp = regex("i")`
	^
	::
	${HWS}
	(?<postType>
		post
		|
		embed
	)
	${HWS}
	::
` as TypedRegExp<{ postType:"embed" | "post" | "EMBED" | "POST"; }>;

const DialogEmbedColorRegExp = regex("i")`
	^
	::
	${HWS}
	(?<color>
		(0x|\#)
		( [0-9a-f]{3,4} ){1,2}
	)
	${HWS}
	::
` as TypedRegExp<{ color:HexColorString | AltHexColorString; }>;

const DialogUrlRegExp = regex("i")`
	^
	::
	${WS}
	dialog
	${HWS}
	=
	${HWS}
	${captureRegExp(WrappedUrlRegExp, "dialogUrl")}
	${WS}
	::
` as TypedRegExp<{ dialogUrl:string; }>;

const EmbedUrlRegExp = regex("i")`
	^
	::
	${WS}
	embed
	${HWS}
	=
	${HWS}
	${captureRegExp(WrappedUrlRegExp, "embedUrl")}
	${WS}
	::
` as TypedRegExp<{ embedUrl:string; }>;

const UrlRegExp = regex("i")`
	^
	::
	${WS}
	${captureRegExp(WrappedUrlRegExp, "url")}
	${WS}
	::
` as TypedRegExp<{ url:string; }>;

const DialogOtherRegExp = regex`
	^
	::
	${HWS}
	(?<other> .*? )
	(?!
		[^\[]*\]    # no []
		|
		[^\{]*\}    # no {}
	)
	${HWS}
	::
` as TypedRegExp<{ other:string; }>;

/** A matched dialog section. sliceLength is the full match length minus 2, leaving the trailing `::` to seed the next iteration. */
export type DialogRegExpMatch =
	| { key:"nameAndDisplayName"; dialogName:string; displayName:string; sliceLength:number; }
	| { key:"displayName"; displayName:string; sliceLength:number; }
	| { key:"postType"; postType:"embed" | "post" | "EMBED" | "POST"; sliceLength:number; }
	| { key:"embedColor"; color:HexColorString | AltHexColorString; sliceLength:number; }
	| { key:"dialogImageUrl"; dialogUrl:string; sliceLength:number; }
	| { key:"embedImageUrl"; embedUrl:string; sliceLength:number; }
	| { key:"url"; url:string; sliceLength:number; }
	| { key:"other"; other:string; sliceLength:number; };

export type DialogRegexKey = DialogRegExpMatch["key"];

/** Matches the value against the given regexp and returns the results with the given key. */
function parseMatch(value: string, key: DialogRegexKey, regexp: TypedRegExp<any>) {
	const match = regexp.exec(value);
	return match
		? { key, ...match.groups, sliceLength:match[0].length - 2 }
		: undefined;
}

/**
 * Attempts to match the value against each of the Dialog Pairs, returning the results of the first to match, or undefined if none.
 * Dialog commands are prefixed with various values followed by `::` as separators.
 * Anything following the last matching `::` is considered content.
 */
export function matchDialogRegexPair(value: string): DialogRegExpMatch | undefined {
	return parseMatch(value, "nameAndDisplayName", DialogNameAndDisplayNameRegExp)
		?? parseMatch(value, "displayName", DialogDisplayNameRegExp)
		?? parseMatch(value, "postType", DialogPostTypeRegExp)
		?? parseMatch(value, "embedColor", DialogEmbedColorRegExp)
		?? parseMatch(value, "dialogImageUrl", DialogUrlRegExp)
		?? parseMatch(value, "embedImageUrl", EmbedUrlRegExp)
		?? parseMatch(value, "url", UrlRegExp)
		?? parseMatch(value, "other", DialogOtherRegExp);
}