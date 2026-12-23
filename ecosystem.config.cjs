// ecosystem.config.cjs
const { execSync } = require("node:child_process");
const { join } = require("node:path");

const envName = process.env.SAGE_ENV ?? "local";
const ghost = process.env.SAGE_GHOST || undefined;

function readJson(path) {
	try { return require(path); } catch { return {}; }
}

const configJson = readJson("./config/config.json");

/**
 * Merges the `${where}.env` onto the base `env` settings.
 */
function buildEnv(where) {
	return {
		...configJson["env"],
		...(configJson[where] ?? {})[ghost ?? "env"] ?? {},
		codeName: process.env.SAGE_CODE_NAME ?? configJson[where]?.codeName ?? where,
	};
}

const ScriptKeys = ["pre-setup", "post-setup", "pre-deploy-local", "pre-deploy", "post-deploy"];

/**
 * Takes a variety of input options and returns a host/port paired object.
 * @param {string | string[] | { host?:string; port?:number|string; } | undefined} input
 * @returns {{ host?:string; port?:number|string; }}
 */
function ensureHost(input) {
	if (!input) return {};
	const first = Array.isArray(input) ? input[0] : input;
	const [host, port] = typeof first === "string" ? first.split(":") : [first.host, first.port];
	return { host, port };
}

/** Ensures we have an array of scripts, wether we were given an array or a string */
function toScriptArray(value) {
	const array = Array.isArray(value) ? value : value?.split?.(";") ?? [];
	return array.map(s => s.trim()).filter(s => s);
}

function formatScript(where, json, key) {
	// merge the core script along with any prepend or append addtions where they belong
	const scripts = toScriptArray([
		...toScriptArray(json[key + "::prepend"]),
		...toScriptArray(json[key]),
		...toScriptArray(json[key + "::append"])
	]);
	if (!scripts.length) return;

	// replace values
	const host = ensureHost(json.host);
	json[key] = scripts.join("; ")
		.replaceAll("${where}", where)
		.replaceAll("${codeName}", json.codeName ?? "")
		.replaceAll("${user}", json.user ?? "")
		.replaceAll("-i ${key}", json.key ? "-i " + json.key : "")
		.replaceAll("${host}", host?.host ?? "")
		.replaceAll("-P ${port}", host?.port ? "-P " + host.port : "")
		.replaceAll("${botRoot}", json.botRoot ?? "");
}

function readCurrentBranch() {
	try { return execSync("git branch --show-current").toString().trim() || "develop"; }
	catch { return "develop"; }
}

const currentBranch = readCurrentBranch();

function buildDeploy(where) {
	const deployJson = {
		...configJson["deploy"],
		...(configJson[where] ?? {})["deploy"] ?? {},
		codeName: configJson[where]?.codeName ?? where,
	};
	ScriptKeys.forEach(key => formatScript(where, deployJson, key));
	deployJson.host = [ensureHost(deployJson.host)];
	if (typeof deployJson.ref === "string") {
		deployJson.ref = deployJson.ref.replaceAll("${branch}", process.env.SAGE_BRANCH ?? currentBranch);
	}
	deployJson.path = deployJson.botRoot ? join(deployJson.botRoot, where) : undefined;
	return deployJson;
}

//#endregion

const secrets = buildEnv(envName);

const shared = {
	node_args: "--experimental-modules --es-module-specifier-resolution=node",
	wait_ready: true,
	log_date_format: "YYYY-MM-DD",
	time: true,
};

const allApps = [
	{
		name: `sage-bot-${secrets.codeName}`,
		script: "./packages/@rsc-apps/bot/build/app.js",
		args: process.env.SAGE_SPAWN_SERVICES ? "--spawnServices" : undefined,
		...shared,
		env: { ...secrets, NODE_ENV: secrets.codeName },
		out_file: "./logs/bot.log",
		error_file: "./logs/bot.log",
	},
	{
		name: `sage-map-service-${secrets.codeName}`,
		script: "./packages/@rsc-apps/map-server/build/app.js",
		args: "--max-memory-restart 500M",
		...shared,
		env: { ...secrets, NODE_ENV: secrets.codeName },
		out_file: "./logs/map.log",
		error_file: "./logs/map.log",
	},
	{
		name: `sage-pdf-service-${secrets.codeName}`,
		script: "./packages/@rsc-apps/pdf-server/build/app.js",
		args: "--max-memory-restart 500M",
		...shared,
		env: { ...secrets, NODE_ENV: secrets.codeName },
		out_file: "./logs/pdf.log",
		error_file: "./logs/pdf.log",
	},
];

// replaces the old `--only sage-bot` and the appNames array in services.config.cjs
const only = process.env.SAGE_ONLY?.split(",").map(s => s.trim());
const apps = only
	? allApps.filter(app => only.some(o => app.name === o || app.name.startsWith(`${o}-`)))
	: allApps;

const deploy = {
	docker: buildDeploy("docker"),
	dev: buildDeploy("dev"),
	beta: buildDeploy("beta"),
	stable: buildDeploy("stable"),
};

module.exports = { apps, deploy };