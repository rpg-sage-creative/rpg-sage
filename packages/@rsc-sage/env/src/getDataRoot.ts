import { trace } from "@rsc-utils/logger-utils";
import type { Optional } from "@rsc-utils/type-utils";
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { getFromProcess } from "./getFromProcess.js";
import type { EnvValidatorArg } from "./types.js";

const pathMap = new Map<string, string>();

function _getDataRoot(): string {
	// get cached dataroot
	let dataRoot = pathMap.get("");

	if (!dataRoot) {
trace("_getDataRoot() -> !pathMap.get('')")
		// initialize it if we don't have it

		const dirValidator = (value: Optional<EnvValidatorArg>): value is string => typeof(value) === "string" ? existsSync(value) : false;

		// get from settings
		dataRoot = getFromProcess<string>(dirValidator, "dataRoot");

		// save to map
		pathMap.set("", dataRoot);
	}

	return dataRoot;
}

function _getDataPath(dataPath: string): string {
	// get cached dataDir
	let dataDir = pathMap.get(dataPath);

	if (!dataDir) {
		// initialize it if we don't have it

		// join to dataRoot
		dataDir = join(_getDataRoot(), dataPath);

		// create the dir if it doesn't exist
		if (!existsSync(dataDir)) {
			trace(`Creating dataPath: ${dataDir}`);

			mkdirSync(dataDir, { recursive:true });
		}

		// save to map
		pathMap.set(dataPath, dataDir);
	}

	return dataDir;
}

function _getChildPath(dataPath: string, childPath: string): string {
	const cacheKey = join(dataPath, childPath);

	// get cached childDir
	let childDir = pathMap.get(cacheKey);

	if (!childDir) {
		// initialize it if we don't have it

		// join to dataRoot
		childDir = join(_getDataPath(dataPath), childPath);

		// save to map
		pathMap.set(cacheKey, childDir);
	}

	return childDir;
}

/**
 * Uses getFromProcess to get "dataRoot".
 * If "dataRoot" not found or the path is invalid, an error is thrown.
 * If dataPath is given the returned path will be join(dataRoot, dataPath).
 * If dataPath is given and doesn't exist, then dataPath will be created.
 * If childPath is given, the returned path will be join(dataRoot, dataPath, childPath).
 * Joined paths are cached on first access (changeable by application restart).
 */
export function getDataRoot(dataPath?: string | string[], childPath?: string | string[]): string {
	const _dataPath = Array.isArray(dataPath) ? join(...dataPath) : dataPath;
	if (!_dataPath) {
		return _getDataRoot();
	}

	const _childPath = Array.isArray(childPath) ? join(...childPath) : childPath;
	if (!_childPath) {
		return _getDataPath(_dataPath);
	}

	return _getChildPath(_dataPath, _childPath);
}

/**
 * Allows setting the dataRoot when different than the default (such as testing).
 * Clears previously cached paths.
 * @param {string} dataPath must be an existing path
 * @returns {string} either the given valid dataPath or the previous dataRoot (likely from getFromProcess; possibly throwing if dataRoot cannot be found)
 */
function setDataRoot(dataPath: string): string {
	const dirValidator = (value: Optional<EnvValidatorArg>): value is string => typeof(value) === "string" ? existsSync(value) : false;
	if (dirValidator(dataPath)) {
trace("dirValidator(dataPath) == "+dirValidator(dataPath))
		pathMap.clear();
		pathMap.set("", dataPath);
	}

	return getDataRoot();
}

/** Test-only seam for getDataRoot; mutates module-global cache state. Never call in production code. */
export const testing = { setDataRoot };