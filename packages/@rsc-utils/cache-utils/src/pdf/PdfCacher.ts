import { integerError, typeError } from "@rsc-utils/error-utils";
import { deleteFile, writeFile } from "@rsc-utils/fs-utils";
import { AppServer, classifyError, getBuffer, getJson, type AppServerEndpoint } from "@rsc-utils/https-utils";
import { generateSnowflake, type Snowflake } from "@rsc-utils/id-utils";
import { Logger } from "@rsc-utils/logger-utils";
import { noop, type Optional } from "@rsc-utils/type-utils";
import { format } from "node:path";
import { PdfJsonFieldManager, type PdfJsonFieldTransmuter } from "./PdfJsonFieldManager.js";
import { PdfJsonManager } from "./PdfJsonManager.js";
import { parsePdf } from "./internal/parsePdf.js";
import { repairPdf, type PdfRepair } from "./internal/repairPdf.js";
import { serverHandler } from "./internal/serverHandler.js";
import type { PdfJson, PdfParseError, CheckField, Field, TextField } from "./types.js";

/**
 * Catches an error when using the pdf server to parse pdfs.
 * Returns false so parsing falls back to this process; the server is unreachable, not refusing.
 */
function catchBufferFetch(err: any): false {
	if (classifyError(err).kind === "connect") {
		Logger.package("@rsc-utils/cache-utils").warn(`PdfServer down.`);
	}else {
		Logger.package("@rsc-utils/cache-utils").error({ err }, `PdfServer error:`);
	}
	return false;
}

/**
 * Parses a pdf url, offloading to the AppServer when an endpoint is set.
 * Transport failures fall back to this process; a server-side failure envelope surfaces as a throw,
 * so callers see the same errors whether or not the work was offloaded.
 */
async function readPdfData<U>(url: string): Promise<U> {
	const endpointUrl = PdfCacher.endpointUrl;
	if (endpointUrl) {
		Logger.package("@rsc-utils/cache-utils").trace(`Parsing Pdf via AppServer.`);
		const response = await getJson<PdfJson | PdfParseError>(endpointUrl, { expectedStatus:[200,400,500], postData:{ url } }).catch(catchBufferFetch);
		if (response !== false) {
			if ("error" in response) {
				throw new Error(response.error);
			}
			return response as U;
		}
	}
	Logger.package("@rsc-utils/cache-utils").trace(`Parsing Pdf in main thread.`);
	return new PdfCacher(url).read<U>();
}

/** Copies a pdf from the given url to a local file, repairing corrupt streams when possible, before trying to read it. */
export class PdfCacher {

	/** The local file id. */
	private readonly id: Snowflake;

	/** The path to the local file. */
	private readonly cachedPdfPath: string;

	/** Creates a new PdfCacher for the given url. */
	public constructor(private readonly url: string, cachePath?: string) {
		this.id = generateSnowflake();
		this.cachedPdfPath = format({
			dir: cachePath ?? PdfCacher.globalCachePath ?? PdfCacher.DefaultGlobalCachePath,
			name: this.id,
			ext: "pdf",
		});
	}

	/** Fetches the url, retrying transient failures via getBuffer's retries option. */
	private async fetch(): Promise<Optional<Buffer>> {
		return getBuffer(this.url, { retries:{ max:PdfCacher.fetchRetries } }).catch(noop);
	}

	/** Reads from the url (retrying transient fetch failures), repairs what inspection can fix, and writes the local file; returns both byte sets. */
	private async cache(): Promise<{ original:Buffer; cached:Buffer }> {
		const original = await this.fetch();
		if (!original) {
			return Promise.reject(new Error(`No Cache to read: ${this.id}`));
		}

		const cached = this.prepare(original);
		const written = await writeFile(this.cachedPdfPath, cached, { makeDir:true }).catch(() => false);
		if (!written) {
			return Promise.reject(new Error(`No Cache to read: ${this.id}`));
		}

		return { original, cached };
	}

	/**
	 * Pre-parse detection and correction: encrypted documents are blocked outright, and repairable corrupt
	 * streams (annotation appearances, page content, form xobjects) are neutralized before the file is ever
	 * cached. Inspection surprises are swallowed: detection must never break a parse it would otherwise have allowed.
	 */
	private prepare(buffer: Buffer): Buffer {
		let repair: Optional<PdfRepair>;
		try {
			repair = repairPdf(buffer);
		} catch {
			return buffer;
		}

		if (repair.encrypted) {
			throw new Error(`Parse blocked: encrypted PDF: ${this.id}`);
		}

		return repair.buffer;
	}

	/**
	 * During-parse detection: when the bundled decoder fails or stalls anyway - damage deeper than the xref
	 * chain hid from pre-parse inspection - re-inspect with a deep scan and retry once against the additionally
	 * neutralized bytes. A stall or "Bad encoding" error with nothing new to fix surfaces unchanged; a failed
	 * retry names the repair count and carries the parse error as its cause.
	 */
	private async recovered<T>(original: Buffer, cached: Buffer, run: () => Promise<T>): Promise<T> {
		let ex: unknown;
		try {
			return await run();
		} catch (first) {
			ex = first;
		}

		let repair: Optional<PdfRepair>;
		try {
			repair = repairPdf(original, { scanAll:true });
		} catch {
			throw ex;
		}

		if (!repair.fixed.length || repair.buffer.equals(cached)) {
			throw ex;
		}

		const written = await writeFile(this.cachedPdfPath, repair.buffer, { makeDir:true }).catch(() => false);
		if (!written) {
			throw ex;
		}

		try {
			return await run();
		} catch (retryEx) {
			throw new Error(`Parse failed after repairing ${repair.fixed.length} stream(s): ${this.id}`, { cause:retryEx });
		}
	}

	/** Reads the local file and returns the JSON returned by PDFParser. */
	public async read<T>(): Promise<T> {
		const { original, cached } = await this.cache();

		try {
			return await this.recovered<T>(original, cached, async () => (await parsePdf(this.cachedPdfPath)).json as T);
		}finally {
			await this.removeCache();
		}
	}

	/** Reads the local file and returns the Fields returned by PDFParser. */
	public async readFields(): Promise<Field[]> {
		const { original, cached } = await this.cache();

		try {
			return await this.recovered<Field[]>(original, cached, async () => {
				const { parser } = await parsePdf(this.cachedPdfPath);
				const fieldData = parser.getAllFieldData() ?? [];
				return fieldData.map(data => {
					switch(data.type) {
						case "box":
							return { name:data.id, checked:data.value } as CheckField;
						case "radio":
							return { name:data.value, checked:true } as CheckField;
						case "date":
						case "link":
						case "signature":
						case "alpha":
						default:
							return { name:data.id, value:data.value } as TextField;
					}
				});
			});
		}finally {
			await this.removeCache();
		}
	}

	/** Convenience for: PdfJsonManager.from(await this.read()) */
	public async createManager<T extends PdfJson>(): Promise<PdfJsonManager<T>> {
		return PdfJsonManager.from(await this.read());
	}

	/** Deletes the local file. */
	private async removeCache(): Promise<boolean> {
		return await deleteFile(this.cachedPdfPath).catch(() => false);
	}

	/** Convenience for new PdfCacher(url).read(); offloads to the AppServer when an endpoint is set. */
	public static async read<U>(url: Optional<string>): Promise<U | undefined> {
		if (url) {
			return await readPdfData<U>(url);
		}
		return undefined;
	}

	/** Convenience for new PdfCacher(url).read(); */
	public static async readFields(url: Optional<string>, transmuter?: PdfJsonFieldTransmuter): Promise<PdfJsonFieldManager | undefined> {
		if (url) {
			const cacher = new PdfCacher(url);
			const fields = await cacher.readFields();
			return PdfJsonFieldManager.from(fields, transmuter);
		}
		return undefined;
	}

	/** Convenience for: PdfJsonManager.from(await this.read()) */
	public static async createManager<U extends PdfJson>(url: Optional<string>): Promise<PdfJsonManager<U> | undefined> {
		if (!url) return undefined;
		const { promise, resolve, reject } = Promise.withResolvers<PdfJsonManager<U>>();
		PdfCacher.read<U>(url).then(json => resolve(PdfJsonManager.from(json)), reject);
		return promise;
	}

	public static endpointUrl: string = "";
	/**
	 * Sets the endpoint used to parse pdfs via an AppServer.
	 * Accepts a url string or an endpoint object with an integer port from 1 to 65535.
	 * Invalid args throw rather than silently keeping the previous endpoint,
	 * which would quietly fall back to parsing pdfs in the main thread.
	 */
	public static setEndpoint(endpointUrl: string): void;
	public static setEndpoint(endpoint: Partial<AppServerEndpoint>): void;
	public static setEndpoint(endpointOrUrl: string | Partial<AppServerEndpoint>): void {
		if (typeof(endpointOrUrl) === "string") {
			const endpointUrl = endpointOrUrl.trim();
			if (!endpointUrl) {
				throw typeError({argKey:"endpointOrUrl", mustBe:"a non-empty url", value:endpointOrUrl});
			}
			PdfCacher.endpointUrl = endpointUrl;
		}else if (endpointOrUrl !== null && typeof(endpointOrUrl) === "object") {
			const { hostname, port, secure } = endpointOrUrl;
			if (port === undefined || !Number.isInteger(port) || port < 1 || port > 65535) {
				throw integerError({argKey:"endpointOrUrl.port", min:1, max:65535, value:port});
			}
			if (hostname !== undefined && (typeof(hostname) !== "string" || !hostname.trim())) {
				throw typeError({argKey:"endpointOrUrl.hostname", mustBe:"a non-empty hostname", value:hostname});
			}
			const protocol = secure ? "https" : "http";
			PdfCacher.endpointUrl = `${protocol}://${hostname ?? "localhost"}:${port}`;
		}else {
			throw typeError({argKey:"endpointOrUrl", mustBe:"a url string or an endpoint object with a port from 1 to 65535", value:endpointOrUrl});
		}
		Logger.package("@rsc-utils/cache-utils").trace("PdfCacher.setEndpoint('%s') = %s", endpointOrUrl, PdfCacher.endpointUrl);
	}

	public static startServer(port: number, childProcess = false, maxRestarts?: number): AppServer<PdfJson> {
		const options = { childProcess, entryModule:new URL("./internal/startChildServer.js", import.meta.url), maxRestarts };
		return AppServer.start("Pdf", port, { bufferHandler:serverHandler }, options);
	}

	public static readonly DefaultGlobalCachePath = "./cache/pdf";
	public static globalCachePath?: string;
	/** Additional fetch attempts after the first failure; defaults to a single retry. */
	public static fetchRetries: number = 1;
}