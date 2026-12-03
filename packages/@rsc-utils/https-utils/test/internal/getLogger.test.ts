import { Logger } from "@rsc-utils/logger-utils";
import { describe, expect, test } from "vitest";
import { getLogger } from "../../build/internal/getLogger.js";

describe("internal", () => {
	describe("getLogger", () => {

		test("memoizes the package logger across calls", () => {
			expect(getLogger()).toBe(getLogger());
		});

		test("returns the same instance as Logger.package for this package", () => {
			expect(getLogger()).toBe(Logger.package("@rsc-utils/https-utils"));
		});

	});
});
