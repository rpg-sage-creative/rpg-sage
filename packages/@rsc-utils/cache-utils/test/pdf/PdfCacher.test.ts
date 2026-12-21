import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { tagLiterals } from "@rsc-tools/dev";
import { hasInternet } from "@rsc-tools/test";
import { getJson } from "@rsc-utils/https-utils";
import { Logger, error } from "@rsc-utils/logger-utils";
import { afterAll, afterEach, beforeAll, describe, expect, test } from "vitest";
import { PdfCacher, PdfJsonManager } from "../../build/index.js";

function toTestFileUrl(name: string): string {
	return new URL(`./in/${name}`, import.meta.url).href;
}

let scratch: string;
let online = false;

beforeAll(async () => {
	Logger.init({ dev:true });
	scratch = mkdtempSync(join(tmpdir(), "cache-utils-pdf-"));
	PdfCacher.globalCachePath = join(scratch, "cache");
	online = await hasInternet();
});

afterAll(() => {
	rmSync(scratch, { recursive:true, force:true });
	PdfCacher.globalCachePath = undefined;
});

describe("pdf", () => {
	describe("PdfCacher", () => {

		const tests = [
			{ url:"https://code.rpgsage.app/test/pdf/pathbuilder-2e-mal-level-4.pdf", values:[{ key:"CharacterName",value:"Malken'throp (Mal)"}], network:true },
			{ url:toTestFileUrl("BudMastercraft.pdf"), values:[{ key:"text_1wgcm", value:"Character Name" }] },
		];

		tests.forEach(({ url, values, network }) => {

			const testFields = (fieldManager: any) => {
				values.forEach(({ key, value }) => {
					expect(fieldManager.getValue(key)).toBe(value);
				});
			};

			describe(url, () => {

				test(tagLiterals`await PdfCacher.read(${url}).catch(error)`, async ({ skip }) => {
					if (network && !online) skip("TODO: re-run when internet is back");
					const content = await PdfCacher.read(url).catch(error);
					expect(content).toBeDefined();
					const jsonManager = PdfJsonManager.from(content as any);
					expect(jsonManager).toBeDefined();
					expect(jsonManager.hasAllSnippets("Hit%20Points")).toBe(true);
					testFields(jsonManager.fields);
				}, 15*1000);

				test(tagLiterals`await PdfCacher.readFields(${url}).catch(error)`, async ({ skip }) => {
					if (network && !online) skip("TODO: re-run when internet is back");
					const fieldManager = await PdfCacher.readFields(url).catch(error);
					expect(fieldManager).toBeDefined();
					testFields(fieldManager);
				}, 15*1000);

			});
		});

		describe("local fixtures", () => {

			test("PdfCacher.createManager reads text and checkbox fields from a character sheet", async () => {
				const manager = await PdfCacher.createManager(toTestFileUrl("1264091676897448063.pdf"));
				expect(manager).toBeDefined();
				expect(manager!.getString("Character_Name")).toBe("Todd Campbell");
				expect(manager!.isChecked("Ale_1")).toBe(true);
			}, 15*1000);

			test("PdfCacher.read repairs corrupt fixtures and parses them", async () => {
				// Tjut!.pdf carries truncated widget-appearance streams that kill pdf2json silently (the inflate
				// error escapes an uncaught .then callback, so neither dataReady nor dataError ever fires).
				// Inspection neutralizes them before caching; the document then parses with its data intact.
				const manager = await PdfCacher.createManager(toTestFileUrl("Tjut!.pdf"));
				expect(manager).toBeDefined();
				expect(manager!.json?.Pages?.length).toBe(4);
				expect(manager!.fields.isEmpty).toBe(false);
			}, 15*1000);

			test("PdfCacher.read repairs through xref streams and compressed annotation dicts", async () => {
				// Nitrobytev2.pdf is PDF 1.5+: xref streams, and its /AP dicts hide inside ObjStm object
				// streams. Detection still finds and neutralizes the appearance damage.
				const manager = await PdfCacher.createManager(toTestFileUrl("Nitrobytev2.pdf"));
				expect(manager).toBeDefined();
				expect(manager!.json?.Pages?.length).toBe(2);
			}, 15*1000);

			test("PdfCacher.readFields repairs corrupt fixtures", async () => {
				const fields = await PdfCacher.readFields(toTestFileUrl("Tjut!.pdf"));
				expect(fields?.isEmpty).toBe(false);
			}, 15*1000);

			test("PdfCacher.read blocks encrypted documents it cannot repair", async () => {
				const encryptedPath = join(scratch, "encrypted.pdf");
				writeFileSync(encryptedPath, "%PDF-1.4\ntrailer << /Encrypt 5 0 R >>\n%%EOF");
				const ex = await PdfCacher.read(`file://${encryptedPath}`).catch(ex => ex);
				expect(ex).toBeInstanceOf(Error);
				expect((ex as Error).message).toMatch(/^Parse blocked: encrypted PDF: \d+$/);
			}, 15*1000);

			test("static conveniences resolve to undefined for a missing url", async () => {
				expect(await PdfCacher.read(undefined)).toBeUndefined();
				expect(await PdfCacher.readFields(undefined)).toBeUndefined();
				expect(await PdfCacher.createManager(undefined)).toBeUndefined();
			});

			test("PdfCacher.read rejects when the url cannot be cached", async () => {
				const ex = await new PdfCacher("file:///no-such-dir/missing.pdf").read().catch(ex => ex);
				expect(ex).toBeInstanceOf(Error);
				expect((ex as Error).message).toMatch(/^No Cache to read: \d+$/);
			});

		});

		describe("PdfCacher endpoints", () => {

			const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
			const randomPort = () => 20000 + Math.floor(Math.random() * 10000);

			afterEach(() => {
				PdfCacher.endpointUrl = "";
			});

			test("a string url is stored verbatim", () => {
				PdfCacher.setEndpoint("http://x:1");
				expect(PdfCacher.endpointUrl).toBe("http://x:1");
			});

			test("a port builds a localhost http url", () => {
				PdfCacher.setEndpoint({port:8082});
				expect(PdfCacher.endpointUrl).toBe("http://localhost:8082");
			});

			test("secure and hostname are honored", () => {
				PdfCacher.setEndpoint({hostname:"h", port:8443, secure:true});
				expect(PdfCacher.endpointUrl).toBe("https://h:8443");
			});

			test("an empty url throws TypeError and keeps the previous endpoint", () => {
				PdfCacher.setEndpoint("http://keep");
				expect(() => PdfCacher.setEndpoint("")).toThrow(TypeError);
				expect(PdfCacher.endpointUrl).toBe("http://keep");
			});

			test("port 0 throws RangeError and out-of-range ports throw", () => {
				expect(() => PdfCacher.setEndpoint({port:0})).toThrow(RangeError);
				expect(() => PdfCacher.setEndpoint({port:99999})).toThrow(RangeError);
			});

			test("non-integer ports throw TypeError", () => {
				expect(() => PdfCacher.setEndpoint({port:80.5})).toThrow(TypeError);
			});

			test("an empty hostname throws TypeError", () => {
				expect(() => PdfCacher.setEndpoint({hostname:"", port:8082})).toThrow(/endpointOrUrl\.hostname.*non-empty hostname/);
			});

			test("null endpoints throw TypeError", () => {
				expect(() => PdfCacher.setEndpoint(null as any)).toThrow(/endpointOrUrl.*url string or an endpoint object/);
			});

			test("unreachable endpoints fall back to the main thread", async () => {
				PdfCacher.setEndpoint("http://127.0.0.1:1");
				const manager = await PdfCacher.createManager(toTestFileUrl("Tjut!.pdf"));
				expect(manager).toBeDefined();
				expect(manager!.json?.Pages?.length).toBe(4);
			}, 15*1000);

			test("an in-process server parses over http and destroys cleanly", async () => {
				const port = randomPort();
				const server = PdfCacher.startServer(port);
				try {
					await sleep(50);
					const json = await getJson<any>(`http://localhost:${port}`, { postData:{ url:toTestFileUrl("Tjut!.pdf") } });
					expect(json.Pages?.length).toBe(4);
				}finally {
					server.destroy();
				}
			}, 15*1000);

			test("server-side failures surface the same errors as local parsing", async () => {
				const port = randomPort();
				const server = PdfCacher.startServer(port);
				try {
					await sleep(50);
					PdfCacher.setEndpoint(`http://localhost:${port}`);
					const encryptedPath = join(scratch, "encrypted-endpoint.pdf");
					writeFileSync(encryptedPath, "%PDF-1.4\ntrailer << /Encrypt 5 0 R >>\n%%EOF");
					const ex = await PdfCacher.read(`file://${encryptedPath}`).catch(ex => ex);
					expect((ex as Error).message).toMatch(/Parse blocked: encrypted PDF: \d+$/);
				}finally {
					server.destroy();
				}
			}, 15*1000);

			test("a payload without a url is rejected with an error envelope", async () => {
				const port = randomPort();
				const server = PdfCacher.startServer(port);
				try {
					await sleep(50);
					const body = await getJson<any>(`http://localhost:${port}`, { expectedStatus:[400], postData:{} });
					expect(body.error).toBe("A pdf url is required.");
				}finally {
					server.destroy();
				}
			}, 15*1000);

		});

		describe("fetch retries", () => {

			const tjut = readFileSync(fileURLToPath(new URL("./in/Tjut!.pdf", import.meta.url)));

			/** Serves the fixture, destroying the socket for the first `failures` requests - transport-level failures, like a transient network error. */
			const flaky = (failures: number) => {
				let requests = 0;
				const server = createServer((req, res) => {
					requests++;
					if (requests <= failures) {
						req.destroy();
						return;
					}
					res.writeHead(200, { "Content-Type":"application/pdf" });
					res.end(tjut);
				});
				server.listen(0);
				const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/tjut.pdf`;
				const close = () => new Promise<void>(resolve => server.close(() => resolve()));
				return { url, requests:() => requests, close };
			};

			afterEach(() => {
				PdfCacher.fetchRetries = 1;
			});

			test("a transient fetch failure succeeds on the default single retry", async () => {
				const flakyServer = flaky(1);
				try {
					const manager = await PdfCacher.createManager(flakyServer.url);
					expect(manager).toBeDefined();
					expect(manager!.json?.Pages?.length).toBe(4);
					expect(flakyServer.requests()).toBe(2);
				}finally {
					await flakyServer.close();
				}
			}, 15*1000);

			test("successful fetches are not retried", async () => {
				const flakyServer = flaky(0);
				try {
					expect(await PdfCacher.read(flakyServer.url)).toBeDefined();
					expect(flakyServer.requests()).toBe(1);
				}finally {
					await flakyServer.close();
				}
			}, 15*1000);

			test("exhausted retries surface No Cache to read", async () => {
				const flakyServer = flaky(5);
				try {
					const ex = await PdfCacher.read(flakyServer.url).catch(ex => ex);
					expect((ex as Error).message).toMatch(/^No Cache to read: \d+$/);
					expect(flakyServer.requests()).toBe(2); // the default single retry
				}finally {
					await flakyServer.close();
				}
			}, 15*1000);

			test("fetchRetries of zero disables retrying", async () => {
				PdfCacher.fetchRetries = 0;
				const flakyServer = flaky(1);
				try {
					const ex = await PdfCacher.read(flakyServer.url).catch(ex => ex);
					expect((ex as Error).message).toMatch(/^No Cache to read: \d+$/);
					expect(flakyServer.requests()).toBe(1);
				}finally {
					await flakyServer.close();
				}
			}, 15*1000);

			test("fetchRetries of two recovers from two transient failures", async () => {
				PdfCacher.fetchRetries = 2;
				const flakyServer = flaky(2);
				try {
					const manager = await PdfCacher.createManager(flakyServer.url);
					expect(manager).toBeDefined();
					expect(manager!.json?.Pages?.length).toBe(4);
					expect(flakyServer.requests()).toBe(3);
				}finally {
					await flakyServer.close();
				}
			}, 15*1000);

			test("negative fetchRetries rejects without fetching", async () => {
				PdfCacher.fetchRetries = -3;
				const flakyServer = flaky(5);
				try {
					const ex = await PdfCacher.read(flakyServer.url).catch(ex => ex);
					// validation rejects before any request; the swallowed rejection surfaces as a cache miss
					expect((ex as Error).message).toMatch(/^No Cache to read: \d+$/);
					expect(flakyServer.requests()).toBe(0);
				}finally {
					await flakyServer.close();
				}
			}, 15*1000);

		});

	});
});
