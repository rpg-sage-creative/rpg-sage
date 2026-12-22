import { isDefined, type Awaitable } from "@rsc-utils/type-utils";
import { filterFiles, type FilterFilesOptions } from "./filterFiles.js";
import { readJson } from "./readJson.js";

type ContentFilterFn<T> = (json: T) => Awaitable<boolean>;
type DirFilterFn = (dirName: string, dirPath: string) => Awaitable<boolean>;
type FileFilterFn = (fileName: string, filePath: string) => Awaitable<boolean>;

export type ReadJsonFilesOptions<T> = {
	contentFilter?: ContentFilterFn<T>;
	dirFilter?: DirFilterFn;
	fileExt?: string;
	fileFilter?: FileFilterFn;
	recursive?: boolean;
};

/**
 * This uses filterFiles to narrow down the files before opening them.
 * If a contentFilter is given, then the opened files are filtered using it.
 * @TODO possible optimization: combine all fs-utils functionality so that all nested functions and filtering and reading are done inline in a single pass.
 */
export async function readJsonFiles<T>(path: string, options: ReadJsonFilesOptions<T> = { }): Promise<T[]> {

	// if no file extension/filter was given, this will ensure the files end with .json
	const fileExt = options.fileExt ?? (!options.fileFilter ? "json" : undefined);
	const files = await filterFiles(path, { ...options, fileExt } as FilterFilesOptions);
	if (files.length === 0) return [];

	const out: T[] = [];

	// if no content filter was given, this will still ensure the object is defined
	const contentFilter = options.contentFilter
		? async (json: T) => isDefined(json) ? options.contentFilter!(json) : false
		: isDefined;

	for (const file of files) {
		const json = await readJson<T>(file);
		// contentFilter uses isDefined internally so we can safely cast as T
		if (await contentFilter(json as T)) {
			out.push(json as T);
		}
	}

	return out;
}
