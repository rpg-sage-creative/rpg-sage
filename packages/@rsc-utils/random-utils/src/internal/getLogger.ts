import { Logger } from "@rsc-utils/logger-utils";

let _logger: ReturnType<typeof Logger.package> | undefined;

/** Lazily binds the package logger on first use, so an importing module can call Logger.init() with its own options before any random-utils logging occurs. */
export function getLogger(): ReturnType<typeof Logger.package> {
	return (_logger ??= Logger.package("@rsc-utils/random-utils"));
}
