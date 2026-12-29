import { dirname } from "node:path";
import type { EncodeOptions } from "@rsc-utils/json-utils";
import { appendFile } from "./appendFile.js";
import { encodeContent } from "./internal/encodeContent.js";
import { fileExists } from "./fileExists.js";
import { makeDir } from "./makeDir.js";
import { writeFile } from "./writeFile.js";

type Options = EncodeOptions & { makeDir?:boolean; };

/** Appends the given content to the given file path/name, optionally building the path if it doesn't exist. The .json.db format is one item per line, so prettify/maxLineLength is not supported. */
export async function appendJsonDb<T>(filePath: string, content: T, options?: Options): Promise<boolean> {
	if (options?.makeDir) {
		const dirPath = dirname(filePath);
		await makeDir(dirPath);
	}
	const exists = await fileExists(filePath);
	if (exists) {
		return appendFile(filePath, "\n" + encodeContent(content, options));
	}
	return writeFile(filePath, encodeContent(content, options));
}