import type { Optional } from "@rsc-utils/type-utils";

/** internal codeName for bot environments */
export type CodeName = "dev" | "beta" | "stable";

/** normalized environment name for bot environments */
export type EnvironmentName = "development" | "test" | "production";

/** acceptable env arg data types */
export type EnvValidatorArg = string | number | boolean | string[];

/** parser format for validating env args */
export type EnvValidator = (value: Optional<EnvValidatorArg>) => value is EnvValidatorArg;
