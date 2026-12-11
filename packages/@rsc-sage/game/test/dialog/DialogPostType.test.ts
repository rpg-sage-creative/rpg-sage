import { describe, expect, test } from "vitest";
import { DialogPostType } from "../../build/dialog/DialogPostType.js";

describe("DialogPostType", () => {

	test("Embed is 0 and Post is 1", () => {
		expect(DialogPostType.Embed).toBe(0);
		expect(DialogPostType.Post).toBe(1);
	});

	test("reverse-maps the numeric values to names", () => {
		expect(DialogPostType[0]).toBe("Embed");
		expect(DialogPostType[1]).toBe("Post");
	});

	test("capitalize(name) resolves back through the enum index (parse idiom)", () => {
		expect(DialogPostType["Embed" as keyof typeof DialogPostType]).toBe(0);
	});

});
