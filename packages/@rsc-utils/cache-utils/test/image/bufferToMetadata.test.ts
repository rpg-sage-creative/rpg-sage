import { describe, expect, test } from "vitest";
import { bufferToMetadata } from "../../build/index.js";

/** Canonical 1x1 transparent PNG; ExifReader reports png/1/1 at 70 bytes. */
const PNG_1X1 = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");

describe("image", () => {
	describe("bufferToMetadata", () => {

		test("returns undefined for a missing buffer", () => {
			expect(bufferToMetadata(undefined)).toBeUndefined();
		});

		test("returns undefined for an empty buffer", () => {
			expect(bufferToMetadata(Buffer.alloc(0))).toBeUndefined();
		});

		test("reads type, dimensions, and size from a png", () => {
			expect(bufferToMetadata(PNG_1X1)).toEqual({ type:"png", width:1, height:1, size:70 });
		});

		test("returns undefined for unparseable bytes", () => {
			// DESIGN: ExifReader.load throws "Invalid image format" on garbage; the catch converts it to the documented undefined contract.
			expect(bufferToMetadata(Buffer.from("not an image"))).toBeUndefined();
		});

	});
});
