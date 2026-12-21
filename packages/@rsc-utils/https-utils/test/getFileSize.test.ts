import { toLiteral } from "@rsc-tools/dev";
import { hasInternet } from "@rsc-tools/test";
import { beforeAll, describe, expect, test } from "vitest";
import { getFileSize } from "../build/index.js";

let online = false;

beforeAll(async () => {
	online = await hasInternet();
});

describe("https", () => {
	describe("getFileSize", () => {

		const url = "https://code.rpgsage.app/test/img/259x591-21413.jpg";
		const expectedFileSize = 21413;
		test(`getFileSize(${toLiteral(url)}) === ${toLiteral(expectedFileSize)}`, async ({ skip }) => {
			if (!online) skip("TODO: re-run when internet is back");
			const fileSize = await getFileSize(url);
			expect(fileSize).toBe(expectedFileSize);
		});

	});
});