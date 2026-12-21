import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { AddressInfo, Socket } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { tagLiterals } from "@rsc-tools/dev";
import { hasInternet } from "@rsc-tools/test";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { classifyError, getBuffer, HttpError } from "../build/index.js";

describe("https", () => {
	describe("getBuffer", () => {

		let online = false;

		const urlOne = "https://code.rpgsage.app/test/json/some.json";
		test(tagLiterals`getBuffer(${urlOne})`, async ({ skip }) => {
			if (!online) skip("TODO: re-run when internet is back");
			const buffer = await getBuffer(urlOne);
			expect(Buffer.isBuffer(buffer)).toBe(true);
			expect(buffer.byteLength).toBeGreaterThan(0);
		});

		const urlImage = "https://code.rpgsage.app/test/img/259x591-21413.jpg";
		test(tagLiterals`getBuffer(${urlImage})`, async ({ skip }) => {
			if (!online) skip("TODO: re-run when internet is back");
			const buffer = await getBuffer(urlImage);
			expect(Buffer.isBuffer(buffer)).toBe(true);
			expect(buffer.byteLength).toBe(21413);
		});

		type Handler = (req: IncomingMessage, res: ServerResponse, attempt: number) => void;

		/** A local http server with socket cleanup so hung responses can't wedge close(). */
		const serve = (handler: Handler) => {
			let requests = 0;
			const sockets = new Set<Socket>();
			const server = createServer((req, res) => {
				handler(req, res, ++requests);
			});
			server.on("connection", socket => {
				sockets.add(socket);
				socket.once("close", () => sockets.delete(socket));
			});
			server.listen(0);
			const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/x`;
			const close = () => new Promise<void>(resolve => {
				sockets.forEach(socket => socket.destroy());
				server.close(() => resolve());
			});
			return { url, requests:() => requests, close };
		};

		/** Destroys the socket for the first `failures` requests - transport-level failures, like a transient network error. */
		const flaky = (failures: number, body?: Buffer) => serve((req, res, attempt) => {
			if (attempt <= failures) {
				req.destroy();
				return;
			}
			res.writeHead(200);
			res.end(body ?? Buffer.from("payload"));
		});

		let scratch: string;

		beforeAll(async () => {
			scratch = mkdtempSync(join(tmpdir(), "https-utils-getBuffer-"));
			online = await hasInternet();
		});

		afterAll(() => {
			rmSync(scratch, { recursive:true, force:true });
		});

		describe("url resolution", () => {

			test("a scheme-less host is fetched over https", async () => {
				const server = serve((_req, res) => {
					res.writeHead(200);
					res.end("ok");
				});
				try {
					const bareHost = server.url.slice(7); // strip "http://" - resolveUrl prepends https://
					const ex = await getBuffer(bareHost).catch(ex => ex);
					expect(ex).toBeInstanceOf(HttpError);
					expect((ex as HttpError).phase).toBe("connect"); // attempted over https and died at the tls handshake, not a validation failure
					expect(classifyError(ex).kind).not.toBe("protocol");
				}finally {
					await server.close();
				}
			});

			test("uppercase schemes and surrounding whitespace resolve", async () => {
				const server = serve((_req, res) => {
					res.writeHead(200);
					res.end("ok");
				});
				try {
					const buffer = await getBuffer(` ${server.url.toUpperCase()}`);
					expect(buffer.toString()).toBe("ok");
				}finally {
					await server.close();
				}
			});

			test("an unparseable url rejects as a protocol error without a request", async () => {
				const ex = await getBuffer("not a url").catch(ex => ex);
				expect(ex).toBeInstanceOf(HttpError);
				expect((ex as HttpError).kind).toBe("protocol");
				expect(String(ex)).toContain("not a url");
			});

			test("other protocols reject as protocol errors", async () => {
				const ex = await getBuffer("ftp://example.com/file.txt").catch(ex => ex);
				expect(ex).toBeInstanceOf(HttpError);
				expect((ex as HttpError).kind).toBe("protocol");
				expect(String(ex)).toContain("ftp");
			});

			test("empty-authority urls reject as protocol errors", async () => {
				const ex = await getBuffer("http://").catch(ex => ex);
				expect(ex).toBeInstanceOf(HttpError);
				expect((ex as HttpError).kind).toBe("protocol");
			});

			test("garbage urls are never retried", async () => {
				const ex = await getBuffer("not a url", { retries:{ max:3 } }).catch(ex => ex);
				expect(ex).toBeInstanceOf(HttpError);
				expect((ex as HttpError).kind).toBe("protocol"); // permanent: the first error is re-thrown without backoff
			});

			test("file:// urls read from disk", async () => {
				const path = join(scratch, "payload.txt");
				writeFileSync(path, Buffer.from("file payload"));
				const buffer = await getBuffer(`file://${path}`);
				expect(buffer.toString()).toBe("file payload");
			});

			test("file:// urls percent-decode the path", async () => {
				const path = join(scratch, "spaced name.txt");
				writeFileSync(path, Buffer.from("decoded"));
				const buffer = await getBuffer(`file://${encodeURI(path)}`);
				expect(buffer.toString()).toBe("decoded");
			});

			test("missing files reject with Invalid Path", async () => {
				const ex = await getBuffer(`file://${join(scratch, "missing.txt")}`).catch(ex => ex);
				expect(ex).toBeInstanceOf(Error);
				expect((ex as Error).message).toContain("Invalid Path");
			});

			test("file:// urls with a foreign host reject as protocol errors", async () => {
				const ex = await getBuffer("file://otherhost/tmp/x").catch(ex => ex);
				expect(ex).toBeInstanceOf(HttpError);
				expect((ex as HttpError).kind).toBe("protocol"); // ERR_INVALID_FILE_URL_HOST from fileURLToPath
			});

		});

		describe("status gate", () => {
			test("a non-2xx response rejects with the status code and a body snippet", async () => {
				const server = serve((_req, res) => {
					res.writeHead(404, { "Content-Type":"text/plain" });
					res.end("not found");
				});
				try {
					const ex = await getBuffer(server.url).catch(ex => ex);
					expect(ex).toBeInstanceOf(HttpError);
					expect((ex as HttpError).statusCode).toBe(404);
					expect((ex as HttpError).bodySnippet).toBe("not found");
					expect(classifyError(ex).kind).toBe("status");
					expect(String(ex)).toMatch(/HTTP 404/);
				}finally {
					await server.close();
				}
			});

			test("expectedStatus admits error pages on purpose", async () => {
				const server = serve((_req, res) => {
					res.writeHead(404);
					res.end("not found");
				});
				try {
					const buffer = await getBuffer(server.url, { expectedStatus:[404] });
					expect(buffer.toString()).toBe("not found");
				}finally {
					await server.close();
				}
			});

			test("a 204 resolves as an empty buffer", async () => {
				const server = serve((_req, res) => {
					res.writeHead(204);
					res.end();
				});
				try {
					const buffer = await getBuffer(server.url);
					expect(buffer.byteLength).toBe(0);
				}finally {
					await server.close();
				}
			});

			test("Retry-After surfaces as retryAfterMs on the status error", async () => {
				const server = serve((_req, res) => {
					res.writeHead(429, { "Retry-After":"5" });
					res.end("slow down");
				});
				try {
					const ex = await getBuffer(server.url).catch(ex => ex);
					expect((ex as HttpError).statusCode).toBe(429);
					expect((ex as HttpError).retryAfterMs).toBe(5000);
				}finally {
					await server.close();
				}
			});

			test("a mid-body disconnect rejects as a disconnect", async () => {
				const server = serve((_req, res) => {
					res.writeHead(200);
					res.write("abc");
					setTimeout(() => res.socket?.destroy(), 5); // dies mid-body without a proper end
				});
				try {
					const ex = await getBuffer(server.url).catch(ex => ex);
					expect(ex).toBeInstanceOf(HttpError);
					expect(classifyError(ex).kind).toBe("disconnect");
				}finally {
					await server.close();
				}
			});

		});

		describe("retries", () => {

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

			test("exhausted retries rethrow the first transport error", async () => {
				const flakyServer = flaky(5);
				try {
					const ex = await getBuffer(flakyServer.url, { retries:{ max:2 } }).catch(ex => ex);
					expect(String(ex)).toMatch(/socket hang up|ECONNRESET/);
					expect(flakyServer.requests()).toBe(3); // the initial attempt plus two retries
				}finally {
					await flakyServer.close();
				}
			});

			test("an empty response is retried and surfaces an empty-buffer error after exhaustion", async () => {
				const flakyServer = flaky(0, Buffer.alloc(0));
				try {
					const ex = await getBuffer(flakyServer.url, { retries:{ max:1 } }).catch(ex => ex);
					expect(ex).toBeInstanceOf(HttpError);
					expect((ex as Error).message).toMatch(/empty buffer/);
					expect(classifyError(ex).kind).toBe("empty");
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

			test("post failures after the server saw the request are not retried", async () => {
				const flakyServer = serve((_req, res) => {
					res.writeHead(200);
					res.write("partial");
					setTimeout(() => res.socket?.destroy(), 5); // dies mid-body, after the request landed
				});
				try {
					const ex = await getBuffer(flakyServer.url, { postData:{ a:1 }, retries:{ max:2 } }).catch(ex => ex);
					expect(classifyError(ex).kind).toBe("disconnect");
					expect(flakyServer.requests()).toBe(1); // never re-sent: the server may have processed it
				}finally {
					await flakyServer.close();
				}
			});

			test("status rejections are never retried unless listed", async () => {
				const flakyServer = serve((_req, res) => {
					res.writeHead(503);
					res.end("unavailable");
				});
				try {
					const ex = await getBuffer(flakyServer.url, { retries:{ max:2 } }).catch(ex => ex);
					expect((ex as HttpError).statusCode).toBe(503);
					expect(flakyServer.requests()).toBe(1);
				}finally {
					await flakyServer.close();
				}
			});

			test("listed status codes are retried and honor Retry-After", async () => {
				const flakyServer = serve((_req, res, attempt) => {
					if (attempt === 1) {
						res.writeHead(503, { "Retry-After":"0" });
						res.end("unavailable");
						return;
					}
					res.writeHead(200);
					res.end("payload");
				});
				try {
					const buffer = await getBuffer(flakyServer.url, { retries:{ max:1, statusCodes:[503] } });
					expect(buffer.toString()).toBe("payload");
					expect(flakyServer.requests()).toBe(2);
				}finally {
					await flakyServer.close();
				}
			});

			test("disconnect false disables transport retries", async () => {
				const flakyServer = flaky(5);
				try {
					const ex = await getBuffer(flakyServer.url, { retries:{ max:2, disconnect:false } }).catch(ex => ex);
					expect(String(ex)).toMatch(/socket hang up|ECONNRESET/);
					expect(flakyServer.requests()).toBe(1); // the flag short-circuits before any retry
				}finally {
					await flakyServer.close();
				}
			});

			test("base and deadline must be non-negative integers", async () => {
				const flakyServer = flaky(5);
				try {
					for (const [retries, kind] of [[{ max:1, base:-1 }, RangeError], [{ max:1, deadline:-5 }, RangeError], [{ max:1, base:80.5 }, TypeError]] as const) {
						const ex = await getBuffer(flakyServer.url, { retries }).catch(ex => ex);
						expect(ex).toBeInstanceOf(kind);
						const argKey = "base" in retries ? "base" : "deadline";
						expect(String(ex)).toMatch(new RegExp(`options\\.retries\\.${argKey}.*integer greater than or equal to 0`));
					}
					expect(flakyServer.requests()).toBe(0); // validation happens before any request is made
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

		describe("cancellation and deadlines", () => {

			test("an aborted fetch rejects with AbortError and is never retried", async () => {
				const hungServer = serve(() => void(0)); // never responds
				const controller = new AbortController();
				try {
					setTimeout(() => controller.abort(), 10);
					const ex = await getBuffer(hungServer.url, { retries:{ max:2 }, signal:controller.signal }).catch(ex => ex);
					expect((ex as Error).name).toBe("AbortError");
					expect(classifyError(ex).kind).toBe("abort");
					expect(hungServer.requests()).toBe(1);
				}finally {
					await hungServer.close();
				}
			});

			test("an already-aborted signal rejects before any request", async () => {
				const hungServer = serve(() => void(0));
				const controller = new AbortController();
				controller.abort();
				try {
					const ex = await getBuffer(hungServer.url, { signal:controller.signal }).catch(ex => ex);
					expect((ex as Error).name).toBe("AbortError");
					expect(hungServer.requests()).toBe(0);
				}finally {
					await hungServer.close();
				}
			});

			test("a deadline rejects a hung attempt", async () => {
				const hungServer = serve(() => void(0)); // never responds; inactivity timeouts would never fire
				try {
					const ex = await getBuffer(hungServer.url, { deadline:50 }).catch(ex => ex);
					expect(String(ex)).toMatch(/request deadline exceeded/);
					expect(classifyError(ex).kind).toBe("timeout");
				}finally {
					await hungServer.close();
				}
			});

		});

	});
});
