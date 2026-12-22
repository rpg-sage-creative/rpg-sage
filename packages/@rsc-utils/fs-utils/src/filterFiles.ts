import type { Awaitable } from "@rsc-utils/type-utils";
import { createExtFilter } from "./internal/createExtFilter.js";
import { isDir } from "./isDir.js";
import { listFiles } from "./listFiles.js";
import { join } from "node:path";

type DirFilterFn = (dirName: string, dirPath: string) => Awaitable<boolean>;
type FileFilterFn = (fileName: string, filePath: string) => Awaitable<boolean>;

type DirOptions = {
	dirFilter?: DirFilterFn;
	recursive?: boolean;
};

type FileOptions = {
	/** excludes the '.'; thus 'json' not '.json' */
	fileExt: string;
	fileFilter: FileFilterFn;
} | {
	/** excludes the '.'; thus 'json' not '.json' */
	fileExt: string;
	fileFilter?: never;
} | {
	fileExt?: never;
	fileFilter: FileFilterFn;
};

export type FilterFilesOptions = DirOptions & FileOptions;

/** Combines given fileExt and fileFilter or simply returns createExtFilter("json") */
function createFileFilter(options: FilterFilesOptions): FileFilterFn {
	if (options) {
		const { fileExt, fileFilter } = options;
		if (fileExt) {
			const extFilter = createExtFilter(fileExt);
			if (fileFilter) {
				return (fileName: string, filePath: string) => extFilter(fileName) && fileFilter(fileName, filePath);
			}
			return extFilter;

		}else if (fileFilter) {
			return fileFilter;
		}
	}
	throw Error("filterFiles must be given a fileExt or fileFilter");
}

const alwaysTrue: DirFilterFn = () => true;

/**
 * Lists all the file paths that exist in the given path (optionally recursively) with that match the given extension and/or filter.
 * @returns Array of file paths (not just file names).
 */
export async function filterFiles(path: string, options: FilterFilesOptions): Promise<string[]> {
	const output: string[] = [];

	const fileFilter = createFileFilter(options);
	const dirFilter = options.dirFilter ?? alwaysTrue;
	const recursive = options.recursive === true;

	const files = await listFiles(path).catch(() => []);
	for (const fileName of files) {
		const filePath = join(path, fileName);

		// check to see if this is a directory
		if (await isDir(filePath)) {

			// only process it if recursive and the dirFilter allows
			if (recursive && await dirFilter(fileName, filePath)) {
				const children = await filterFiles(filePath, options);
				for (const child of children) {
					output.push(child);
				}
			}

		// run this file through the filter
		}else if (await fileFilter(fileName, filePath)) {
			output.push(filePath);

		}
	}

	return output;
}
