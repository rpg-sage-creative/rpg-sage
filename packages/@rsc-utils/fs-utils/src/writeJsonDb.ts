import type { EncodeOptions } from "@rsc-utils/json-utils";
import { encodeContent } from "./internal/encodeContent.js";
import { writeFile } from "./writeFile.js";

type Options = EncodeOptions & { makeDir?:boolean; };

/**
 * Designed for writing a .json.db file that is a list of json items on each line, but not an array.
 * The .json.db format is one item per line, so prettify/maxLineLength is not supported — encodeOptions.space must produce single-line output.
 */
export function writeJsonDb<T>(filePathAndName: string, values: T[], options?: Options): Promise<boolean> {
	const content = values.map(value => encodeContent(value, options)).join("\n");
	return writeFile(filePathAndName, content, { makeDir:options?.makeDir });
}