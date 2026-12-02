import { readDataFile } from "./readDataFile.js";

/**
 * @internal
 * For reading word lists, such as noiseUS.
 * Blank lines and "//" comment lines are skipped.
 */
export function readWords(filePath: string | undefined, orFileName: string): string[] {
	const raw = readDataFile(filePath, orFileName);
	if (raw) {
		return raw.split("\n").map(word => word.trim()).filter(word => !!word && !word.startsWith("//"));
	}
	return [];
}