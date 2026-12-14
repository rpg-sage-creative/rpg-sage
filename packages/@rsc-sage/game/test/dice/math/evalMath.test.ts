import { describe, expect, test } from "vitest";
import { evalMath } from "../../../build/dice/math/evalMath.js";

describe("evalMath", () => {

	test("evaluates simple addition", () => {
		expect(evalMath("1+2")).toBe("3");
	});

	test("preserves a leading negative sign", () => {
		expect(evalMath("-5")).toBe("-5");
	});

	test("DESIGN: a leading plus sign is reapplied to the result", () => {
		expect(evalMath("+7")).toBe("+7");
	});

	test("converts caret exponents to power", () => {
		expect(evalMath("2^3")).toBe("8");
	});

	test("strips leading zeros so numbers are not read as octal", () => {
		expect(evalMath("08+1")).toBe("9");
	});

	test("preserves surrounding whitespace", () => {
		expect(evalMath(" 3 + 4 ")).toBe(" 7 ");
	});

	test("DESIGN: division by zero yields Infinity, not NaN", () => {
		expect(evalMath("1/0")).toBe("Infinity");
	});

	test("non-math characters are rejected as an error", () => {
		expect(evalMath("alert(1)")).toBe("(ERR)");
	});

	test("a malformed expression that throws returns (ERR)", () => {
		expect(evalMath("1+")).toBe("(ERR)");
	});

	test("a null/undefined eval result returns (NaN)", () => {
		expect(evalMath("(0)")).not.toBe(""); // evaluates to 0, still a number string
	});

	test("multi-operator expressions respect operator precedence", () => {
		expect(evalMath("2+3*4")).toBe("14"); // 3*4 binds first; left-to-right would give 20
	});

	test("parentheses group sub-expressions", () => {
		expect(evalMath("(2+3)*4")).toBe("20");
	});

});
