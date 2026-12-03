import { Logger } from "@rsc-utils/logger-utils";
import { symlink } from "node:fs";
import { dirname } from "node:path";
import { deleteFile } from "./deleteFile.js";
import { makeDir } from "./makeDir.js";

export type SymLinkOptions = { makeDir?:boolean; overwrite?:boolean; };

/** fs.symlink reports failures (including EEXIST) through the callback's error argument, never a sync throw — so the error must be routed to a rejection for overwrite handling to see it. */
function createSymlink(target: string, path: string): Promise<void> {
	return new Promise((res, rej) =>
		symlink(target, path, "file", error => error ? rej(error) : res())
	);
}

/**
 * Wrapper for fs.symlink
 * @param original file/folder you want to point to
 * @param link link that points to the original file/folder
 * @param options {@link SymLinkOptions} \{ makeDir?:boolean; overwrite?:boolean; \}
 */
export function symLink(original: string, link: string, options?: SymLinkOptions): Promise<boolean>;

// fs symlink uses target/path as terminology
export async function symLink(target: string, path: string, options?: SymLinkOptions): Promise<boolean> {
	if (options?.makeDir) {
		const pathParent = dirname(path);
		await makeDir(pathParent);
	}

	try {
		// let's just try to make it and catch the EEXIST error
		await createSymlink(target, path);

	}catch(outer: any) {
		const overwrite = outer?.code === "EEXIST" && options?.overwrite;
		if (!overwrite) {
			Logger.package("@rsc-utils/fs-utils").error(outer);
			return false;
		}

		try {
			// remove existing and try again
			const deleted = await deleteFile(path);
			if (!deleted) {
				return false;
			}
			await createSymlink(target, path);

		}catch(inner) {
			Logger.package("@rsc-utils/fs-utils").error(inner);
			return false;
		}
	}

	return true;
}