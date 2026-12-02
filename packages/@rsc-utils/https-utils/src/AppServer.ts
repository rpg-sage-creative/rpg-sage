import { encodeJson } from "@rsc-utils/json-utils";
import { captureProcessExit, Logger } from "@rsc-utils/logger-utils";
import type { Awaitable } from "@rsc-utils/type-utils";
import { createServer, type IncomingMessage, type ServerResponse, type Server } from "http";
import type { BufferHandler, BufferHandlerJsonError, BufferHandlerResponse } from "./types.js";

let _logger: ReturnType<typeof Logger.package> | undefined;

/** Lazily binds the package logger on first use, so an importing module can call Logger.init() with its own options before any AppServer logging occurs. */
function getLogger(): ReturnType<typeof Logger.package> {
	return (_logger ??= Logger.package("@rsc-utils/https-utils"));
}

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
	public create(): this {
		if (this.server) {
			return this;
		}
		this.server = createServer((req, res) => {
			this.verbose(req);
			if (req.method === "POST") {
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

	public static start<T>(name: string, port: number, handlers: Handlers<T>): AppServer<T>;
	public static start<T>(name: string, port: number, bufferHandler: BufferHandler<T>): AppServer<T>;
	public static start<T>(name: string, port: number, arg: Handlers<T> | BufferHandler<T>): AppServer<T> {
		const handlers = typeof(arg) === "function" ? { bufferHandler:arg } : arg;
		return new AppServer(name, handlers).listen(port);
	}
}