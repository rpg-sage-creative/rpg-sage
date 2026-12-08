import type { AttributeValue } from "@aws-sdk/client-dynamodb";

/** A { $ref } site found during the build, resolved against the finished tree in a second pass */
type RefSite = {
	/** dot-notation path of the ref's first occurrence, relative to the document root */
	path: string;
	/** swaps the literal { $ref } placeholder for the resolved target */
	apply: (target:any) => void;
};

const NOT_FOUND = Symbol("ref not found");

/**
 * Rebuilds the value serialize() produced, restoring every wrapper encodeJson's conventions define:
 * { $undefined }, { $number } (NaN, -0, ±Infinity), { $date }, { $bigint }, { $map } of native pairs,
 * { $set }, and { $ref:"key.path" }. Refs may point forward or at ancestors, so they are collected
 * during the build and resolved in a second pass over the finished tree — unresolvable refs stay literal.
 */

export function deserializeObject<T>(value: Record<string, AttributeValue>): T {
	const sites: RefSite[] = [];
	const out: Record<string, any> = {};
	buildObject(out, value, sites);
	resolveRefSites(out, sites);
	return out as T;
}

export function deserialize(value: AttributeValue): unknown {
	const sites: RefSite[] = [];
	const decoded = deserializeWithSites(value, sites);
	resolveRefSites(decoded, sites);
	return decoded;
}

function deserializeWithSites(value: AttributeValue, sites: RefSite[]): unknown {
	if ("NULL" in value) {
		return value.NULL === true ? null : undefined;
	}

	if ("L" in value) {
		return deserializeArray(value.L ?? [], sites);
	}
	if (value.M?.["$set"]) {
		return deserializeSet(value.M.$set as AttributeValue.LMember, sites);
	}
	if ("NS" in value) {
		return new Set(value.NS!.map(Number));
	}
	if ("SS" in value) {
		return new Set(value.SS);
	}

	if ("B" in value) {
		return Buffer.from(value.B!);
	}

	// single-key wrapper branches — the guard leaves user data that happens to carry a $ key alone

	if (isSingleKeyM(value, "$undefined") && value.M!.$undefined?.S === "undefined") {
		return undefined;
	}

	if (isSingleKeyM(value, "$number")) {
		const numberValue = value.M!.$number?.S;
		if (numberValue === "NaN") return NaN;
		else if (numberValue === "-0") return -0;
		else if (numberValue === "Infinity") return Infinity;
		else if (numberValue === "-Infinity") return -Infinity;
	}

	const mapValue = value.M?.["$map"];
	if (mapValue !== undefined && isSingleKeyM(value, "$map") && Array.isArray(mapValue.L)) {
		return deserializeMap(mapValue, sites);
	}

	if (value.M?.["$bigint"]?.S) {
		return BigInt(value.M.$bigint.S);
	}
	if ("BOOL" in value) {
		return value.BOOL === true;
	}
	if (value.M?.["$date"]?.S) {
		return new Date(value.M.$date.S);
	}
	if ("N" in value) {
		return +value.N!;
	}
	if ("S" in value) {
		return value.S;
	}

	if ("M" in value) {
		const out: Record<string, any> = {};
		buildObject(out, value.M!, sites);
		return out;
	}

	throw new Error(`Cannot deserialize: ${JSON.stringify(value)}`);
}

/** Checks for exactly one own key in an M member, holding the given name */
function isSingleKeyM(value: AttributeValue, key: string): boolean {
	const m = value.M;
	return m !== undefined && Object.keys(m).length === 1 && key in m;
}

/** Matches serialize's exact single-key { $ref:"path" } wrapper so user data like { $ref:"x", other:1 } is left alone */
function isRefWrapper(value: AttributeValue): boolean {
	return value.M !== undefined
		&& Object.keys(value.M).length === 1
		&& typeof value.M.$ref?.S === "string";
}

function deserializeArray(members: AttributeValue[], sites: RefSite[]): any[] {
	const out: any[] = [];
	members.forEach((member, index) => {
		if (isRefWrapper(member)) {
			const path = member.M!.$ref!.S!;
			out[index] = { $ref:path };
			sites.push({ path, apply:(target: any) => { out[index] = target; } });
		}else {
			out[index] = deserializeWithSites(member, sites);
		}
	});
	return out;
}

function deserializeMap(mapValue: AttributeValue, sites: RefSite[]): Map<any, any> {
	const map = new Map<any, any>();
	(mapValue.L ?? []).forEach((pair, index) => {
		map.set(
			deserializePairMember(pair.L?.[0], map, index, 0, sites),
			deserializePairMember(pair.L?.[1], map, index, 1, sites)
		);
	});
	return map;
}

function deserializePairMember(member: AttributeValue | undefined, map: Map<any, any>, index: number, slot:0 | 1, sites: RefSite[]): any {
	if (member === undefined) return undefined;

	if (isRefWrapper(member)) {
		const path = member.M!.$ref!.S!;
		sites.push({ path, apply:replaceMapSlot(map, index, slot) });
		return { $ref:path };
	}

	return deserializeWithSites(member, sites);
}

function deserializeSet(lValue: AttributeValue.LMember, sites: RefSite[]): Set<any> {
	const set = new Set<any>();
	(lValue.L ?? []).forEach((member, index) => {
		if (isRefWrapper(member)) {
			const path = member.M!.$ref!.S!;
			sites.push({ path, apply:replaceSetMember(set, index) });
			set.add({ $ref:path });
		}else {
			set.add(deserializeWithSites(member, sites));
		}
	});
	return set;
}

function buildObject(target: Record<string, any>, value: Record<string, AttributeValue>, sites: RefSite[]): void {
	for (const key of Object.keys(value)) {
		const child = value[key]!;

		if (isRefWrapper(child)) {
			const path = child.M!.$ref!.S!;
			target[key] = { $ref:path };
			sites.push({ path, apply:(t: any) => { target[key] = t; } });
		}else {
			target[key] = deserializeWithSites(child, sites);
		}
	}
}

// Map/Set membership cannot be assigned in place without losing insertion order — snapshot the live entries, swap the slot, and refill; instances are never replaced, so nested collections stay connected
const replaceMapSlot = (map: Map<any, any>, index: number, slot:0 | 1) => (target: any): void => {
	const entries:[any, any][] = [...map.entries()];
	entries[index] = slot === 0
		? [target, entries[index][1]]
		: [entries[index][0], target];
	map.clear();
	for (const [ key, value ] of entries) {
		map.set(key, value);
	}
};

const replaceSetMember = (set: Set<any>, index: number) => (target: any): void => {
	const values:any[] = [...set];
	values[index] = target;
	set.clear();
	for (const value of values) {
		set.add(value);
	}
};

/**
 * Navigates the DECODED tree by ENCODED path: "$map"/"$set" segments step through Map/Set entries at their
 * pre-decode positions, mirroring decodeJson's resolver. A defined-but-undefined hop means the path was
 * never an encoder target, since serialize only ever tracks objects.
 */
function navigateRef(root: any, refPath: string): any {
	if (refPath === "") {
		return root;
	}

	let current: any = root;
	const keys = refPath.split(".");
	for (let i = 0; i < keys.length; i++) {
		const key = keys[i];

		if (current instanceof Map && key === "$map") {
			const index = Number(keys[++i]);
			const slot = keys[++i];
			if (!Number.isInteger(index) || (slot !== "0" && slot !== "1")) return NOT_FOUND;
			current = [...current.entries()][index]?.[slot === "0" ? 0 : 1];

		}else if (current instanceof Set && key === "$set") {
			const index = Number(keys[++i]);
			if (!Number.isInteger(index) || index < 0) {
				return NOT_FOUND;
			}
			current = [...current][index];

		// plain objects/arrays navigate by own key — a decoded Map/Set under a user-chosen "$map" key is only stepped through when the value IS one
		}else if (current !== null && typeof(current) === "object" && Object.hasOwn(current, key)) {
			current = current[key];

		}else {
			return NOT_FOUND;
		}

		if (current === undefined) {
			return NOT_FOUND;
		}
	}
	return current;
}

function resolveRefSites(root: any, sites: RefSite[]): void {
	if (!sites.length || root === null || typeof(root) !== "object") return;

	for (const site of sites) {
		const target = navigateRef(root, site.path);
		if (target !== NOT_FOUND) {
			site.apply(target);
		}
	}
}