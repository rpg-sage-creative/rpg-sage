import { decodeJson } from "@rsc-utils/json-utils";
import { readText } from "./readText.js";

/**
 * Convenience for: readText(path).then(decodeJson);
 * An error while parsing will be rejected.
 * Rejections from readText and readFile are bubbled.
 */
export function readJson<T>(path: string): Promise<T | null> {
	return new Promise((resolve, reject) => {
		readText(path).then(json => {
			let object: T | null | undefined;
			try {
				object = decodeJson(json);
			}catch(ex) {
				reject(ex);
			}
			if (object !== undefined) {
				resolve(object as T);
			}else {
				// In case we didn't reject an exception somehow, we don't want the Promise to hang ...
				reject("Unable to parse!");
			}
		}, reject);
	});
}

/** @deprecated use {@link readJson} */
export const readJsonFile = readJson;