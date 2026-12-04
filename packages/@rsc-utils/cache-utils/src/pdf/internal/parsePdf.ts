import PDFParser from "pdf2json";

/** Default inactivity window before a stalled parse rejects. */
const TIMER_MS = 2000;

/** Default number of inactivity windows the hard budget spans: TIMER_MS * (MAX_RESETS + 1). */
const MAX_RESETS = 5;

/** The subset of PDFParser (an EventEmitter) this module drives; fakes satisfy it via EventEmitter subclasses. */
export type PdfParserLike = {
	once(event: string, listener: (...args: any[]) => void): unknown;
	on(event: string, listener: (...args: any[]) => void): unknown;
	loadPDF(pdfFilePath: string): Promise<unknown>;
	getAllFieldData(): any[];
};

export type PdfParseOptions = {
	/** inactivity window in milliseconds; defaults to TIMER_MS */
	timerMs?: number;
	/** number of inactivity windows the hard budget spans; defaults to MAX_RESETS */
	maxResets?: number;
};

export type PdfParseResult = { json:any; parser:PdfParserLike; };

/**
 * @internal
 * Runs PDFParser against a cached file, settling exactly once.
 * The inactivity timer is extended by "data"/"readable" events, but only within a hard
 * budget of timerMs * (maxResets + 1) total elapsed time, so a churning parser dies too.
 * Rejects with an Error on timeout, budget exhaustion, loadPDF rejection, or dataError;
 * resolves with the parser and its json on dataReady.
 */
export function parsePdf(pdfPath: string, opts?: PdfParseOptions, createParser: () => PdfParserLike = () => new PDFParser()): Promise<PdfParseResult> {
	const timerMs = opts?.timerMs ?? TIMER_MS;
	const maxResets = opts?.maxResets ?? MAX_RESETS;

	const { promise, resolve, reject } = Promise.withResolvers<PdfParseResult>();
	const parser = createParser();

	let timer: NodeJS.Timeout | undefined;
	let settled = false;

	const settle = (): boolean => {
		if (settled) return false;
		settled = true;
		clearTimeout(timer);
		return true;
	};

	const arm = () => {
		timer = setTimeout(() => {
			if (settle()) reject(new Error(`Parse timed out after ${timerMs}ms without parser events: ${pdfPath}`));
		}, timerMs);
	};

	const startedAt = Date.now();
	const budgetMs = timerMs * (maxResets + 1);

	const reset = () => {
		if (settled) return;
		const elapsedMs = Date.now() - startedAt;
		if (elapsedMs >= budgetMs) {
			if (settle()) reject(new Error(`Parse exceeded ${budgetMs}ms total budget (${elapsedMs}ms elapsed): ${pdfPath}`));
			return;
		}
		clearTimeout(timer);
		arm();
	};

	parser.once("pdfParser_dataError", (errData: any) => {
		if (settle()) reject(new Error(`Parse failed: ${String(errData?.parserError)}`, { cause: errData }));
	});

	parser.once("pdfParser_dataReady", (json: any) => {
		if (settle()) resolve({ json, parser });
	});

	parser.on("data", reset);
	parser.on("readable", reset);

	arm();
	parser.loadPDF(pdfPath).catch((ex: unknown) => {
		if (settle()) reject(ex);
	});

	return promise;
}
