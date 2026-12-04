import { deleteFile, writeFile } from "@rsc-utils/fs-utils";
import { getBuffer } from "@rsc-utils/https-utils";
import { generateSnowflake, type Snowflake } from "@rsc-utils/id-utils";
import { noop, type Optional } from "@rsc-utils/type-utils";
import { format } from "node:path";
import { PdfJsonFieldManager, type PdfJsonFieldTransmuter } from "./PdfJsonFieldManager.js";
import { PdfJsonManager } from "./PdfJsonManager.js";
import { parsePdf } from "./internal/parsePdf.js";
import type { CheckField, Field, PdfJson, TextField } from "./types.js";

/** Copies a pdf from the given url to a local file before trying to read it. */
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

	/** Reads from the url and writes the local file. */
	private async setCache(): Promise<boolean> {
		const buffer = await getBuffer(this.url).catch(noop);
		if (buffer) {
			return writeFile(this.cachedPdfPath, buffer, { makeDir:true }).catch(() => false);
		}
		return false;
	}

	/** Reads the local file and returns the JSON returned by PDFParser. */
	public async read<T>(): Promise<T> {
		const cached = await this.setCache();
		if (!cached) {
			return Promise.reject(new Error(`No Cache to read: ${this.id}`));
		}

		try {
			const { json } = await parsePdf(this.cachedPdfPath);
			return json;
		}finally {
			await this.removeCache();
		}
	}

	/** Reads the local file and returns the Fields returned by PDFParser. */
	public async readFields(): Promise<Field[]> {
		const cached = await this.setCache();
		if (!cached) {
			return Promise.reject(new Error(`No Cache to read: ${this.id}`));
		}

		try {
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

	/** Convenience for new PdfCacher(url).read(); */
	public static async read<U>(url: Optional<string>): Promise<U | undefined> {
		if (url) {
			return await new PdfCacher(url).read();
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

	public static readonly DefaultGlobalCachePath = "./cache/pdf";
	public static globalCachePath?: string;
}