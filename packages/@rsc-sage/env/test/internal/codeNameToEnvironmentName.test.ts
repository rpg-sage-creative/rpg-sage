import { describe, expect, test } from "vitest";

// TYPING GAP: @internal exports are stripped from the emitted .d.ts (export {}),
// but stay exported at runtime — reach them through a namespace import and cast.
import * as codeNameToEnvironmentNameModule from "../../build/internal/codeNameToEnvironmentName.js";

const { codeNameToEnvironmentName } = codeNameToEnvironmentNameModule as unknown as {
	codeNameToEnvironmentName: (codeName: "dev" | "beta" | "stable" | string) => string;
};

describe("codeNameToEnvironmentName", () => {

	test(`codeNameToEnvironmentName("dev") === "development"`, () => {
		expect(codeNameToEnvironmentName("dev")).toBe("development");
	});

	test(`codeNameToEnvironmentName("beta") === "test"`, () => {
		expect(codeNameToEnvironmentName("beta")).toBe("test");
	});

	test(`codeNameToEnvironmentName("stable") === "production"`, () => {
		expect(codeNameToEnvironmentName("stable")).toBe("production");
	});

	test(`codeNameToEnvironmentName("prod") throws "Invalid CodeName: prod" — unreachable through the typed API, reachable via cast`, () => {
		expect(() => codeNameToEnvironmentName("prod")).toThrow("Invalid CodeName: prod");
	});

	test(`codeNameToEnvironmentName(undefined) throws "Invalid CodeName: undefined"`, () => {
		expect(() => codeNameToEnvironmentName(undefined as never)).toThrow("Invalid CodeName: undefined");
	});

});
