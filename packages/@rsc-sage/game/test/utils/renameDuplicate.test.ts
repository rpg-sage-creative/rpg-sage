import { describe, expect, test } from "vitest";
import { renameDuplicate } from "../../build/utils/renameDuplicate.js";

describe("renameDuplicate", () => {

	describe("no conflict", () => {

		test("returns undefined when there are no other names", () => {
			expect(renameDuplicate("Bob", [])).toBeUndefined();
		});

		test("returns undefined for empty names with no others", () => {
			expect(renameDuplicate("", [])).toBeUndefined();
		});

		test("returns undefined when no other name matches", () => {
			expect(renameDuplicate("Bob", ["Alice"])).toBeUndefined();
		});

		test("type is irrelevant when nothing matches", () => {
			expect(renameDuplicate("", [], "alpha")).toBeUndefined();
			expect(renameDuplicate("", [], [])).toBeUndefined();
		});

	});

	describe("number suffixes", () => {

		test("appends #1 for a case-insensitive collision", () => {
			const result = renameDuplicate("Bob", ["bob"]);
			expect(result?.suffix).toBe("#1");
			expect(result?.name).toBe("Bob #1");
		});

		test("increments past the highest existing suffix", () => {
			const result = renameDuplicate("Bob", ["Bob #2"]);
			expect(result?.suffix).toBe("#3");
			expect(result?.name).toBe("Bob #3");
		});

		test("explicit number type increments like the default", () => {
			const result = renameDuplicate("Bob", ["bob #1"], "number");
			expect(result?.suffix).toBe("#2");
		});

		test("unsuffixed matches count as zero", () => {
			const result = renameDuplicate("Bob", ["Bob", "Bob #1"]);
			expect(result?.suffix).toBe("#2");
		});

		test("DESIGN: a suffixed original still renames, producing the same string", () => {
			// namesMatch strips suffixes from BOTH sides before comparing,
			// and the replacer swaps the old suffix for an identical new one
			const result = renameDuplicate("Bob #1", ["Bob"]);
			expect(result?.suffix).toBe("#1");
			expect(result?.name).toBe("Bob #1");
		});

		test("replacer swaps the suffix on any name", () => {
			const { replacer } = renameDuplicate("Bob", ["bob #1"])!;
			expect(replacer("Other")).toBe("Other #2");
			expect(replacer("Bob #9")).toBe("Bob #2");
		});

	});

	describe("alpha suffixes", () => {

		test("appends A when the colliding name carries no suffix", () => {
			const result = renameDuplicate("Bob", ["Bob"], "alpha");
			expect(result?.suffix).toBe("A");
			expect(result?.name).toBe("Bob A");
		});

		test("increments past an existing suffix", () => {
			const result = renameDuplicate("Bob", ["Bob A"], "alpha");
			expect(result?.suffix).toBe("B");
		});

		test("sequence runs A-Z then AA-AZ, BA-BZ, ...", () => {
			const result = renameDuplicate("Bob", ["Bob YZ", "Bob Z"], "alpha");
			// max index wins: YZ is followed by ZA, not by AA (which follows Z)
			expect(result?.suffix).toBe("ZA");
		});

		test("length-blocked sequence continues ZZ into AAA", () => {
			const result = renameDuplicate("Bob", ["Bob ZZ"], "alpha");
			expect(result?.suffix).toBe("AAA");
		});

		test("replacer appends the suffix to a bare name", () => {
			const { replacer } = renameDuplicate("Bob", ["Bob A"], "alpha")!;
			expect(replacer("X")).toBe("X B");
		});

	});

	describe("custom suffix lists", () => {

		test("walks the provided list in order", () => {
			const result = renameDuplicate("Bob", ["Bob x"], ["x", "y"]);
			expect(result?.suffix).toBe("y");
			expect(result?.name).toBe("Bob y");
		});

		test("a bare collision starts at the first entry", () => {
			const result = renameDuplicate("Bob", ["bob"], ["x", "y"]);
			expect(result?.suffix).toBe("x");
			expect(result?.name).toBe("Bob x");
		});

		test("an empty custom list yields undefined", () => {
			expect(renameDuplicate("Bob", ["bob"], [])).toBeUndefined();
		});

		test("list exhaustion continues with greek letters on the final suffix", () => {
			const result = renameDuplicate("Bob", ["Bob y"], ["x", "y"]);
			expect(result?.suffix).toBe("yα");
			expect(result?.name).toBe("Bob yα");
		});

		test("greek exhaustion on the final suffix gives up", () => {
			expect(renameDuplicate("Bob", ["Bob yω"], ["x", "y"])).toBeUndefined();
		});

		test("greek on a non-final suffix does not block incrementing", () => {
			const result = renameDuplicate("Bob", ["Bob xω"], ["x", "y"]);
			expect(result?.suffix).toBe("y");
		});

		test("greek on the highest suffix carries into the next greek", () => {
			const result = renameDuplicate("Bob", ["Bob x", "Bob yβ"], ["x", "y"]);
			expect(result?.suffix).toBe("yγ");
		});

		test("greek variants of the final suffix never collide", () => {
			const result = renameDuplicate("Bob", ["Bob yβ", "Bob yα"], ["x", "y"]);
			expect(result?.suffix).toBe("yγ");
		});

		test("list entries are regex-escaped when building the suffix regex", () => {
			// an unescaped "a.b" would match "aXb" as a suffix
			expect(renameDuplicate("Bob", ["Bob aXb"], ["a.b"])).toBeUndefined();
			const { replacer } = renameDuplicate("Bob", ["Bob a.b"], ["a.b", "c"])!;
			expect(replacer("X")).toBe("X c");
		});

	});

	describe("name resolution", () => {

		test("accepts objects with a name property", () => {
			const result = renameDuplicate({ name:"Bob" }, [{ name:"bob" }]);
			expect(result?.suffix).toBe("#1");
		});

		test("names are trimmed before comparing", () => {
			const result = renameDuplicate({ name:" Bob " }, [{ name:"Bob" }]);
			expect(result?.suffix).toBe("#1");
			expect(result?.name).toBe("Bob #1");
		});

		test("whitespace-only names resolve to empty strings and collide", () => {
			const result = renameDuplicate(" ", [" "]);
			expect(result?.suffix).toBe("#1");
			expect(result?.name).toBe(" #1");
		});

	});

});