import type { Optional } from "@rsc-utils/type-utils";
import { convertRadix } from "./internal/convertRadix.js";
import type { Snowflake } from "./snowflake/types.js";
import type { UUID } from "./uuid/types.js";
import { isUuid } from "./uuid/isUuid.js";
import { isSnowflake } from "./snowflake/isSnowflake.js";

/**
 * Compresses a Snowflake or UUID into a smaller string by changing the radix of the number.
 * UUID is compressed by splitting on "-" and compressing each part before rejoining by "-".
 */
export function compressId(value: Snowflake | UUID, radix?: number): string;
export function compressId(value: Optional<Snowflake | UUID>, radix?: number): string | undefined;
export function compressId(value: Optional<Snowflake | UUID>, radix = 36): string | undefined {
	if (isUuid(value)) {
		// convert each part from base 16 to the base of radix
		return value.split("-").map(s => convertRadix(s, 16, radix)).join("-");
	}
	if (isSnowflake(value)) {
		return convertRadix(value, 10, radix);
	}
	return undefined;
}
