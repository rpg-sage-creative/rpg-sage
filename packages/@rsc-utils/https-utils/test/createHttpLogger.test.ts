import { ProgressTracker } from "@rsc-utils/progress-utils";
import { describe, expect, test } from "vitest";
import * as createHttpLoggerModule from "../build/createHttpLogger.js";

// TYPING GAP: createHttpLogger is @internal, so stripInternal drops it from the emitted .d.ts (export {}) — but the runtime export remains.
const { createHttpLogger } = createHttpLoggerModule as unknown as {
	createHttpLogger: (label:string, total?:number, interval?:number) => ProgressTracker;
};

describe("https", () => {
	describe("createHttpLogger", () => {

		test(`returns a ProgressTracker`, () => {
			expect(createHttpLogger("label")).toBeInstanceOf(ProgressTracker);
		});

		describe("constructor arguments are forwarded to the tracker", () => {

			test(`label only — total defaults to 0 and interval to 10`, () => {
				const tracker = createHttpLogger("Fetching");
				expect(tracker.label).toBe("Fetching");
				expect(tracker.total).toBe(0);
				expect(tracker.interval).toBe(10);
			});

			test(`total is forwarded; interval stays at the default 10`, () => {
				const tracker = createHttpLogger("Fetching", 500);
				expect(tracker.total).toBe(500);
				expect(tracker.interval).toBe(10);
			});

			test(`total and interval are both forwarded`, () => {
				const tracker = createHttpLogger("Fetching", 500, 25);
				expect(tracker.total).toBe(500);
				expect(tracker.interval).toBe(25);
			});

			test(`total of 0 is not stored — the tracker only accepts totals greater than 0`, () => {
				const tracker = createHttpLogger("Fetching", 0);
				expect(tracker.total).toBe(0);
			});

		});

	});
});
