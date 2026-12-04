type Args = {
	argKey: string;
	mustBe: string;
	value: unknown;
};

/**
 * A reusable RangeError creator.
 * Ex: throw rangeError({ argKey:"count", mustBe:"a safe integer greater than 0", value });
 * The hiddenFn arg selects the outermost frame to hide from the stack; it defaults to rangeError itself.
 */
export function rangeError(args: Args, hiddenFn: Function = rangeError): RangeError {
	const { argKey, mustBe, value } = args;

	const type = typeof(value);

	const received = type === "string"
		? `'${value}'`
		: value;

	const message = `The "${argKey}" argument must be ${mustBe.trim()}. Received ${received}`;

	const error = new RangeError(message);
	Error.captureStackTrace(error, hiddenFn);
	return error;
}