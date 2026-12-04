import type { Optional } from "@rsc-utils/type-utils";
import type { Field, PdfJson } from "../types.js";
import { collectCheckFields } from "./collectCheckFields.js";
import { collectTextFields } from "./collectTextFields.js";

/** @internal */
export function collectFields(json: Optional<PdfJson>): Field[] {
	const fields: Field[] = [];
	const pages = json?.Pages ?? [];
	pages.forEach((page, index) => {
		const textFields = collectTextFields(page, index);
		textFields.forEach(field => fields.push(field));

		const checkFields = collectCheckFields(page, index);
		checkFields.forEach(field => fields.push(field));
	});
	return fields;
}