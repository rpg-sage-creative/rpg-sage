import { describe, expect, test } from "vitest";
import { Color } from "../build/index.js";

describe("color", () => {
	describe("Color.from", () => {

		const greenData = {
			names: [],
			hexa: "#80ff00ff",
			hex: "#80ff00",
			rgba: "rgba(128,255,0,1)",
			rgb: "rgb(128,255,0)",
			red: 128,
			green: 255,
			blue: 0,
			alpha: 1
		};

		describe("hex string input", () => {

			test(`Color.from("#80FF00").data — uppercase hex is lowercased and alpha defaults to 1`, () => {
				expect(Color.from("#80FF00")?.data).toEqual(greenData);
			});

			test(`Color.from("#80FF0080").data — trailing digits become the alpha (0.5)`, () => {
				expect(Color.from("#80FF0080")?.data).toEqual({
					...greenData,
					hexa: "#80ff0080",
					rgba: "rgba(128,255,0,0.5)",
					alpha: 0.5
				});
			});

		});

		describe("rgb string input", () => {

			test(`Color.from("rgb(128,255,0)").data — rgb strings normalize to the same data as hex`, () => {
				expect(Color.from("rgb(128,255,0)")?.data).toEqual(greenData);
			});

		});

		describe("string + alpha override", () => {

			test(`Color.from("#80ff00", 0.5) replaces the color's own alpha`, () => {
				expect(Color.from("#80ff00", 0.5).data).toEqual({
					...greenData,
					hexa: "#80ff0080",
					rgba: "rgba(128,255,0,0.5)",
					alpha: 0.5
				});
			});

			test(`an alpha above 1 is clamped to opaque`, () => {
				expect(Color.from("#80ff00", 1.5)?.hexa).toBe("#80ff00ff");
			});

			test(`an alpha below 0 is clamped to fully transparent`, () => {
				expect(Color.from("#80ff00", -1)?.hexa).toBe("#80ff0000");
			});

		});

		describe("numeric rgb(a) input", () => {

			test(`Color.from(128, 255, 0).data — alpha defaults to 1`, () => {
				expect(Color.from(128, 255, 0)?.data).toEqual(greenData);
			});

			test(`Color.from(128, 255, 0, 0.5).data carries the given alpha`, () => {
				expect(Color.from(128, 255, 0, 0.5)?.data).toEqual({
					...greenData,
					hexa: "#80ff0080",
					rgba: "rgba(128,255,0,0.5)",
					alpha: 0.5
				});
			});

		});

		describe("invalid input returns undefined", () => {

			test(`Color.from(undefined) is undefined`, () => {
				expect(Color.from(undefined)).toBe(undefined);
			});

			test(`Color.from(null) is undefined`, () => {
				expect(Color.from(null)).toBe(undefined);
			});

			test(`Color.from("garbage") is undefined`, () => {
				expect(Color.from("garbage")).toBe(undefined);
			});

			test(`Color.from("") is undefined`, () => {
				expect(Color.from("")).toBe(undefined);
			});

		});

		describe("quirks", () => {

			test(`names stays empty without intializeNamedColors() — named lookups silently miss`, () => {
				expect(Color.from("#00ffff")?.names).toStrictEqual([]);
			});

		});

	});

	describe("Color instance", () => {

		describe("getters delegate to data", () => {

			test(`hex/rgb/rgba/hexa expose the string forms`, () => {
				const color = Color.from("#80ff00");
				expect(color?.hex).toBe("#80ff00");
				expect(color?.rgb).toBe("rgb(128,255,0)");
				expect(color?.rgba).toBe("rgba(128,255,0,1)");
				expect(color?.hexa).toBe("#80ff00ff");
			});

			test(`red/green/blue/alpha expose the numeric components`, () => {
				const color = Color.from("#80ff0080");
				expect([color?.red, color?.green, color?.blue, color?.alpha]).toEqual([128, 255, 0, 0.5]);
			});

			test(`names exposes the (empty without init) names array`, () => {
				expect(Color.from("#80ff00")?.names).toStrictEqual([]);
			});

		});

		describe("toDiscordColor", () => {

			// deprecated but still exported behavior — hex with 0x instead of #
			test(`"0x" replaces the leading "#"`, () => {
				expect(Color.from("#80ff00")?.toDiscordColor()).toBe("0x80ff00");
			});

		});

		describe("darken", () => {

			test(`default increment is 16 per channel`, () => {
				const color = Color.from("#80ff00")?.darken();
				expect([color?.red, color?.green, color?.blue]).toEqual([112, 239, 0]);
			});

			test(`a custom increment subtracts that amount`, () => {
				const color = Color.from("#80ff00")?.darken(4);
				expect([color?.red, color?.green, color?.blue]).toEqual([124, 251, 0]);
			});

			test(`channels clamp at 0 — never negative`, () => {
				const color = Color.from("#0a0a0a")?.darken(100);
				expect([color?.red, color?.green, color?.blue]).toEqual([0, 0, 0]);
			});

			test(`alpha is preserved through darkening`, () => {
				expect(Color.from("#80ff0080")?.darken().alpha).toBe(0.5);
			});

		});

		describe("lighten", () => {

			test(`default increment is 16 per channel, clamped at 255`, () => {
				const color = Color.from("#80ff00")?.lighten();
				expect([color?.red, color?.green, color?.blue]).toEqual([144, 255, 16]);
			});

			test(`a large increment saturates every channel at 255`, () => {
				const color = Color.from("#80ff00")?.lighten(200);
				expect([color?.red, color?.green, color?.blue]).toEqual([255, 255, 200]);
			});

			test(`alpha is preserved through lightening`, () => {
				expect(Color.from("#80ff0080")?.lighten().alpha).toBe(0.5);
			});

		});

		describe("tweakAlpha", () => {

			test(`multiplies the current alpha — 0.5 × 0.5 = 0.25 ("40")`, () => {
				const color = Color.from("#80ff0080")?.tweakAlpha(0.5);
				expect(color?.hexa).toBe("#80ff0040");
				expect(color?.alpha).toBe(0.25);
			});

			test(`the resulting alpha is clamped to opaque`, () => {
				const color = Color.from("#80ff0080")?.tweakAlpha(3);
				expect([color?.hexa, color?.alpha]).toEqual(["#80ff00ff", 1]);
			});

			test(`multiplier 0 makes the color fully transparent`, () => {
				expect(Color.from("#80ff0080")?.tweakAlpha(0).hexa).toBe("#80ff0000");
			});

		});

		describe("isValid tests format only", () => {

			test(`valid hex and rgb strings pass`, () => {
				expect(Color.isValid("#fff")).toBe(true);
				expect(Color.isValid("rgb(1,2,3)")).toBe(true);
			});

			test(`a color NAME is not a valid color string`, () => {
				expect(Color.isValid("red")).toBe(false);
			});

			test(`garbage and nullish inputs fail`, () => {
				expect(Color.isValid("garbage")).toBe(false);
				expect(Color.isValid(null)).toBe(false);
			});

		});

		describe("isName", () => {

			test(`QUIRK: isName is false for every name until intializeNamedColors() runs — the named-color map starts empty`, () => {
				expect(Color.isName("red")).toBe(false);
				expect(Color.isName(undefined)).toBe(false);
			});

		});

	});
});
