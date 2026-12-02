import { type Optional } from "@rsc-utils/type-utils";
import { isBlank } from "./blank/isBlank.js";
import { codeBlockSafeSplit } from "./codeBlocks/codeBlockSafeSplit.js";

/** Data representing the current chunk process. */
type ChunkData = {
	/** all the chunks created */
	chunks: string[];

	/** the chunk currently being processed */
	currentChunk?: string;

	/** the index of the chunk currently being processed */
	currentIndex: number;

	/** the callback to determing the maxChunkLength */
	maxChunkLength: MaxChunkLengthCallback;
};

//#region chunkWord

type ChunkWordArgs = {
	data: ChunkData;
	options?: ChunkOptions;
	word: string;
};

/** Creates a new chunk if adding the word would cause the current chunk to become too long. */
function chunkWord({ data, options, word }: ChunkWordArgs): void {
	const { spaceCharacter = " " } = options ?? {};

	// Treat undefined as empty string for length and concatenation
	const currentChunk = data.currentChunk ?? "";

	// Only join with a space when appending to an existing chunk; a new chunk never needs a leading joiner
	const space = currentChunk ? spaceCharacter : "";

	// Test if the word would put the chunk over the maxChunkLength
	if (currentChunk.length + space.length + word.length < data.maxChunkLength(data.currentIndex)) {
		// If not, simply add it, including the space since we split on that
		data.currentChunk = currentChunk + space + word;

	}else {
		// We know we are too long, so we push the current chunk and start a new one
		if (data.currentChunk) {
			// Push the current chunk and save the new index
			data.currentIndex = data.chunks.push(data.currentChunk);
		}
		// If we are at index -1, set it to 0 ... otherwise keep our index
		data.currentIndex = Math.max(data.currentIndex, 0);

		// Start the new chunk with the current word
		data.currentChunk = word;
	}
}

//#endregion

//#region chunkLine

type ChunkLineArgs = {
	data: ChunkData;
	line: string;
	lineIndex: number
	options?: ChunkOptions;
};

/** Breaks down a line if adding it would cause the current chunk to become too long. */
function chunkLine({ data, line, options }: ChunkLineArgs): void {
	const { newLineCharacter = "\n", wordSplitter = " " } = options ?? {};

	// Treat undefined as empty string for length and concatenation
	const currentChunk = data.currentChunk ?? "";

	// We don't want a leading newLine
	const newLine = data.currentChunk ? newLineCharacter : "";

	// Test if the line would put the chunk over the maxChunkLength
	const maxChunkLength = data.maxChunkLength(data.currentIndex);
	if (currentChunk.length + newLine.length + line.length < maxChunkLength) {
		// If not, simply add it, including newLine since we split on that
		data.currentChunk = currentChunk + newLine + line;

		// If we are at index -1, set it to 0 ... otherwise keep our index
		data.currentIndex = Math.max(data.currentIndex, 0);

	}else {
		// We know we are too long, so we push the current chunk (if we have one) and start a new one
		if (data.currentChunk) {
			// Push the current chunk and save the new index
			data.currentIndex = data.chunks.push(data.currentChunk);
		}

		// If we are at index -1, set it to 0 ... otherwise keep our index
		data.currentIndex = Math.max(data.currentIndex, 0);

		// Check to see if the line's length is shorter than maxChunkLength
		if (line.length < data.maxChunkLength(data.currentIndex)) {
			// If shorter, use it to start the new chunk
			data.currentChunk = line;

		}else {
			// The line needs to be split up, so start an empty chunk
			data.currentChunk = "";

			// Split the line into words (generally splitting on " ")
			const words = codeBlockSafeSplit(line, wordSplitter);

			// Iterate the words
			words.forEach(word => chunkWord({ data, options, word }));

			// Include the last, trailing chunk
			if (data.currentChunk) {
				data.currentIndex = data.chunks.push(data.currentChunk);
			}

			// End of line, end of chunk
			data.currentChunk = "";
		}
	}
}

//#endregion

/** Function to allow for variable chunk lengths. */
export type MaxChunkLengthCallback = (chunkIndex: number) => number;

/** Options for how to split the text when creating chunks. */
export type ChunkOptions = {
	/** used to split lines; default "\n" */
	lineSplitter?: string | RegExp;

	/** how long a chunk should be */
	maxChunkLength?: number | MaxChunkLengthCallback;

	/** used to join lines; default "\n" */
	newLineCharacter?: string;

	/** used to join words; default " " */
	spaceCharacter?: string;

	/** if true, each chunk is trimmed to remove leading/trailing whitespace */
	trim?: boolean | "start" | "end";

	/** used to split words; default " " */
	wordSplitter?: string | RegExp;
};

/**
 * Reusable function for trimming the chunks being returned.
 */
function trimChunks(chunks: string[], how?: boolean | "start" | "end"): string[] {
	if (!how) return chunks;
	if (how === "start") return chunks.map(line => line.trimStart());
	if (how === "end") return chunks.map(line => line.trimEnd());
	return chunks.map(line => line.trim());
}

/**
 * Safely splits the given value into lines: convenience for codeBlockSafeSplit(value, "\n").
 */
export function chunk(value: Optional<string>): string[];

/**
 * Splits value into chunks using the given options and passing through codeBlockSafeSplit().
 * Default options: lineSplitter (default "\n"), wordSplitter (default " ")
 */
export function chunk(value: Optional<string>, options: ChunkOptions): string[];

export function chunk(value: Optional<string>, options?: ChunkOptions): string[] {
	// don't waste any time on an empty/undefined string
	if (isBlank(value)) {
		return [];
	}

	// parse options object
	const { lineSplitter, maxChunkLength = 0, trim } = options ?? {};

	// do initial split
	const lines = codeBlockSafeSplit(value, lineSplitter ?? "\n");

	// get maxChunkLength options
	const isMaxChunkFn = typeof(maxChunkLength) === "function";

	// If there is no maxChunkLength, return them as is
	if (!isMaxChunkFn && maxChunkLength <= 0) {
		return trimChunks(lines, trim);
	}

	/** @todo tokenize to ensure we don't break html / markdown / codeBlocks */

	const data: ChunkData = {
		chunks: [],
		currentChunk: undefined,
		currentIndex: -1,
		maxChunkLength: isMaxChunkFn ? maxChunkLength : () => maxChunkLength
	};

	// Iterate the lines
	lines.forEach((line, lineIndex) => chunkLine({ data, line, lineIndex, options }));

	// If we have a trailing chunk, make sure we include it
	if ((data.currentChunk?.length ?? 0) > 0) {
		data.currentIndex = data.chunks.push(data.currentChunk!);
	}

	return trimChunks(data.chunks, trim);
}
