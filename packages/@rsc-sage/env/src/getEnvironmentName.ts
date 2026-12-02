import { getCodeName } from "./getCodeName.js";
import { codeNameToEnvironmentName } from "./internal/codeNameToEnvironmentName.js";
import type { EnvironmentName } from "./types.js";

let _environmentName: EnvironmentName;

/**
 * Derives the environment name from the code name.
 * Cached on first access and immutable until application restart.
 */
export function getEnvironmentName(): EnvironmentName {
	if (!_environmentName) {
		_environmentName = codeNameToEnvironmentName(getCodeName());
	}
	return _environmentName;
}
