import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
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

		describe("retries", () => {

			/** Destroys the socket for the first `failures` requests - transport-level failures, like a transient network error. */
			const flaky = (failures: number, body?: Buffer) => {
				let requests = 0;
				const server = createServer((req, res) => {
					requests++;
					if (requests <= failures) {
						req.destroy();
						return;
					}
					res.writeHead(200);
					res.end(body ?? Buffer.from("payload"));
				});
				server.listen(0);
				const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/x`;
				const close = () => new Promise<void>(resolve => server.close(() => resolve()));
				return { url, requests:() => requests, close };
			};

			test("a transient failure succeeds on a single retry", async () => {
				const flakyServer = flaky(1);
				try {
					const buffer = await getBuffer(flakyServer.url, { retries:{ max:1 } });
					expect(buffer.toString()).toBe("payload");
					expect(flakyServer.requests()).toBe(2);
				}finally {
					await flakyServer.close();
				}
			});

			test("without retries a transport failure rejects immediately", async () => {
				const flakyServer = flaky(1);
				try {
					const ex = await getBuffer(flakyServer.url).catch(ex => ex);
					expect(String(ex)).toMatch(/socket hang up|ECONNRESET/);
					expect(flakyServer.requests()).toBe(1);
				}finally {
					await flakyServer.close();
				}
			});

			test("retries of max 0 is a single attempt", async () => {
				const flakyServer = flaky(1);
				try {
					const ex = await getBuffer(flakyServer.url, { retries:{ max:0 } }).catch(ex => ex);
					expect(String(ex)).toMatch(/socket hang up|ECONNRESET/);
					expect(flakyServer.requests()).toBe(1);
				}finally {
					await flakyServer.close();
				}
			});

			test("exhausted retries rethrow the last transport error", async () => {
				const flakyServer = flaky(5);
				try {
					const ex = await getBuffer(flakyServer.url, { retries:{ max:2 } }).catch(ex => ex);
					expect(String(ex)).toMatch(/socket hang up|ECONNRESET/);
					expect(flakyServer.requests()).toBe(3); // the initial attempt plus two retries
				}finally {
					await flakyServer.close();
				}
			});

			test("an empty response is retried and surfaces No Buffer after exhaustion", async () => {
				const flakyServer = flaky(0, Buffer.alloc(0));
				try {
					const ex = await getBuffer(flakyServer.url, { retries:{ max:1 } }).catch(ex => ex);
					expect((ex as Error).message).toMatch(/^No Buffer after 2 attempts: .*empty buffer$/);
					expect(flakyServer.requests()).toBe(2);
				}finally {
					await flakyServer.close();
				}
			});

			test("post payloads survive retries", async () => {
				const flakyServer = flaky(1);
				try {
					const buffer = await getBuffer(flakyServer.url, { postData:{ a:1 }, retries:{ max:1 } });
					expect(buffer.toString()).toBe("payload");
					expect(flakyServer.requests()).toBe(2); // the payload was re-sent, not consumed
				}finally {
					await flakyServer.close();
				}
			});

			test("max must be a finite integer", async () => {
				const flakyServer = flaky(5);
				try {
					for (const value of [NaN, Infinity, -Infinity, 80.5]) {
						const ex = await getBuffer(flakyServer.url, { retries:{ max:value } }).catch(ex => ex);
						expect(ex).toBeInstanceOf(TypeError);
						expect(String(ex)).toMatch(/options\.retries\.max.*integer greater than or equal to 0/);
					}
					expect(flakyServer.requests()).toBe(0); // validation happens before any request is made
				}finally {
					await flakyServer.close();
				}
			});

			test("negative max throws RangeError before any request", async () => {
				const flakyServer = flaky(5);
				try {
					const ex = await getBuffer(flakyServer.url, { retries:{ max:-1 } }).catch(ex => ex);
					expect(ex).toBeInstanceOf(RangeError);
					expect(String(ex)).toMatch(/options\.retries\.max.*integer greater than or equal to 0/);
					expect(flakyServer.requests()).toBe(0);
				}finally {
					await flakyServer.close();
				}
			});

		});

	});
});
