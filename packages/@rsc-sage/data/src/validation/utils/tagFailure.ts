import { Logger } from "@rsc-utils/logger-utils";

type Options = "error" | "warn";

type DynamicLogFn = (msg: string, ...args: unknown[]) => void;

/** Logs the template / args given as an error and returns false. */
export function tagFailure(arg: TemplateStringsArray, ...args: unknown[]): false;

/** Creates a tagFailure handler that will log to either warn/error and then return false. */
export function tagFailure(arg: Options): (arg: TemplateStringsArray, ...args: unknown[]) => false;

export function tagFailure(arg: Options | TemplateStringsArray, ...args: unknown[]) {
	// process template
	if (Array.isArray(arg)) {
		const error = Logger.package("@rsc-sage/data").error as DynamicLogFn;
		error(arg.reduce((out, s, i) => out + s + (i < args.length ? "%j" : ""), ""), ...args);
		return false;
	}

	// return function to process template
	return (strings: TemplateStringsArray, ..._args: unknown[]) => {
		const logger = (arg === "warn"
			? Logger.package("@rsc-sage/data").warn
			: Logger.package("@rsc-sage/data").error) as DynamicLogFn;
		logger(strings.reduce((out, s, i) => out + s + (i < _args.length ? "%j" : ""), ""), ..._args);
		return false;
	};
}