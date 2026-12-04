import { EventEmitter } from "node:events";
import { describe, expect, test } from "vitest";
// TYPING GAP: @internal exports are stripped from the emitted .d.ts; runtime build is complete.
import * as internal from "../../../build/pdf/internal/index.js";

const { parsePdf } = internal as any;

class FakeParser extends EventEmitter {
	public loadPDF: () => Promise<unknown> = () => Promise.resolve();
	public getAllFieldData: () => any[] = () => [];
}

const rejectOf = (promise: Promise<unknown>) => promise.then(() => "RESOLVED", ex => ex);

describe("pdf", () => {
	describe("internal", () => {
		describe("parsePdf", () => {

			test("stalled parsers reject with a timeout Error", async () => {
				const ex = await rejectOf(parsePdf("stall.pdf", { timerMs:20 }, () => new FakeParser()));
				expect(ex).toBeInstanceOf(Error);
				expect(ex.message).toMatch(/timed out after 20ms without parser events: stall\.pdf$/);
			});

			test("dataReady resolves with the json and parser", async () => {
				const json = { Pages:[] };
				const fake = new FakeParser();
				fake.loadPDF = () => {
					setTimeout(() => fake.emit("pdfParser_dataReady", json), 0);
					return Promise.resolve();
				};
				const result = await parsePdf("ready.pdf", undefined, () => fake);
				expect(result.json).toBe(json);
				expect(result.parser).toBe(fake);
			});

			test("loadPDF rejections surface verbatim, not laundered into timeouts", async () => {
				const boom = new Error("load boom");
				const fake = new FakeParser();
				fake.loadPDF = () => Promise.reject(boom);
				const ex = await rejectOf(parsePdf("load.pdf", { timerMs:1000 }, () => fake));
				expect(ex).toBe(boom);
			});

			test("dataError rejects with a wrapped Error carrying the cause", async () => {
				const fake = new FakeParser();
				fake.loadPDF = () => {
					setTimeout(() => fake.emit("pdfParser_dataError", { parserError:"boom" }), 0);
					return Promise.resolve();
				};
				const ex = await rejectOf(parsePdf("error.pdf", { timerMs:1000 }, () => fake));
				expect(ex).toBeInstanceOf(Error);
				expect(ex.message).toMatch(/Parse failed: boom/);
				expect(ex.cause).toEqual({ parserError:"boom" });
			});

			test("progress events extend the inactivity window", async () => {
				const json = { Pages:[] };
				const fake = new FakeParser();
				fake.loadPDF = () => {
					// a single 30ms window would time out at 30; data at 15 extends it past the ready at 45.
					setTimeout(() => fake.emit("data"), 15);
					setTimeout(() => fake.emit("pdfParser_dataReady", json), 45);
					return Promise.resolve();
				};
				const result = await parsePdf("progress.pdf", { timerMs:30 }, () => fake);
				expect(result.json).toBe(json);
			});

			test("churning parsers die at the hard budget", async () => {
				const fake = new FakeParser();
				let interval: NodeJS.Timeout | undefined;
				fake.loadPDF = () => {
					interval = setInterval(() => fake.emit("data"), 5);
					return Promise.resolve();
				};
				try {
					// budget = 15ms * (2 + 1) = 45ms; events every 5ms never let the timer fire.
					const ex = await rejectOf(parsePdf("churn.pdf", { timerMs:15, maxResets:2 }, () => fake));
					expect(ex).toBeInstanceOf(Error);
					expect(ex.message).toMatch(/exceeded 45ms total budget/);
				}finally {
					clearInterval(interval);
				}
			});

			test("settlement is once-only; stray post-settle events are ignored", async () => {
				const json = { Pages:[] };
				const fake = new FakeParser();
				fake.loadPDF = () => {
					setTimeout(() => fake.emit("pdfParser_dataReady", json), 0);
					setTimeout(() => fake.emit("pdfParser_dataError", { parserError:"late" }), 5);
					return Promise.resolve();
				};
				const result = await parsePdf("stray.pdf", { timerMs:1000 }, () => fake);
				expect(result.json).toBe(json);
				await new Promise(resolve => setTimeout(resolve, 10));
			});

		});
	});
});
