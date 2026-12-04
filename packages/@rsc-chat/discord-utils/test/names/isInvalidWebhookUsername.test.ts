import { describe, expect, test } from "vitest";
import { addInvalidWebhookUsername, isInvalidWebhookUsername } from "../../build/index.js";

type Fixture = { anchored?:boolean; name:string; variants?:boolean };

/** returns all the letters that might be used to create a variant of a username */
function getLetterVariants(letter:string): string {
	switch(letter) {
		case "e": return "eë3";
		case "i": return "il1";
		case "o": return "o0";
		case "s": return "s5";
		default: return letter;
	}
}

/** uses getLetterVariants to create every unique variant of a username */
function createVariants(value:string): string[] {
	if (!value) return [];

	const variants = new Set([value]);
	const letters = value.split("").map(getLetterVariants);

	letters.forEach((chars:string, letterIndex:number) => {
		chars.split("").forEach((char:string) => {
			[...variants].forEach(variant => {
				const word = variant.split("");
				word[letterIndex] = char;
				variants.add(word.join(""));
			});
		});
	});

	return [...variants];
}

describe("names", () => {
	describe("isInvalidWebhookUsername", () => {
		describe("control values", () => {
			test("a valid name is not invalid", () => {
				expect(isInvalidWebhookUsername("Accord")).toBe(false);
			});

			test("a second valid name is not invalid", () => {
				expect(isInvalidWebhookUsername("Dismantle")).toBe(false);
			});

			test("undefined is invalid", () => {
				expect(isInvalidWebhookUsername(undefined)).toBe(true);
			});

			test("null is invalid", () => {
				expect(isInvalidWebhookUsername(null)).toBe(true);
			});

			test("an empty string is invalid", () => {
				expect(isInvalidWebhookUsername("")).toBe(true);
			});

			test("a name over the 80 character maximum is invalid", () => {
				expect(isInvalidWebhookUsername("a".repeat(81))).toBe(true);
			});

			test("a name at exactly the 80 character maximum is valid", () => {
				expect(isInvalidWebhookUsername("a".repeat(80))).toBe(false);
			});

			test("a name at the 1 character minimum is valid", () => {
				expect(isInvalidWebhookUsername("a")).toBe(false);
			});
		});

		describe("banned names", () => {
			test("\"everyone\" returns its root name", () => {
				expect(isInvalidWebhookUsername("everyone")).toBe("everyone");
			});

			test("banned matching is case-insensitive", () => {
				expect(isInvalidWebhookUsername("EVERYONE")).toBe("everyone");
			});

			test("\"here\" returns its root name", () => {
				expect(isInvalidWebhookUsername("here")).toBe("here");
			});

			test("QUIRK: banned names match as substrings, not whole names", () => {
				expect(isInvalidWebhookUsername("my here name")).toBe("here");
			});

			test("\"clyde\" returns its root name", () => {
				expect(isInvalidWebhookUsername("clyde")).toBe("clyde");
			});

			test("\"wumpus\" returns its root name", () => {
				expect(isInvalidWebhookUsername("wumpus")).toBe("wumpus");
			});

			test("QUIRK: substring matching catches wumpus2", () => {
				expect(isInvalidWebhookUsername("wumpus2")).toBe("wumpus");
			});

			test("the code fence name returns itself", () => {
				expect(isInvalidWebhookUsername("```")).toBe("```");
			});

			test("QUIRK: the code fence name matches as a substring too", () => {
				expect(isInvalidWebhookUsername("a```b")).toBe("```");
			});
		});

		describe("\"discord\" l33t variants", () => {
			test("the plain name is caught", () => {
				expect(isInvalidWebhookUsername("discord")).toBe("discord");
			});

			test("digit substitutions are caught", () => {
				expect(isInvalidWebhookUsername("d1sc0rd")).toBe("discord");
			});

			test("the letter i also matches a lowercase L", () => {
				expect(isInvalidWebhookUsername("dlsc0rd")).toBe("discord");
			});

			test("QUIRK: accents outside the curated classes slip through — dëscörd is valid", () => {
				expect(isInvalidWebhookUsername("dëscörd")).toBe(false);
			});

			test("QUIRK: the s class also matches the digit 5", () => {
				expect(isInvalidWebhookUsername("di5c0rd")).toBe("discord");
			});

			test("variants are caught inside longer names", () => {
				expect(isInvalidWebhookUsername("my d1sc0rd name")).toBe("discord");
			});

			test("QUIRK: variant character classes apply only to \"discord\" — every0ne slips through", () => {
				expect(isInvalidWebhookUsername("every0ne")).toBe(false);
			});

			test("QUIRK: the letter i also matches a literal l", () => {
				expect(isInvalidWebhookUsername("dlscord")).toBe("discord");
			});

			test("every generated variant of \"discord\" is caught", () => {
				createVariants("discord").forEach(variant => {
					expect(isInvalidWebhookUsername(variant)).toBe("discord");
				});
			});

			test("every generated variant is caught inside a longer name", () => {
				createVariants("discord").forEach(variant => {
					expect(isInvalidWebhookUsername(`a ${variant} b`)).toBe("discord");
				});
			});

			test("every generated variant of \"everyone\" is caught verbatim", () => {
				createVariants("everyone").forEach(variant => {
					const expected = variant.toLowerCase() === "everyone" ? "everyone" : false;
					expect(isInvalidWebhookUsername(variant)).toBe(expected);
				});
			});

			test("QUIRK: no curated name is anchored — banned matches survive padding on both sides", () => {
				const fixtures: Fixture[] = [
					{ name:"everyone" },
					{ name:"here" },
					{ name:"discord", variants:true },
					{ name:"clyde" },
					{ name:"wumpus" }
				];
				fixtures.forEach(({ name, variants }) => {
					createVariants(name).forEach(variant => {
						const caught = isInvalidWebhookUsername(`padded ${variant} name`);
						const expected = variants || variant.toLowerCase() === name ? name : false;
						expect(caught).toBe(expected);
					});
				});
			});
		});

		describe("addInvalidWebhookUsername", () => {
			test("adding a new name registers it unanchored and returns old/new", () => {
				const result = addInvalidWebhookUsername("a zzalpha", "zzroot1") as any;
				expect(result.new).toEqual({ anchored:false, name:"zzroot1" });
			});

			test("the added unanchored name is then detected in longer usernames", () => {
				addInvalidWebhookUsername("a zzbravo", "zzroot2");
				expect(isInvalidWebhookUsername("a zzroot2 name")).toBe("zzroot2");
			});

			test("QUIRK: re-adding a username that contains the name reports it as found", () => {
				addInvalidWebhookUsername("a zzroot3 b", "zzroot3");
				const result = addInvalidWebhookUsername("a zzroot3 b", "zzroot3") as any;
				expect(result.found).toBeDefined();
			});

			test("QUIRK: a same-length username marks the new entry anchored", () => {
				const result = addInvalidWebhookUsername("zzdelta8", "zzecho08") as any;
				expect(result.new.anchored).toBe(true);
			});

			test("QUIRK: an anchored entry is detected only as the whole username", () => {
				addInvalidWebhookUsername("zzfoxtro", "zzgolfro");
				expect(isInvalidWebhookUsername("zzgolfro")).toBe("zzgolfro");
				expect(isInvalidWebhookUsername("a zzgolfro name")).toBe(false);
			});

			test("QUIRK: adding a longer username later un-anchors the entry", () => {
				addInvalidWebhookUsername("zzhotel8", "zzindia8");
				const result = addInvalidWebhookUsername("padded zzhotel8", "zzindia8") as any;
				expect(result.new.anchored).toBe(false);
			});

			test("QUIRK: adding a username that hides the name in different case enables variants", () => {
				addInvalidWebhookUsername("a zzjuliet", "zzkilo");
				const result = addInvalidWebhookUsername("ZzJuLiEt", "zzkilo") as any;
				expect(result.new.variants).toBe(true);
			});

			test("QUIRK: the default username enables variants on re-add", () => {
				addInvalidWebhookUsername(undefined as any, "zzlima");
				const result = addInvalidWebhookUsername("UNDEFINED USERNAME", "zzlima") as any;
				expect(result.new.variants).toBe(true);
			});

			test("QUIRK: adding an unknown root name returns old as an empty object", () => {
				const result = addInvalidWebhookUsername("zzmikeuser", "zznovaxx") as any;
				expect(result.old).toEqual({});
			});

			test("QUIRK: the anchored flag is length equality, not exact match", () => {
				const result = addInvalidWebhookUsername("AAAAAAAA", "BBBBBBBB") as any;
				expect(result.new.anchored).toBe(true);
			});

			test("QUIRK: added names pollute detection for every later username", () => {
				addInvalidWebhookUsername("a zzoscar", "zzpolaro");
				expect(isInvalidWebhookUsername("my zzpolaro name")).toBe("zzpolaro");
			});
		});
	});
});
