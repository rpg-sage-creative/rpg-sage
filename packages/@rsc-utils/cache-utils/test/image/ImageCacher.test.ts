import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { toLiteral } from "@rsc-tools/dev";
import { hasInternet } from "@rsc-tools/test";
import { Logger } from "@rsc-utils/logger-utils";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { ImageCacher } from "../../build/index.js";

/** Canonical 1x1 transparent PNG; ExifReader reports png/1/1 at 70 bytes. */
const PNG_1X1 = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");

let scratch: string;
let pngUrl: string;
let online = false;

beforeAll(async () => {
	Logger.init({ dev:true });
	scratch = mkdtempSync(join(tmpdir(), "cache-utils-image-"));
	ImageCacher.globalCachePath = join(scratch, "cache");
	const pngPath = join(scratch, "x.png");
	writeFileSync(pngPath, PNG_1X1);
	pngUrl = "file://" + pngPath;
	online = await hasInternet();
});

afterAll(() => {
	rmSync(scratch, { recursive:true, force:true });
	ImageCacher.globalCachePath = undefined;
});

describe("image", () => {
	describe("ImageCacher", () => {

		const tests = [
			{ url:"https://code.rpgsage.app/test/img/259x591-21413.jpg", size:21413, width:259, height:591, type:"jpeg" },
			{ url:"https://code.rpgsage.app/test/img/32x32-4871.png", size:4871, width:32, height:32, type:"png" },
			{ url:"https://code.rpgsage.app/test/img/2494x2046-75630.webp", size:75630, width:2494, height:2046, type:"webp" },
			{ url:"https://code.rpgsage.app/test/img/411x412-499203.gif", size:499203, width:411, height:412, type:"gif" },
		];

		tests.forEach(({ url, size, width, height, type }) => {
			test(`ImageCacher.readMetadata(${toLiteral(url)})`, async ({ skip }) => {
				if (!online) skip("TODO: re-run when internet is back");
				const meta = await ImageCacher.readMetadata(url);
				expect(meta).toBeDefined();
				if (meta) {
					expect(meta.size).toBe(size);
					expect(meta.width).toBe(width);
					expect(meta.height).toBe(height);
					expect(meta.type).toBe(type);
				}
			}, 10*1000);
		});

		describe("local file", () => {

			test(`ImageCacher.read(${toLiteral(pngUrl)}) round-trips the bytes`, async () => {
				const buffer = await ImageCacher.read(pngUrl);
				expect(buffer).toBeInstanceOf(Buffer);
				expect(buffer!.equals(PNG_1X1)).toBe(true);
			});

			test(`ImageCacher.read(${toLiteral(pngUrl)}) removes the cache file after reading`, async () => {
				await ImageCacher.read(pngUrl);
				const cacheDir = join(scratch, "cache");
				expect(readdirSync(cacheDir).filter(f => f.endsWith(".img"))).toEqual([]);
			});

			test(`ImageCacher.readMetadata(${toLiteral(pngUrl)}) reads dimensions without network`, async () => {
				const meta = await ImageCacher.readMetadata(pngUrl);
				expect(meta).toEqual({ type:"png", width:1, height:1, size:70 });
			});

			test("ImageCacher.read(undefined) resolves to undefined", async () => {
				expect(await ImageCacher.read(undefined)).toBeUndefined();
			});

			test("ImageCacher.readMetadata(undefined) resolves to undefined", async () => {
				expect(await ImageCacher.readMetadata(undefined)).toBeUndefined();
			});

			test("ImageCacher.read rejects when the url cannot be cached", async () => {
				const ex = await ImageCacher.read("file:///no-such-dir/missing.png").catch(ex => ex);
				expect(ex).toBeInstanceOf(Error);
				expect((ex as Error).message).toMatch(/^No Cache to read: \d+$/);
			});

		});

	});
});
