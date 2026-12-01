import { stringToBigInt } from "./stringToBigInt.js";

/** Converts a string number from one radix to another by converting to base 10 as a middle step. */
export function convertRadix(value: string, radixFrom: number, radixTo: number): string {
	const bigint = radixFrom === 10 ? BigInt(value) : stringToBigInt(value, radixFrom);
	return bigint.toString(radixTo);
}