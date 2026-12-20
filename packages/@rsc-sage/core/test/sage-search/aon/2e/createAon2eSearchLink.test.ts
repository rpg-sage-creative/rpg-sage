import { describe, expect, test } from "vitest";
import { createAon2eSearchLink } from "../../../../build/sage-search/aon/2e/createAon2eSearchLink.js";

describe("createAon2eSearchLink", () => {

	test("builds an anchor to the PF2e search URL with the default label", () => {
		expect(createAon2eSearchLink("PF2e", "goblin"))
			.toBe('<a href="https://2e.aonprd.com/search?q=goblin">Search Archives of Nethys</a>');
	});

	test("whitespace in the search text is encoded as %20", () => {
		expect(createAon2eSearchLink("PF2e", "fire ball"))
			.toBe('<a href="https://2e.aonprd.com/search?q=fire%20ball">Search Archives of Nethys</a>');
	});

	test("SF2e uses the aonsrd root", () => {
		expect(createAon2eSearchLink("SF2e", "starship"))
			.toBe('<a href="https://2e.aonsrd.com/search?q=starship">Search Archives of Nethys</a>');
	});

	test("a custom label replaces the default", () => {
		expect(createAon2eSearchLink("PF2e", "sword", "Find it"))
			.toBe('<a href="https://2e.aonprd.com/search?q=sword">Find it</a>');
	});

});