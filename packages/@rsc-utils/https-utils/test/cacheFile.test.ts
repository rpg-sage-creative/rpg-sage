import { tagLiterals } from "@rsc-tools/dev";
import { hasInternet } from "@rsc-tools/test";
import { ProgressTracker } from "@rsc-utils/progress-utils";
import { existsSync, rmSync, statSync } from "fs";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { cacheFile } from "../build/index.js";


const filePath = "./259x591-21413.jpg";

let online = false;

function deleteCacheFile() {
	try { if (existsSync(filePath)) rmSync(filePath); }catch(ex) { }
}

beforeAll(async () => {
	deleteCacheFile();
	online = await hasInternet();
});

afterAll(() => deleteCacheFile());

describe("https", () => {
	describe("cacheFile", () => {

		const url = "https://code.rpgsage.app/test/img/259x591-21413.jpg";
		const expectedFileSize = 21413;

		const options = { url, filePath, logPercent:true };

		test(tagLiterals`cacheFile(${options})`, async ({ skip }) => {
			if (!online) skip("TODO: re-run when internet is back");
			const cached = await cacheFile(options);
			expect(cached).toBe(true);

			const fileSize = statSync(filePath).size;
			expect(fileSize).toBe(expectedFileSize);
		});

		test(`cacheFile drives an injected progressTracker through start/increment/finish`, async ({ skip }) => {
			if (!online) skip("TODO: re-run when internet is back");
			const tracker = new ProgressTracker("cacheFile");

			// capture the progress-reporting lifecycle that cacheFile drives (the same events createHttpLogger would route to trace)
			const started:string[] = [];
			const status:string[] = [];
			const increment:string[] = [];
			const finished:string[] = [];
			tracker.on("started", ev => started.push(ev.message));
			tracker.on("status", ev => status.push(ev.message));
			tracker.on("increment", ev => increment.push(ev.message));
			tracker.on("finished", ev => finished.push(ev.message));

			const cached = await cacheFile({ url, filePath, progressTracker:tracker });
			expect(cached).toBe(true);

			// start() is called once with the response content-length
			expect(tracker.started).toBe(true);
			expect(tracker.total).toBe(expectedFileSize);
			expect(started.length).toBe(1);

			// every downloaded byte is incremented through the tracker
			expect(increment.length).toBeGreaterThan(0);
			expect(tracker.countComplete).toBe(expectedFileSize);

			// progress is reported from 0% (start) up to 100% (final increment boundary)
			expect(status.some(msg => msg.includes("0%"))).toBe(true);
			expect(status.some(msg => msg.includes("100%"))).toBe(true);

			// finish() runs during cleanup once the file is written
			expect(tracker.finished).toBe(true);
			expect(finished.length).toBe(1);

			const fileSize = statSync(filePath).size;
			expect(fileSize).toBe(expectedFileSize);
		});

	});
});