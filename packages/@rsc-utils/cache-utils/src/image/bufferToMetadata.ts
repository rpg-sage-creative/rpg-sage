import { numberOrUndefined } from "@rsc-utils/number-utils";
import type { Optional } from "@rsc-utils/type-utils";
import ExifReader, { type Tags } from "exifreader";

type ImageType = "gif" | "jpeg" | "png" | "webp";

export type ImageMetadata = {
	height: number;
	size: number;
	type: ImageType;
	width: number;
};

/** Reads ExifReader tags; returns undefined for missing, empty, or unparseable buffers. */
export function bufferToMetadata(buffer: Optional<Buffer>): ImageMetadata | undefined {
	const size = buffer?.length ?? 0;
	if (!size) return undefined;

	let tags: Optional<Tags>;
	try {
		tags = ExifReader.load(buffer!);
	}catch {
		return undefined;
	}
	if (!tags) return undefined;

	const type = tags["FileType"]?.value as ImageType;
	const width = numberOrUndefined(tags["Image Width"]?.value ?? tags["ImageWidth"]?.value);
	const height = numberOrUndefined(tags["Image Height"]?.value ?? tags["ImageHeight"]?.value);

	if (!type || !width || !height) return undefined;


	return { type, width, height, size };
}