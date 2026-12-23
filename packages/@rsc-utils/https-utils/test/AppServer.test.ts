import { once } from "node:events";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { setTimeout as sleep } from "node:timers/promises";
import type { ChildProcess } from "node:child_process";
import { afterEach, describe, expect, test } from "vitest";
import { AppServer } from "../build/index.js";

// servers bound during a test, force-closed in afterEach (AppServer.destroy() does NOT close the listening socket)
const openServers: Server[] = [];

function track(server?: Server): void {
	if (server) {
		openServers.push(server);
	}
}

// create() + bind to an ephemeral port; returns the bound port (no listen()/captureProcessExit side effects)
async function serve(app: AppServer<any>): Promise<number> {
	app.create();
	const server = app.server!;
	track(server);
	if (!server.listening) {
		await once(server.listen(0), "listening");
	}
	return (server.address() as AddressInfo).port;
}

// for listen()/start(), which already called server.listen(0); waits for the bound port
async function ready(app: AppServer<any>): Promise<number> {
	const server = app.server!;
	track(server);
	if (!server.listening) {
		await once(server, "listening");
	}
	return (server.address() as AddressInfo).port;
}

function post(port: number, body?: string): Promise<Response> {
	return fetch(`http://127.0.0.1:${port}/`, { method:"POST", body });
}

// a minimal child entry module: stays alive until SIGINT, like a service entry without binding a port
const childEntry = new URL("./fixtures/childEntry.js", import.meta.url);

// restarts happen synchronously inside the exit handler, so this just waits for the handle to be replaced
async function respawned(app: AppServer<any>, previous: ChildProcess): Promise<ChildProcess> {
	for (let i = 0; i < 100; i++) {
		const child = app.child;
		if (child && child !== previous) {
			return child;
		}
		await sleep(10);
	}
	throw new Error(`AppServer<${app.name}> did not restart its child`);
}

const jsonHandler = async (buf: Buffer): Promise<any> => ({ statusCode:200, contentType:"application/json", body:{ echo:buf.toString() } });

afterEach(async () => {
	while (openServers.length) {
		const server = openServers.pop()!;
		if (server.listening) {
			server.close(); // stop accepting new connections and schedule the "close" event
			server.closeAllConnections(); // force-kill any keep-alive sockets so "close" fires promptly
			await once(server, "close");
		}
	}
});

describe("https", () => {
	describe("AppServer", () => {

		describe("request handling", () => {

			test(`POST returns the bufferHandler's status, content-type and JSON body`, async () => {
				const app = new AppServer<any>("T", { bufferHandler:jsonHandler });
				const port = await serve(app);

				const res = await post(port, "hi");
				expect(res.status).toBe(200);
				expect(res.headers.get("content-type")).toContain("application/json");
				await expect(res.json()).resolves.toEqual({ echo:"hi" });
			});

			test(`POST forwards the concatenated request body to the handler as a Buffer`, async () => {
				const app = new AppServer<any>("T", { bufferHandler:jsonHandler });
				const port = await serve(app);

				const res = await post(port, "payload");
				await expect(res.json()).resolves.toEqual({ echo:"payload" });
			});

			test(`a throwing bufferHandler is caught and returned as a 500 Unknown Error`, async () => {
				const app = new AppServer<any>("T", { bufferHandler:async (): Promise<any> => { throw new Error("boom"); } });
				const port = await serve(app);

				const res = await post(port, "x");
				expect(res.status).toBe(500);
				await expect(res.json()).resolves.toEqual({ error:"Unknown Error" });
			});

			test(`a non-POST request is rejected with 405 Method not allowed`, async () => {
				const app = new AppServer<any>("T", { bufferHandler:jsonHandler });
				const port = await serve(app);

				const res = await fetch(`http://127.0.0.1:${port}/`);
				expect(res.status).toBe(405);
				await expect(res.json()).resolves.toEqual({ error:"Method not allowed!" });
			});

			test(`GET /status returns 200 with name, uptime and rss`, async () => {
				const app = new AppServer<any>("T", { bufferHandler:jsonHandler });
				const port = await serve(app);

				const res = await fetch(`http://127.0.0.1:${port}/status`);
				expect(res.status).toBe(200);
				expect(res.headers.get("content-type")).toContain("application/json");
				const body = await res.json();
				expect(body.name).toBe("T");
				expect(typeof body.uptime).toBe("number");
				expect(body.rss).toBeGreaterThan(0);
			});

			test(`GET /status ignores query strings`, async () => {
				const app = new AppServer<any>("T", { bufferHandler:jsonHandler });
				const port = await serve(app);

				const res = await fetch(`http://127.0.0.1:${port}/status?check=1`);
				expect(res.status).toBe(200);
			});

			test(`HEAD /status returns 200 without a body`, async () => {
				const app = new AppServer<any>("T", { bufferHandler:jsonHandler });
				const port = await serve(app);

				const res = await fetch(`http://127.0.0.1:${port}/status`, { method:"HEAD" });
				expect(res.status).toBe(200);
				expect(await res.text()).toBe("");
			});

			test(`POST with no bufferHandler ends the response empty with a 200`, async () => {
				const app = new AppServer<any>("T", {} as any);
				const port = await serve(app);

				const res = await post(port, "x");
				expect(res.status).toBe(200);
				expect(await res.text()).toBe("");
			});

		});

		describe("output coercion (ensureOutput)", () => {

			test(`a Buffer body is streamed through unchanged`, async () => {
				const payload = Buffer.from([1, 2, 3]);
				const app = new AppServer<any>("T", { bufferHandler:async (): Promise<any> => ({ statusCode:200, contentType:"application/octet-stream", body:payload }) });
				const port = await serve(app);

				const res = await post(port, "");
				expect(res.headers.get("content-type")).toContain("application/octet-stream");
				expect([...new Uint8Array(await res.arrayBuffer())]).toEqual([1, 2, 3]);
			});

			test(`an object body is JSON-stringified`, async () => {
				const app = new AppServer<any>("T", { bufferHandler:async (): Promise<any> => ({ statusCode:201, contentType:"application/json", body:{ ok:true } }) });
				const port = await serve(app);

				const res = await post(port, "");
				expect(res.status).toBe(201);
				await expect(res.json()).resolves.toEqual({ ok:true });
			});

			test(`a null body becomes the "null or undefined output" error json`, async () => {
				const app = new AppServer<any>("T", { bufferHandler:async (): Promise<any> => ({ statusCode:200, contentType:"application/json", body:null }) });
				const port = await serve(app);

				const res = await post(port, "");
				await expect(res.json()).resolves.toEqual({ error:"null or undefined output" });
			});

		});

		describe("lifecycle handlers", () => {

			test(`createdHandler runs once and create() is idempotent`, () => {
				let created = 0;
				const app = new AppServer<any>("T", { bufferHandler:jsonHandler, createdHandler:() => { created++; } });
				app.create();
				const first = app.server;
				app.create();

				expect(created).toBe(1);
				expect(app.server).toBe(first);
			});

			test(`startHandler runs once when listen() first binds`, async () => {
				let started = 0;
				const app = new AppServer<any>("T", { bufferHandler:jsonHandler, startHandler:() => { started++; } });
				await ready(app.listen(0));

				expect(started).toBe(1);
			});

			test(`destroyHandler runs and destroy() closes the listening socket and clears refs`, async () => {
				let destroyed = 0;
				const app = new AppServer<any>("T", { bufferHandler:jsonHandler, destroyHandler:() => { destroyed++; } });
				await ready(app.listen(0));
				const server = app.server!;
				expect(server.listening).toBe(true);

				app.destroy();

				expect(destroyed).toBe(1);
				expect(server.listening).toBe(false); // destroy() now calls server.close() (was the port leak)
				expect(app.server).toBeUndefined();
				expect(app.handlers).toBeUndefined();
			});

			test(`destroy() lets the same instance listen again`, async () => {
				const app = new AppServer<any>("T", { bufferHandler:jsonHandler });
				await ready(app.listen(0));

				app.destroy(); // resets the started guard and releases the socket
				const port = await ready(app.listen(0)); // re-listen would crash if destroy() left the guard set

				expect(app.server?.listening).toBe(true);
				expect(port).toBeGreaterThan(0);
			});

		});

		describe("listen/start guards", () => {

			test(`listen is idempotent — a second call returns this without re-binding or re-running startHandler`, async () => {
				let started = 0;
				const app = new AppServer<any>("T", { bufferHandler:jsonHandler, startHandler:() => { started++; } });
				await ready(app.listen(0));

				const ret = app.listen(6000); // previously re-ran create()/server.listen() → ERR_SERVER_ALREADY_LISTEN
				expect(ret).toBe(app);
				expect(started).toBe(1); // startHandler not re-run
			});

			test(`DESIGN: listen is idempotent even on ephemeral port 0 (guard no longer depends on port truthiness)`, async () => {
				const app = new AppServer<any>("T", { bufferHandler:jsonHandler });
				await ready(app.listen(0));

				expect(app.port).toBe(0); // requested port retained
				const ret = app.listen(7000); // would previously re-bind and crash on the already-listening server
				expect(ret).toBe(app);
			});

			test(`start(fn) wraps the function as bufferHandler and serves requests`, async () => {
				const app = AppServer.start<any>("T", 0, jsonHandler);
				const port = await ready(app);

				const res = await post(port, "ping");
				await expect(res.json()).resolves.toEqual({ echo:"ping" });
			});

			test(`start(handlers) object overload binds and listens`, async () => {
				const app = AppServer.start<any>("T", 0, { bufferHandler:jsonHandler });
				await ready(app);

				expect(app.server?.listening).toBe(true);
			});

		});

		describe("childProcess", () => {

			test(`childProcess without an entryModule throws — handlers cannot cross process boundaries`, () => {
				expect(() => AppServer.start<any>("T", 0, jsonHandler, { childProcess:true })).toThrow(/entryModule/);
			});

			test(`a child whose entryModule is missing exits nonzero and is dropped from the handle`, async () => {
				const missing = new URL("./fixtures/noSuchEntry.js", import.meta.url);
				const app = AppServer.start<any>("T", 0, jsonHandler, { childProcess:true, entryModule:missing });
				const child = app.child!;

				// spawn succeeds (node starts); node then fails to load the module, so this is exit(1), not an error event
				const [code] = await once(child, "exit") as [number | null];
				expect(code).toBe(1);
				expect(app.child).toBeUndefined(); // the exit listener cleaned up (maxRestarts defaults to 0)
			});

			test(`childProcess forks the entryModule instead of creating a local server`, async () => {
				const app = AppServer.start<any>("T", 0, jsonHandler, { childProcess:true, entryModule:childEntry });
				const child = app.child;
				expect(child).toBeDefined();
				expect(app.server).toBeUndefined(); // no local socket; the child owns it

				await once(child!, "message"); // wait for the fixture's ready handshake before signaling shutdown
				app.destroy();
				expect(app.child).toBeUndefined(); // destroy() releases the handle

				const [code] = await once(child!, "exit") as [number | null];
				expect(code).toBe(0); // destroy() sends SIGINT, which the fixture handles by exiting cleanly
			});

			test(`a child that dies on its own is dropped from the handle`, async () => {
				const app = AppServer.start<any>("T", 0, jsonHandler, { childProcess:true, entryModule:childEntry });
				const child = app.child!;

				child.kill("SIGKILL"); // simulate a crash (bypasses the fixture's SIGINT handler)
				await once(child, "exit");

				expect(app.child).toBeUndefined(); // the exit listener cleaned up (maxRestarts defaults to 0)
			});

			test(`childProcess restarts a crashed child until maxRestarts is exhausted`, async () => {
				const app = AppServer.start<any>("T", 0, jsonHandler, { childProcess:true, entryModule:childEntry, maxRestarts:1 });
				const first = app.child!;
				await once(first, "message"); // ready handshake

				first.kill("SIGKILL");
				const second = await respawned(app, first); // restart 1 of 1 replaced the handle
				expect(second).not.toBe(first);

				second.kill("SIGKILL"); // this crash exhausts maxRestarts
				await once(second, "exit");

				expect(app.child).toBeUndefined(); // no third fork
			});

		});

	});
});
