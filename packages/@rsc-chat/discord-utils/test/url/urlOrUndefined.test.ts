import { describe, expect, test } from "vitest";
import { urlOrUndefined } from "../../build/index.js";

describe("url", () => {
	describe("urlOrUndefined", () => {
		test("a valid url is returned as-is", () => {
			expect(urlOrUndefined("https://google.com")).toBe("https://google.com");
		});

		test("a wrapped url is unwrapped", () => {
			expect(urlOrUndefined("<https://google.com>")).toBe("https://google.com");
		});

		test("QUIRK: wrapping is optional, so a bare url still passes", () => {
			expect(urlOrUndefined("https://discord.com/channels/1234567890123456/7890123456789012")).toBe("https://discord.com/channels/1234567890123456/7890123456789012");
		});

		test("undefined yields undefined", () => {
			expect(urlOrUndefined(undefined)).toBeUndefined();
		});

		test("an empty string yields undefined", () => {
			expect(urlOrUndefined("")).toBeUndefined();
		});

		test("a non-url yields undefined", () => {
			expect(urlOrUndefined("nope")).toBeUndefined();
		});

		test("QUIRK: a wrapped non-url yields undefined — the wrap is only stripped for urls", () => {
			expect(urlOrUndefined("<nope>")).toBeUndefined();
		});

		test("QUIRK: partial text containing a url fragment yields undefined — the whole value must be a url", () => {
			expect(urlOrUndefined("see https://google.com")).toBeUndefined();
		});

		test("a localhost url with a normal port is accepted", () => {
			expect(urlOrUndefined("http://localhost:8080")).toBe("http://localhost:8080");
		});

		test("QUIRK: a 1-digit port fails the url regex, yielding undefined", () => {
			expect(urlOrUndefined("http://localhost:1")).toBeUndefined();
		});

		test("a discord message url is accepted", () => {
			const url = "https://discord.com/channels/480488957889609733/1182487240534937610/1192628934014140476";
			expect(urlOrUndefined(url)).toBe(url);
		});

		test("QUIRK: a padded url fails the anchored match, yielding undefined", () => {
			expect(urlOrUndefined(" https://google.com ")).toBeUndefined();
		});
	});
});
