import type { Optional } from "@rsc-utils/type-utils";
import { getFromProcess } from "./getFromProcess.js";
import type { CodeName, EnvValidatorArg } from "./types.js";

let _codeName: CodeName;

/**
 * Uses getFromProcess to get a CodeName from either "codeName" or NODE_ENV.
 * Cached on first access and immutable until application restart.
 * Throws if not found.
 */
export function getCodeName(): CodeName {
	if (!_codeName) {
		const codeNameValidator = (value: Optional<EnvValidatorArg>): value is CodeName => {
			return ["dev", "beta", "stable"].includes(value as string);
		};

		_codeName = getFromProcess(codeNameValidator, "codeName", "NODE_ENV");
	}
	return _codeName;
}
