import { dirname } from "node:path";
import { appendFile } from "./appendFile.js";
import { fileExists } from "./fileExists.js";
import { contentToFileOutput } from "./internal/contentToFileOutput.js";
import { makeDir } from "./makeDir.js";
import { writeFile } from "./writeFile.js";

type Options = { makeDir?:boolean; };

/** Appends the given content to the given file path/name, optionally building the path if it doesn't exist. */
export async function appendJsonDb<T>(filePath: string, content: T, options?: Options): Promise<boolean> {
	if (options?.makeDir) {
		const dirPath = dirname(filePath);
		await makeDir(dirPath);
	}
	const exists = await fileExists(filePath);
	if (exists) {
		return appendFile(filePath, "\n" + contentToFileOutput(content));
	}
	return writeFile(filePath, content);
}