import { parseHexColor } from "@rsc-utils/color-utils";
import { capitalize, unwrap } from "@rsc-utils/string-utils";
import type { DialogContent } from "./DialogContent.js";
import { DialogPostType } from "./DialogPostType.js";
import { getTypeOrAlias } from "./getTypeOrAlias.js";
import { matchDialogRegexPair, type DialogRegExpMatch } from "./matchDialogRegexPair.js";

/** Parses raw dialog input. */
export function parseDialogContent(content: string): DialogContent | undefined {
	// make sure we have a valid start
	const typeOrAlias = getTypeOrAlias(content);
	if (!typeOrAlias) {
		return undefined;
	}

	const dialogContent: DialogContent = {
		type: typeOrAlias.type,
		alias: typeOrAlias.alias,
		// .length - 2 to leave :: at the beginning of the string
		content: content.slice(typeOrAlias.length - 2)
	};

	let match: DialogRegExpMatch | undefined;
	while (match = matchDialogRegexPair(dialogContent.content)) {
		// if we hit a duplicated section we stop processing sections
		let breakWhile = false;

		switch(match.key) {

			case "postType": {
				// set only if we haven't set postType yet
				if (dialogContent.postType === undefined) {
					dialogContent.postType = DialogPostType[capitalize(match.postType, { strict:true })];
				}else {
					breakWhile = true;
				}
				break;
			}

			case "nameAndDisplayName": {
				// we only set if both name and displayName aren't set yet
				if (!dialogContent.name && !dialogContent.displayName) {
					dialogContent.name = match.dialogName;
					dialogContent.displayName = match.displayName;
				}else {
					breakWhile = true;
				}
				break;
			}

			case "displayName": {
				// set if we don't have a displayName
				if (!dialogContent.displayName) {
					dialogContent.displayName = match.displayName;
					// if we have name combine them
					if (dialogContent.name) {
						dialogContent.name = `${dialogContent.name} (${dialogContent.displayName})`;
					}
				}else {
					breakWhile = true;
				}
				break;
			}

			case "embedColor": {
				// set only if we haven't set embedColor yet
				if (!dialogContent.embedColor) {
					dialogContent.embedColor = parseHexColor(match.color);
				}else {
					breakWhile = true;
				}
				break;
			}

			case "url": {
				// set only if we haven't set embedImageUrl yet
				if (!dialogContent.embedImageUrl) {
					dialogContent.embedImageUrl = unwrap(match.url, "<>");
				}else {
					breakWhile = true;
				}
				break;
			}

			case "embedImageUrl": {
				// set only if we haven't set embedImageUrl yet
				if (!dialogContent.embedImageUrl) {
					dialogContent.embedImageUrl = unwrap(match.embedUrl, "<>");
				}else {
					breakWhile = true;
				}
				break;
			}

			case "dialogImageUrl": {
				// set only if we haven't set dialogImageUrl yet
				if (!dialogContent.dialogImageUrl) {
					dialogContent.dialogImageUrl = unwrap(match.dialogUrl, "<>");
				}else {
					breakWhile = true;
				}
				break;
			}

			case "other": {
				// if section is only attachment and we haven't set it yet, set it
				if (match.other.toLowerCase() === "attachment" && dialogContent.attachment !== true) {
					dialogContent.attachment = true;

				// if we don't have a name, we use the first section that isn't accounted for as the name
				}else if (!dialogContent.name) {
					dialogContent.name = match.other;

				}else {
					breakWhile = true;
				}
				break;
			}
		}

		// we are done with parsing dialog args
		if (breakWhile) {
			break;
		}

		// remove the arg/section we just found
		dialogContent.content = dialogContent.content.slice(match.sliceLength);
	}

	// remove the leading ::
	dialogContent.content = dialogContent.content.slice(2).trim();

	return dialogContent;
}