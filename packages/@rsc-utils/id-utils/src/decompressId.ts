import type { Optional } from "@rsc-utils/type-utils";
import { convertRadix } from "./internal/convertRadix.js";
import { isSnowflake } from "./snowflake/isSnowflake.js";
import { NIL_SNOWFLAKE, type Snowflake } from "./snowflake/types.js";
import { isUuid } from "./uuid/isUuid.js";
import type { UUID } from "./uuid/types.js";

const UUID_LENGTHS_PER_PART = [8, 4, 4, 4, 12];

/**
 * Decompresses a Snowflake or UUID that was compressed using compressId() back to its original value.
 * UUID is decompressed by splitting on "-" and decompressing each part before rejoining by "-".
 * Each decompressed value is validated as either a Snowflake or UUID before being returned, with invalid values returning undefined.
 */
// export function decompressId<Type extends Snowflake | UUID>(value: string, radix?: number): Type;
export function decompressId<Type extends Snowflake | UUID>(value: Optional<string>, radix?: number): Type | undefined;
export function decompressId<Type extends Snowflake | UUID>(value: Optional<string>, radix = 36): Type | undefined {
	if (!value) return undefined;

	// handle an NIL_SNOWFLAKE
	if (value === "0") {
		return NIL_SNOWFLAKE as unknown as Type;
	}

	// handle a Snowflake
	if (!value.includes("-")) {
		// decompress snowflake
		const snowflake = convertRadix(value, radix, 10);

		// typeGuard for a valid Snowflake
		return isSnowflake(snowflake) ? snowflake as Type : undefined;
	}

	// handle a UUID
	const parts = value.split("-");

	// invalid uuid parts count
	if (parts.length !== 5) return undefined;

	const uuid = parts
		// decompress parts
		.map((part, i) => convertRadix(part, radix, 16).padStart(UUID_LENGTHS_PER_PART[i], "0"))
		// join to make UUID
		.join("-");

	// typeGuard for a valid UUID
	return isUuid(uuid) ? uuid as Type : undefined;
}
