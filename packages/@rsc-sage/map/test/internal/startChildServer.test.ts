import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const entry = fileURLToPath(new URL("../../build/internal/startChildServer.js", import.meta.url));

function run(env: Record<string, string | undefined>) {
	return spawnSync("node", [entry], {cwd:"/", encoding:"utf8", env:{...process.env, ...env}});
}

describe("startChildServer", () => {
	test("a missing APP_SERVER_PORT exits 1 without binding", () => {
		const result = run({APP_SERVER_PORT:undefined});
		expect(result.status).toBe(1);
	}, 15000);

	test("QUIRK: an unparseable port is falsy and also exits 1", () => {
		const result = run({APP_SERVER_PORT:"abc"});
		expect(result.status).toBe(1);
	}, 15000);

	test("QUIRK: port \"0\" is treated as missing", () => {
		const result = run({APP_SERVER_PORT:"0"});
		expect(result.status).toBe(1);
	}, 15000);

	test("the entry module reports the required variable on stdout/stderr", () => {
		const result = run({APP_SERVER_PORT:undefined});
		expect(`${result.stdout}${result.stderr}`).toContain("APP_SERVER_PORT is required");
	}, 15000);

	test("the entry module lives in build/internal and is not barrel-exported", async() => {
		const internal = await import("../../build/internal/index.js");
		expect((internal as any).startChildServer).toBeUndefined();
	});
});
