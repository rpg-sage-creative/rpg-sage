import { describe, expect, test } from "vitest";
import { getWebhookName } from "../build/index.js";

describe("getWebhookName", () => {

	test(`getWebhookName("dialog") === "SageDialogWebhookName"`, () => {
		expect(getWebhookName("dialog")).toBe("SageDialogWebhookName");
	});

	test(`DESIGN: _type is reserved for future per-type names ("Future proof getter in case we ever change this by type") — every SageWebhookType (and any cast value) returns "SageDialogWebhookName"`, () => {
		expect(getWebhookName("dialog")).toBe(getWebhookName("dialog"));
		expect(getWebhookName("bogus" as never)).toBe("SageDialogWebhookName");
	});

});
