import { describe, expect, test } from "vitest";
import { all, filter, find, findByValue, findById, getObjectTypes, parseObjectType, parseSource, parseSources, random, registerObject } from "../../../build/sage-pf2e/data/Repository.js";

type SourceArg = Parameters<typeof parseSource>[1];
// plain cores are wrapped in new Source() by matchSource — apNumber/productLine feed the fallback matchers
const src = (name: string, extra: Record<string, unknown> = {}) => [{ name, apNumber: 1, productLine: "x", ...extra }] as unknown as SourceArg;

describe("Repository", () => {

	describe("parseObjectType", () => {

		test("a registered type resolves to its canonical casing from singular or plural", () => {
			registerObject({ singular: "RepoTestObj", plural: "RepoTestObjs" } as unknown as Parameters<typeof registerObject>[0]);
			expect(parseObjectType("RepoTestObj")).toEqual({ objectType: "RepoTestObj", objectTypePlural: "RepoTestObjs" });
			expect(parseObjectType("repotestobjs")).toEqual({ objectType: "RepoTestObj", objectTypePlural: "RepoTestObjs" });
		});

		test("QUIRK: an UNregistered type has its last character chopped — /s?$/ matches every string, so the append-'s' branch is dead code", () => {
			expect(parseObjectType("NeverRegisteredThing")).toEqual({ objectType: "NeverRegisteredThin", objectTypePlural: "NeverRegisteredThing" });
			expect(parseObjectType("Boss")).toEqual({ objectType: "Bos", objectTypePlural: "Boss" });
		});

		test("getObjectTypes lists registered types sorted", () => {
			expect(getObjectTypes()).toContain("RepoTestObj");
			const types = getObjectTypes();
			expect([...types].sort()).toEqual(types);
		});

	});

	describe("empty registry", () => {

		test("all/filter return empty and find/findByValue/random return undefined", () => {
			expect(all("RepoTestObj")).toEqual([]);
			expect(filter("RepoTestObj", () => true)).toEqual([]);
			expect(find("RepoTestObj", () => true)).toBeUndefined();
			expect(findByValue("RepoTestObj", undefined)).toBeUndefined();
		});

		test("QUIRK: random on an empty list returns undefined — the non-null assertion hides it", () => {
			expect(random("RepoTestObj")).toBeUndefined();
		});

		test("findById tolerates nil and garbage", () => {
			expect(findById(undefined)).toBeUndefined();
			expect(findById("not-an-id")).toBeUndefined();
		});

	});

	describe("parseSource", () => {

		test("a valid 'Name pg. N' string parses to name/page/source", () => {
			const parsed = parseSource("Core Rulebook pg. 283", src("Core Rulebook"));
			expect(parsed).toMatchObject({ name: "Core Rulebook", page: 283 });
			expect(parsed?.source).toBeDefined();
		});

		test("QUIRK: the version is consumed by a NON-capturing group — 'pg. 283 2.0' still yields version undefined", () => {
			const parsed = parseSource("Core Rulebook pg. 283 2.0", src("Core Rulebook"));
			expect(parsed?.page).toBe(283);
			expect(parsed?.version).toBeUndefined();
		});

		test("QUIRK: the dot in 'pg.' is unescaped — 'pgX 283' matches too", () => {
			expect(parseSource("Core Rulebook pgX 283", src("Core Rulebook"))).toMatchObject({ page: 283 });
		});

		test("a string without 'pg. N' is null", () => {
			expect(parseSource("Core Rulebook 283", src("Core Rulebook"))).toBeNull();
		});

		test("QUIRK: an unknown source returns null on the FIRST call but {source: undefined} on every later call — the missingSources guard only short-circuits the first miss", () => {
			const name = "First Miss Book";
			expect(parseSource(`${name} pg. 5`, src("Core Rulebook"))).toBeNull();
			const second = parseSource(`${name} pg. 5`, src("Core Rulebook"));
			expect(second).toMatchObject({ name, page: 5 });
			expect(second?.source).toBeUndefined();
		});

		test("dashes and spaces are equivalent in source names", () => {
			expect(parseSource("Age-of-Ashes pg. 5", src("Age of Ashes"))).toMatchObject({ name: "Age-of-Ashes", page: 5 });
		});

		test("a TRAILING 'Shadows' matches 'Shadow' — mid-string does not (the equivalence is $-anchored)", () => {
			expect(parseSource("The Shadows pg. 5", src("The Shadow"))).toMatchObject({ name: "The Shadows" });
			expect(parseSource("Shadows at Mwangi pg. 5", src("Shadow at Mwangi"))).toBeNull();
		});

		test("'Pathfinder Society Guide' matches 'PFS Guide'", () => {
			expect(parseSource("Pathfinder Society Guide pg. 5", src("PFS Guide"))).toMatchObject({ name: "Pathfinder Society Guide" });
		});

		test("a productLine-prefixed source name matches the bare name", () => {
			const parsed = parseSource("Core Rulebook pg. 5", src("Pathfinder Core: Core Rulebook", { productLine: "Pathfinder Core" }));
			expect(parsed?.source).toBeDefined();
		});

		test("an apNumber-prefixed name matches", () => {
			const parsed = parseSource("1 Core Rulebook pg. 5", src("Core Rulebook"));
			expect(parsed?.source).toBeDefined();
		});

	});

	describe("parseSources", () => {

		test("a comma-separated string splits and filters nulls", () => {
			const parsed = parseSources("Core Rulebook pg. 1, Fresh Unknown Book pg. 2", src("Core Rulebook"));
			expect(parsed).toHaveLength(1); // the fresh unknown's FIRST call is null and gets filtered
			expect(parsed[0]).toMatchObject({ name: "Core Rulebook", page: 1 });
		});

		test("an array input is mapped directly", () => {
			const parsed = parseSources(["Core Rulebook pg. 1"], src("Core Rulebook"));
			expect(parsed).toHaveLength(1);
		});

		test("nil input yields an empty list", () => {
			expect(parseSources(undefined, src("Core Rulebook"))).toEqual([]);
		});

	});

});