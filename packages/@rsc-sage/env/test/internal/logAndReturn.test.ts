import { describe, expect, test } from "vitest";

// TYPING GAP: @internal exports are stripped from the emitted .d.ts (export {}),
// but stay exported at runtime — reach them through a namespace import and cast.
import * as logAndReturnModule from "../../build/internal/logAndReturn.js";

const { logAndReturn } = logAndReturnModule as unknown as {
	logAndReturn: <T>(from: "argv" | "env" | "json", key: string, value: string) => T;
};

describe("logAndReturn", () => {

	test(`logAndReturn("argv", "codeName", "dev") returns the value unchanged`, () => {
		expect(logAndReturn("argv", "codeName", "dev")).toBe("dev");
	});

	test(`DESIGN NOTE: keys ending in "Token" are masked IN THE TRACE LOG ONLY — the returned value stays raw`, () => {
		expect(logAndReturn("env", "botToken", "SECRET123")).toBe("SECRET123");
	});

	test(`DESIGN NOTE: keys containing "AccessKey" are likewise masked in the log only — \`snsAccessKeyId\` returns raw`, () => {
		expect(logAndReturn("argv", "snsAccessKeyId", "AKIA")).toBe("AKIA");
	});

	test(`logAndReturn passes through every ValidatorArg shape: number, boolean, and string[]`, () => {
		expect(logAndReturn<number>("env", "botPort", 3000 as never)).toBe(3000);
		expect(logAndReturn<boolean>("env", "ghostMode", true as never)).toBe(true);
		expect(logAndReturn<string[]>("json", "superAdminIds", ["123456789012345678"] as never)).toEqual(["123456789012345678"]);
	});

	test(`QUIRK: the mask branch calls (value as string).split("") — a non-string under a Token-suffixed key would throw, so masking is string-only by construction`, () => {
		expect(() => logAndReturn("env", "botToken", 123 as never)).toThrow();
	});

});
