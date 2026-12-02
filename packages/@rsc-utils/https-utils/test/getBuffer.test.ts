import { tagLiterals } from "@rsc-tools/dev-scripts";
import { describe, expect, test } from "vitest";
import { getBuffer } from "../build/index.js";

describe("https", () => {
	describe("getBuffer", () => {

		const urlOne = "https://code.rpgsage.app/test/json/some.json";
		test(tagLiterals`getBuffer(${urlOne})`, async () => {
			const buffer = await getBuffer(urlOne);
			expect(Buffer.isBuffer(buffer)).toBe(true);
			expect(buffer.byteLength).toBeGreaterThan(0);
		});

		const urlImage = "https://code.rpgsage.app/test/img/259x591-21413.jpg";
		test(tagLiterals`getBuffer(${urlImage})`, async () => {
			const buffer = await getBuffer(urlImage);
			expect(Buffer.isBuffer(buffer)).toBe(true);
			expect(buffer.byteLength).toBe(21413);
		});

	});
});
