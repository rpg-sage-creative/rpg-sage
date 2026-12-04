type Args = {
	argKey: string;
	mustBe: string;
	value: unknown;
};

/**
 * A reusable TypeError creator.
 * Ex: throw typeError({ argKey:"count", mustBe:"a number", value });
 * The hiddenFn arg selects the outermost frame to hide from the stack; it defaults to typeError itself.
 */
export function typeError(args: Args, hiddenFn: Function = typeError): TypeError {
	const { argKey, mustBe, value } = args;

	let received: string;

	if (value === null) {
		received = "null";

	}else if (value === undefined) {
		received = "undefined";

	}else {
		const type = typeof(value);

		received = type === "string"
			? `type string ('${value}')`
			: `type ${type} (${value})`;

	}

	const message = `The "${argKey}" argument must be ${mustBe?.trim()}. Received ${received}`;

	const error = new TypeError(message);
	Error.captureStackTrace(error, hiddenFn);
	return error;
}
