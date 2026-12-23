import { encodeJson } from "@rsc-utils/json-utils";
import { captureProcessExit } from "@rsc-utils/logger-utils";
import type { Awaitable } from "@rsc-utils/type-utils";
import { fork, type ChildProcess } from "child_process";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { fileURLToPath } from "node:url";
import { getLogger } from "./internal/getLogger.js";
import type { BufferHandler, BufferHandlerJsonError, BufferHandlerResponse } from "./types.js";

const statusPath = "/status";

/** Logs via error() and then returns a 500 error. */
function errorReturn500(ex: any): BufferHandlerResponse<BufferHandlerJsonError> {
	getLogger().error(ex);
	return {
		statusCode: 500,
		contentType: "application/json",
		body: { error:"Unknown Error" }
	};
}

/** Makes sure the output is a Buffer or string. */
function ensureOutput<T>(output: T): Buffer | string {
	if (output === null || output === undefined) {
		return encodeJson({ error:"null or undefined output" });
	}
	if (Buffer.isBuffer(output)) {
		return output;
	}
	if (typeof(output) === "string") {
		return output;
	}
	return encodeJson(output);
}

type Handlers<T> = {
	createdHandler?: (app: AppServer<T>) => Awaitable<void>;
	bufferHandler: BufferHandler<T>;
	startHandler?: (app: AppServer<T>) => Awaitable<void>;
	destroyHandler?: (app: AppServer<T>) => Awaitable<void>;
};

export type AppServerOptions = {
	/** When true, the server is hosted in a forked child process instead of this one. */
	childProcess?: boolean;
	/**
	 * The module (path or URL) the child process runs when childProcess is true. Required;
	 * handlers are closures and cannot cross process boundaries, so the entry module must wire up its own.
	 * It receives the name and port via the APP_SERVER_NAME/APP_SERVER_PORT env vars.
	 */
	entryModule?: string | URL;
	/** When the child exits while this server is still started, restart it up to this many times (default 0). */
	maxRestarts?: number;
};

/**
 * A simple, reusable app server for offloading tasks from a process.
 */
export class AppServer<T> {
	public constructor(public name: string, public handlers?: Handlers<T>) { }

	protected log(level: "info" | "verbose", ...args: (IncomingMessage | string)[]): void {
		const req = args.find(arg => typeof(arg) !== "string") as IncomingMessage | undefined;
		const ev = args.find(arg => typeof(arg) === "string") as string | undefined;
		const url = req ? `("${req.url}")` : ``;
		const dot = ev ? `.` : ``;
		const msg = ev ?? "";
		const logger = getLogger();
		const fn = level === "info" ? logger.info : logger.trace;
		fn({ level }, `AppServer<%s>%s%s%s`, this.name, url, dot, msg);
	}

	protected verbose(ev: string): void;
	protected verbose(req: IncomingMessage): void;
	protected verbose(req: IncomingMessage, ev: string): void;
	protected verbose(...args: (IncomingMessage | string)[]): void {
		this.log("verbose", ...args);
	}

	/** Invokes an optional lifecycle handler, surfacing sync throws and async rejections via error() instead of dropping them. */
	protected callHandler(handler?: (app: AppServer<T>) => Awaitable<void>): void {
		if (!handler) {
			return;
		}
		try {
			const result = handler(this) as Awaitable<void>;
			if (result && typeof(result as Promise<void>).then === "function") {
				(result as Promise<void>).catch(ex => getLogger().error(ex));
			}
		}catch(ex) {
			getLogger().error(ex);
		}
	}

	/** Drains the buffered request body through the bufferHandler and writes the response. Never rejects (so it can't produce an unhandled rejection). */
	protected async handleRequest(req: IncomingMessage, res: ServerResponse, chunks: Buffer[]): Promise<void> {
		try {
			this.verbose(req, `once("end")`);
			const buffer = Buffer.concat(chunks);
			if (this.handlers?.bufferHandler) {
				const handlerResponse = await this.handlers.bufferHandler(buffer).catch(errorReturn500);
				res.writeHead(handlerResponse.statusCode, { "Content-Type":handlerResponse.contentType });
				res.end(ensureOutput(handlerResponse.body));
				this.verbose(req, `once("end").res.end(${handlerResponse.statusCode})`);
			}else {
				res.end();
				this.verbose(req, `once("end").res.end()`);
			}
		}catch(ex) {
			const fallback = errorReturn500(ex); // logs once and yields a 500 response
			if (!res.headersSent) {
				res.writeHead(fallback.statusCode, { "Content-Type":fallback.contentType });
				res.end(ensureOutput(fallback.body));
			}else {
				res.destroy(); // headers already went out; the only way to end a half-written response
			}
			this.verbose(req, `once("end").catch(${fallback.statusCode})`);
		}
	}

	public server?: Server;
	public child?: ChildProcess;
	protected childSpec?: { port: number; entryModule: string | URL };
	protected maxRestarts = 0;
	protected restarts = 0;

	/** Forks the childSpec so a child process hosts (and wires up) its own server; handlers are not serialized across the process boundary. */
	protected spawnChild(): void {
		const { port, entryModule } = this.childSpec!;
		const modulePath = typeof(entryModule) === "string" ? entryModule : fileURLToPath(entryModule);
		const env = { ...process.env, APP_SERVER_NAME:this.name, APP_SERVER_PORT:String(port) };
		const child = fork(modulePath, [], { stdio:"inherit", env });
		child.on("error", (ex: any) => {
			delete this.child; // a failed fork emits error but never exit; without this listener the parent would crash on the unhandled event
			getLogger().error(ex);
		});
		child.on("exit", (code, signal) => {
			delete this.child; // the child is gone whether or not we asked for it
			if (!this.started) {
				return; // intentional shutdown; destroy() cleared started before this async event fired
			}
			if (this.restarts < this.maxRestarts) { // the cap itself is the crash-loop protection
				this.restarts++;
				getLogger().warn(`AppServer<%s> child process exited (%s, %s); restart %s of %s.`, this.name, code, signal, this.restarts, this.maxRestarts);
				this.spawnChild(); // synchronous; the handle is replaced before this event loop turn ends
			}else {
				getLogger().error(`AppServer<%s> child process exited (%s, %s).`, this.name, code, signal);
			}
		});
		this.child = child;
		this.log("info", `spawnChild(${port})`);
	}

	public create(): this {
		if (this.server) {
			return this;
		}
		this.server = createServer((req, res) => {
			this.verbose(req);
			if ((req.method === "GET" || req.method === "HEAD") && req.url?.split("?")[0] === statusPath) {
				const body = encodeJson({ name:this.name, port:this.port, uptime:process.uptime(), rss:process.memoryUsage().rss });
				res.writeHead(200, { "Content-Type":"application/json", "Content-Length":Buffer.byteLength(body) });
				res.end(req.method === "HEAD" ? undefined : body);
			}else if (req.method === "POST") {
				const chunks: Buffer[] = [];
				req.on("data", (chunk: Buffer) => {
					this.verbose(req, `on("data")`);
					chunks.push(chunk);
				});
				req.on("error", (ex: any) => {
					this.verbose(req, `on("error")`);
					getLogger().error(ex);
					res.destroy();
				});
				req.once("end", () => {
					void this.handleRequest(req, res, chunks);
				});
			}else {
				res.writeHead(405, { "Content-Type":"application/json" });
				res.write(encodeJson({ error: "Method not allowed!" }));
				res.end();
				this.verbose(req, `res.end(405)`);
			}
		});
		this.callHandler(this.handlers?.createdHandler);
		return this;
	}

	public destroy(): void {
		this.callHandler(this.handlers?.destroyHandler);
		const child = this.child;
		if (child) {
			delete this.child;
			// SIGINT (not SIGTERM) so the child's own captureProcessExit can process
			child.kill("SIGINT");
		}
		const server = this.server;
		if (server) {
			// stop accepting connections and emit "close" once drained
			server.close();
			// force-drain keep-alive sockets so "close" fires promptly
			server.closeAllConnections();
			// cleanup
			server.removeAllListeners();
		}
		delete this.handlers;
		delete this.server;
		this.started = false;
	}

	public port?: number;
	protected started = false;
	public listen(port: number): this {
		if (this.started) {
			return this;
		}
		this.create();
		this.port = port;
		this.started = true;
		this.server?.listen(port);
		this.log("info", `listen(${port})`);
		this.callHandler(this.handlers?.startHandler);
		captureProcessExit(this);
		return this;
	}

	public static start<T>(name: string, port: number, handlers: Handlers<T>, options?: AppServerOptions): AppServer<T>;
	public static start<T>(name: string, port: number, bufferHandler: BufferHandler<T>, options?: AppServerOptions): AppServer<T>;
	public static start<T>(name: string, port: number, arg: Handlers<T> | BufferHandler<T>, options?: AppServerOptions): AppServer<T> {
		const handlers = typeof(arg) === "function" ? { bufferHandler:arg } : arg;
		const app = new AppServer(name, handlers);
		if (options?.childProcess) {
			const entryModule = options.entryModule;
			if (!entryModule) {
				throw new Error(`AppServer<${name}> childProcess requires an entryModule; handlers cannot cross process boundaries.`);
			}
			app.port = port;
			app.started = true; // the child owns the socket, so a local listen() would be a second server
			app.maxRestarts = options.maxRestarts ?? 0;
			app.childSpec = { port, entryModule };
			app.spawnChild();
			captureProcessExit(app); // kill the child when this process exits, so dev runs don't orphan servers
		}else {
			app.listen(port);
		}
		return app;
	}
}