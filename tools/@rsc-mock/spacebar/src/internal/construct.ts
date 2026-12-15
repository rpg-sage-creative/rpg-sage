import { SnowflakeUtil } from "discord.js";

/**
 * discord.js marks structure constructors as private/protected in its typings, but they are the
 * only way to build real structures from raw API data. This helper bypasses that visibility so the
 * mock world is made of genuine discord.js instances (instanceof checks, getters, managers all work).
 */
export function construct<T>(structure: unknown, args: unknown[]): T {
	return Reflect.construct(structure as new (...args: unknown[]) => T, args);
}

/** Generates a unique snowflake id as a string (real Discord ids are strings, not BigInts). */
export function generateSnowflake(): string {
	return SnowflakeUtil.generate().toString();
}