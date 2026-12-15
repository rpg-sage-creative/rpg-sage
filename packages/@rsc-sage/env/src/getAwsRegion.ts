import { isAwsRegion, type AwsRegion } from "@rsc-utils/aws-utils";
import { getFromProcessSafely } from "./getFromProcess.js";

/**
 * Uses getFromProcessSafely to get an AWS Region for the given key.
 * Should be cached by calling function.
 */
export function getAwsRegion(key: string): AwsRegion | undefined {
	return getFromProcessSafely(isAwsRegion, key);
}