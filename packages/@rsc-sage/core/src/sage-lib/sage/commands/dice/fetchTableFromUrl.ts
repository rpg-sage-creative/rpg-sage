import { getText } from "@rsc-utils/https-utils";
import { warnReturnUndefined } from "@rsc-utils/logger-utils";
import { unwrap } from "@rsc-utils/string-utils";
import type { Optional } from "@rsc-utils/type-utils";
import { isUrl } from "@rsc-utils/url-utils";
import { parseTable, type ParsedTable } from "./parseTable.js";

/**
 * Fetches the content and tries to parse a valid Table from it.
 * The value can be wrapped in "[]" or not (it is unwrapped internally).
 * Example Table: https://docs.google.com/spreadsheets/d/e/2PACX-1vQWjSJswz85uqy-LvQBbjDgXcIJamuUnO30x3JZzgg09wc3CCbbXFyTIVFj79cdKhNJVS89Gi66XA9T/pub?gid=0&single=true&output=tsv
 */
export async function fetchTableFromUrl(value?: Optional<string>): Promise<ParsedTable | undefined> {
	if (value) {
		const unwrapped = unwrap(value, "[]");
		if (isUrl(unwrapped)) {
			const tsv = await getText(unwrapped).catch(warnReturnUndefined);
			return parseTable(tsv);
		}
	}
	return undefined;
}