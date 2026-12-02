import { DataTable } from "@rsc-sage/data";
import { sortPrimitive } from "@rsc-utils/collection-utils";
import { capitalize, StringMatcher, stringOrUndefined } from "@rsc-utils/string-utils";
import { isDefined, type Optional, type OrUndefined } from "@rsc-utils/type-utils";
import { stringifyJson } from "@rsc-utils/json-utils";
import { CharacterBase, type DiceMacroBase, type StatResults } from "@rsc-sage/game";
import { Logger } from "@rsc-utils/logger-utils";
import { addCommas, nth } from "@rsc-utils/number-utils";
import { cleanWhitespace } from "@rsc-utils/whitespace-string-utils";
import { Ability, type AbilityAbbr } from "../../../gameSystems/d20/lib/Ability.js";
import type { PathbuilderCharacterCore, StrikingRune, TPathbuilderCharacterAbilityKey, TPathbuilderCharacterAnimalCompanion, TPathbuilderCharacterArmor, TPathbuilderCharacterCustomFlags, TPathbuilderCharacterEquipment, TPathbuilderCharacterFamiliar, TPathbuilderCharacterFeat, TPathbuilderCharacterFocusStat, TPathbuilderCharacterFocusTradition, TPathbuilderCharacterLore, TPathbuilderCharacterMoney, TPathbuilderCharacterProficienciesKey, TPathbuilderCharacterSpellCaster, TPathbuilderCharacterSpellCasterSpells, TPathbuilderCharacterWeapon, WeaponGrade } from "../../../gameSystems/p20/import/pathbuilder-2e/types.js";
import type { IHasAbilities } from "../../../gameSystems/p20/lib/Abilities.js";
import { Check } from "../../../gameSystems/p20/lib/Check.js";
import type { IHasProficiencies } from "../../../gameSystems/p20/lib/Proficiencies.js";
import { Proficiency } from "../../../gameSystems/p20/lib/Proficiency.js";
import { Skill } from "../../../gameSystems/p20/lib/Skill.js";
import { ProficiencyType, SizeType } from "../../../gameSystems/p20/lib/types.js";
import { toModifier } from "../../../gameSystems/utils/toModifier.js";
import type { GetStatPrefix } from "../../common.js";
import { filter as repoFilter, findByValue as repoFind } from "../../data/Repository.js";
import { ABILITIES } from "../../index.js";
import type { Weapon } from "../Weapon.js";
import { PbcAbilities } from "./PbcAbilities.js";
import { SavingThrows, type IHasSavingThrows } from "./SavingThrows.js";

//#region helpers

function bracketTraits(...traits: string[]): string {
	const filtered = traits.map(t => t?.trim()).filter(t => t);
	return `[${filtered.join("] [")}]`;
}

function mapFeat(feat: TPathbuilderCharacterFeat): string {
	return feat[1] ? `${feat[0]} (${feat[1]})` : feat[0];
}

function toHtmlPerception(char: PathbuilderCharacter): string {
	const modifier = toModifier(char.perceptionMod);
	const specials = char.perceptionSpecials.length ? `; ${char.perceptionSpecials.map(s => s.toLowerCase()).join(", ")}` : ``;
	const incredibleInit = char.hasFeat("Incredible Initiative") ? `; incredible initiative (+2)` : ``;
	return `${modifier}${specials}${incredibleInit}`;
}

function abilitiesToHtml(char: PathbuilderCharacter): string {
	const core = char.toJSON();
	return (<TPathbuilderCharacterAbilityKey[]>["str", "dex", "con", "int", "wis", "cha"]).map(key => {
		const score = core.abilities[key], mod = Ability.scoreToMod(score);
		return `<b>${capitalize(key)}</b> ${toModifier(mod)}`;
	}).join(", ");
}

function itemsToHtml(weapons: TPathbuilderCharacterWeapon[], armors: TPathbuilderCharacterArmor[]): string {
	const weaponNames = weapons.map(weapon => stringOrUndefined(weapon.display) ?? weapon.name);
	const armorNames = armors.map(armor => stringOrUndefined(armor.display) ?? armor.name);
	return weaponNames.concat(armorNames).join(", ");
}

function calculateSpeed(char: PathbuilderCharacter): number {
	const core = char.toJSON();
	const mod = core.attributes.speedBonus ?? 0;
	return mod + core.attributes.speed;
}

//#region skill / lore

const SkillRegExps = {
	bardic: /bardic/i,
	esoteric: /esoteric/i,
	lore: /(^lore(?!master)\W*)|(\W*lore$)/i,
	loreG: /(^lore(?!master)\W*)|(\W*lore$)/ig,
	loremaster: /loremaster/i,
	perception: /^perc(eption)?$/i,
};

function loreToHtml(char: PathbuilderCharacter): string {
	return char.lores.map(([loreName, profMod]) => {
		const statMod = SkillRegExps.esoteric.test(loreName) ? char.abilities.chaMod : char.abilities.intMod;
		return `${loreName} ${toModifier(char.getLevelMod(profMod) + profMod + statMod)}`;
	}).join(", ");
}

function skillsToHtml(char: PathbuilderCharacter): string {
	return Skill.all().map(skill => {
		const check = Check.forSkill(char, skill);
		if (!check) {
			return "";
		}

		const prof = check.proficiencyModifier?.proficiency ?? "Untrained";
		if (prof === "Untrained") {
			return "";
		}

		return `${skill.name} ${toModifier(check.modifier)}`;
	}).filter(s => s).join(", ");
}

//#endregion

//#region spellCaster

const ArcaneSenseRegExp = /^(caster )?arcane sense$/i;
function isArcaneSense(spellCaster: TPathbuilderCharacterSpellCaster): boolean {
	return ArcaneSenseRegExp.test(spellCaster.name);
}

const TraditionPreparationSpellsRegExp = /^(arcane|divine|occult|primal) (prepared|spontaneous) spells$/i;
const WandScrollStaffDeckRegExp = /(^(wand|scroll|staff|cantrip deck) of)|((staff|wand)$)/i;
function spellCasterToLabel(spellCaster: TPathbuilderCharacterSpellCaster): string {
	if (TraditionPreparationSpellsRegExp.test(spellCaster.name)) {
		return spellCaster.name;
	}
	if (WandScrollStaffDeckRegExp.test(spellCaster.name)) {
		return spellCaster.name;
	}
	if (isArcaneSense(spellCaster)) {
		return "Arcane Sense";
	}
	if (["Cleric Font", "Other Spells (Staves etc)"].includes(spellCaster.name)) {
		return spellCaster.name;
	}
	if (spellCaster.name.startsWith("Caster ")) {
		return spellCaster.name.slice("Caster ".length);
	}
	if (spellCaster.magicTradition === "focus") {
		return "Focus Spells";
	}
	const tradition = capitalize(spellCaster.magicTradition);
	const type = capitalize(spellCaster.spellcastingType);
	return `${spellCaster.name} Spells (${tradition} ${type})`;
}

function spellsListToHtml(spells: string[]): string {
	const mappedSpells = spells.reduce((map, spell) => {
		if (spell) {
			const lower = spell;//.toLowerCase();
			map.set(lower, (map.get(lower) ?? 0) + 1);
		}
		return map;
	}, new Map<string, number>());
	const sortedSpells = [...mappedSpells.keys()].sort(sortPrimitive);
	const formattedSpells = sortedSpells.map(spell => {
		const name = `<i>${spell}</i>`;
		const count = mappedSpells.get(spell) ?? 0;
		const times = count > 1 ? ` x${count}` : ``;
		return name + times;
	});
	return formattedSpells.join(", ");
}

function spellCasterToHtml(char: PathbuilderCharacter, spellCaster: TPathbuilderCharacterSpellCaster): string {
	const label = spellCaster.spellcastingType === "prepared" ? `Prepared Spells (${spellCaster.name})` : spellCasterToLabel(spellCaster);
	const mod = char.getLevelMod(spellCaster.proficiency)
		+ char.abilities.getAbilityScoreModifier(ABILITIES.find(abil => abil.toLowerCase().startsWith(spellCaster.ability))!)
		+ spellCaster.proficiency;
	const isFocus = spellCaster.magicTradition === "focus" || spellCaster.focusPoints > 0;
	const dcAttackLabel = isArcaneSense(spellCaster) ? `` : ` DC ${10+mod}, attack +${mod};`;
	const spellsToDisplay = spellCaster.spellcastingType === "prepared"
		? spellCaster.prepared
		: spellCaster.spells;
	const spellLevels = spellsToDisplay.map((spells, level) => {
		if (!spells) {
			return null;
		}
		if (!isFocus && spellCaster.perDay[level] === 0) {
			return null;
		}
		const levelLabel = `<b>${spellCasterLevelToHtml(char, spellCaster, spells, Math.ceil(char.level / 2))}</b>`;
		const slots = !isFocus && spellCaster.spellcastingType === "spontaneous" && level ? ` (${spellCaster.perDay[level] ?? 0} slots)` : ``;
		const list = spellsListToHtml(spells.list);
		return `${levelLabel}${slots} ${list}`;
	}).filter(s => s).reverse();
	return `<b>${label}</b>${dcAttackLabel} ${spellLevels.join("; ")}`;
}

function spellCasterToKnownHtml(spellCaster: TPathbuilderCharacterSpellCaster): string {
	const label = `Spells Known (${spellCaster.name})`;
	const spellLevels = spellCaster.spells.map((spells) => {
		if (!spells?.list.length) {
			return null;
		}
		const levelLabel = `<b>${spells.spellLevel ? nth(spells.spellLevel) : `Cantrips`}</b>`;
		const list = spellsListToHtml(spells.list);
		return `${levelLabel} ${list}`;
	}).filter(s => s);
	return `<b>${label}</b> ${spellLevels.join("; ")}`;
}

function focusSpellsToHtml(char: PathbuilderCharacter): string[] {
	const { focus } = char.toJSON();
	const focusSpells: string[] = [];
	if (focus) {
		const italicize = (s: string) => `<i>${s}</i>`;
		Object.keys(focus).forEach(tradition => {
			const trad = focus[tradition as keyof typeof focus] as TPathbuilderCharacterFocusTradition;
			if (trad) {
				Object.keys(trad).forEach(ability => {
					const abil = trad[ability as keyof typeof trad] as TPathbuilderCharacterFocusStat;
					if (abil) {
						const cantrips = abil.focusCantrips ?? [];
						const spells = abil.focusSpells ?? [];
						if (cantrips.length || spells.length) {
							const list: string[] = [];
							if (spells.length) {
								list.push(spells.map(italicize).join(", "));
							}
							if (cantrips.length) {
								list.push(`cantrips ${cantrips.map(italicize).join(", ")}`);
							}
							const mod = abil.abilityBonus + abil.itemBonus + abil.proficiency + char.level;
							focusSpells.push(`<b>${capitalize(tradition)} Focus Spells (${nth(Math.ceil(char.level / 2))})</b> DC ${10+mod}, attack +${mod}; ${list.join("; ")}`);
						}
					}
				});
			}
		});
	}
	return focusSpells;
}

function spellCasterLevelToHtml(char: PathbuilderCharacter, spellCaster: TPathbuilderCharacterSpellCaster, spells: TPathbuilderCharacterSpellCasterSpells, cantripLevel: number): string {
	if (spellCaster.name === "Caster Arcane Sense") {
		const arcana = char.getProficiency("arcana");
		switch (arcana.abbr) {
			case "L": return `Cantrip (4th)`;
			case "M": return `Cantrip (3rd)`;
			default: return `Cantrip (1st)`;
		}
	}
	if (spells.spellLevel) {
		return nth(spells.spellLevel);
	}
	return `Cantrips (${nth(Math.max(cantripLevel, 1))})`;
}

//#endregion

//#region pets

function getFamiliarName(pet: TPathbuilderCharacterFamiliar): string {
	return pet.name.includes(pet.specific) ? pet.name : `${pet.name} (${pet.specific})`;
}

function getAnimalCompanionName(pet: TPathbuilderCharacterAnimalCompanion): string {
	const animalParts: string[] = [];
	if (!pet.mature) {
		animalParts.push("Young");
	}
	if (pet.incredible) {
		animalParts.push(pet.incredibleType);
	}
	animalParts.push(pet.animal);
	const animal = animalParts.join(" ");

	if (pet.name.endsWith(` - ${animal}`)) {
		const name = pet.name.slice(0, -1 * (animal.length + 3));
		return `${name} (${animal})`;
	}
	if (pet.name.includes(animal)) {
		return pet.name;
	}
	if (pet.name.includes(pet.animal)) {
		return pet.name;
	}
	return `${pet.name} (${pet.animal})`;
}

function doPets(char: PathbuilderCharacter): string[] {
	return char.toJSON().pets.map(pet => {
		if (pet.type === "Familiar") {
			const name = getFamiliarName(pet);
			return `<b>${pet.type}</b> ${name}; ${pet.abilities.join(", ")}`;
		}else if (pet.type === "Animal Companion") {
			const name = getAnimalCompanionName(pet);
			const specializations = pet.specializations.length ? `; ${pet.specializations.join(", ")}` : ``;
			const armor = pet.armor ? `; ${pet.armor}` : ``;
			const equipment = pet.equipment.length ? `; ${equipmentToHtml(pet.equipment)}` : ``;
			return `<b>${pet.type}</b> ${name}${specializations}${armor}${equipment}`;
		}else {
			Logger.package("@rsc-sage/core").debug(stringifyJson(pet));
			return pet.name;
		}
	});
}

//#endregion

//#region equipment / money

function moneyToHtml(money: TPathbuilderCharacterMoney): string {
	const coins = <string[]>[];
	if (money.pp) {
		coins.push(`${addCommas(money.pp)} pp`);
	}
	if (money.gp) {
		coins.push(`${addCommas(money.gp)} gp`);
	}
	if (money.sp) {
		coins.push(`${addCommas(money.sp)} sp`);
	}
	if (money.cp) {
		coins.push(`${addCommas(money.cp)} cp`);
	}
	if (money.credits) {
		coins.push(`${addCommas(money.credits)} credits`);
	}
	if (money.upb) {
		coins.push(`${addCommas(money.upb)} upb`);
	}
	return coins.join(", ");
}
function moneyToJsonString({ cp, sp, gp, pp, credits, upb }: TPathbuilderCharacterMoney = { }) {
	return stringifyJson({ cp:cp||0, sp:sp||0, gp:gp||0, pp:pp||0, credits:credits||0, upb:upb||0 });
}

function equipmentToHtml(equipment: TPathbuilderCharacterEquipment[]): string {
	const NAME = 0, COUNT = 1;
	return equipment.map(o => o[COUNT] > 1 ? `${o[NAME]} x${o[COUNT]}` : o[NAME]).join(", ");
}

function doEquipmentMoney(char: PathbuilderCharacter) {
	const out = [];
	const core = char.toJSON();
	const containers = Object.entries(core.equipmentContainers ?? {});
	const hasEquipment = core.equipment.length > 0;
	const hasMoney = Object.keys(core.money).some(key => core.money[key as keyof TPathbuilderCharacterMoney]);
	if (hasEquipment || containers.length || hasMoney) {
		if (hasEquipment || containers.length) {
			const worn: string[] = [];
			const containerMap = new Map<string, string[]>();
			containers.forEach(([id]) => containerMap.set(id, []));
			const NAME = 0, COUNT = 1, CONTAINER = 2;
			core.equipment.forEach(item => {
				const label = item[COUNT] > 1 ? `${item[NAME]} x${item[COUNT]}` : item[NAME];
				const containerId = item[CONTAINER];
				if (containerId && containerMap.has(containerId)) {
					containerMap.get(containerId)?.push(label);
				}else {
					worn.push(label);
				}
			});
			out.push(`<b>Equipment</b> ${worn.join(", ")}`.trim());
			containers.forEach(([id, container]) => out.push(`- <b>${container.containerName}</b> ${containerMap.get(id)?.join(", ") ?? ""}`.trim()));
		}
		if (hasMoney) {
			out.push(`<b>Currency</b> ${moneyToHtml(core.money)}`);
		}
	}
	return out;
}

//#endregion

//#region weapons

function weaponToAttackStatMod(weapon: Weapon, strMod: number, dexMod: number): number {
	if (weapon.type === "Ranged") {
		return dexMod;
	}else {
		// Melee | Unarmed
		if (weapon.traits.includes("Finesse")) {
			return Math.max(strMod, dexMod);
		}
		return strMod;
	}
}

function weaponToDamageStrMod(weapon: Weapon, strMod: number): number {
	if (weapon.type === "Ranged") {
		if (weapon.traits.includes("Propulsive")) {
			return strMod < 0 ? strMod : Math.floor(strMod / 2);
		}
		if (weapon.traits.includes("Thrown")) {
			return strMod;
		}
		return 0;
	}
	// Melee | Unarmed
	return strMod;
}

function getWeaponDamageDie({ grade, str }: TPathbuilderCharacterWeapon): number {
	const value = grade?.trim() ? grade.trim().toLowerCase() as WeaponGrade : str?.trim().toLowerCase() as StrikingRune;
	switch(value) {
		// Pathfinder
		case "striking": return 2;
		case "greater striking": return 3;
		case "major striking": return 4;

		// Starfinder (commerical and tactical are both only 1 die)
		case "advanced": return 2;
		case "superior": return 2;
		case "elite": return 3;
		case "ultimate": return 3;
		case "paragon": return 4;

		// Both
		default: return 1;
	}
}

const WeaponDamageDieRegExp = /d\d+/;
function weaponToDamage(char: PathbuilderCharacter, weapon: TPathbuilderCharacterWeapon, weaponItem: Weapon): string {
	const modNumber =
		weaponToDamageStrMod(weaponItem, char.abilities.strMod)
		+ getWeaponSpecMod(char, weapon);
	const modString = modNumber ? toModifier(modNumber) : "";
	return weaponItem.damage?.replace("1d", `${getWeaponDamageDie(weapon)}d`)
		.replace(WeaponDamageDieRegExp, match => `${match}${modString}`)
		?? "";
}

function findWeaponIn(value: string): OrUndefined<Weapon> {
	const lower = value?.toLowerCase();
	if (lower) {
		const matches = repoFilter("Weapon", wpn => lower.includes(wpn.nameLower));
		const maxLength = matches.reduce((length, wpn) => Math.max(length, wpn.name.length), 0);
		const longest = matches.filter(wpn => wpn.name.length === maxLength);
		if (longest.length === 1) {
			return longest[0];
		}
	}
	return undefined;
}

function findWeapon(weapon: TPathbuilderCharacterWeapon): OrUndefined<Weapon> {
	return repoFind("Weapon", weapon.name) ?? findWeaponIn(weapon.display) ?? findWeaponIn(weapon.name);
}

function getWeaponSpecMod(char: PathbuilderCharacter, weapon: TPathbuilderCharacterWeapon): number {
	if (char.hasSpecial("Weapon Specialization")) {
		const prof = char.getProficiency(weapon.prof as TPathbuilderCharacterProficienciesKey, weapon.name);
		return prof?.modifier ?? 0;
	}
	return 0;
}

const XdRegExp = /\dd/;
/** Creates the XdY part of a weapon's damage. */
function getWeaponDamageDice(weapon: TPathbuilderCharacterWeapon): string {
	const dmgDieCount = getWeaponDamageDie(weapon);
	const dmgDieSize = weapon.die?.replace(XdRegExp, "d") ?? "d?";
	return `${dmgDieCount}${dmgDieSize}`;
}

const BludgeoningRegExp = /Bludgeoning/i;
const PiercingRegExp = /Piercing/i;
const SlashingRegExp = /Slashing/i;
const LeadingPlusMinusRegExp = /^\s*[\+\-]/;

/** Creates the weapon's damage DicePart of format "dice bonus type". */
function getWeaponDamageDicePart(weapon: TPathbuilderCharacterWeapon): string {
	const dmgDice = getWeaponDamageDice(weapon);
	const dmgBonus = weapon.damageBonus ? toModifier(weapon.damageBonus) : "";
	const dmgType = weapon.damageType ?? "";
	const extraDamage = weapon.extraDamage?.map(s => {
		if (BludgeoningRegExp.test(s)) {
			s = s.replace(BludgeoningRegExp, dmgType.includes("B") ? "" : "B");
		}
		if (PiercingRegExp.test(s)) {
			s = s.replace(PiercingRegExp, dmgType.includes("P") ? "" : "P");
		}
		if (SlashingRegExp.test(s)) {
			s = s.replace(SlashingRegExp, dmgType.includes("S") ? "" : "S");
		}
		if (!LeadingPlusMinusRegExp.test(s)) {
			s = `+${s}`;
		}
		return s;
	}).join(" ") ?? "";
	const damage = `${dmgDice} ${dmgBonus} ${dmgType} ${extraDamage}`;
	return cleanWhitespace(damage);
}

/** Get's the weapon's item bonus to attack from a potency crystal or weapon grade. */
function getWeaponAttackItemBonus(weapon: TPathbuilderCharacterWeapon): number {
	switch(weapon.grade) {
		case "commercial": return 0;
		case "tactical": return 1;
		case "advanced": return 1;
		case "superior": return 2;
		case "elite": return 2;
		case "ultimate": return 3;
		case "paragon": return 3;
		default: return weapon.pot || 0;
	}
}

function weaponToHtml(char: PathbuilderCharacter, weapon: TPathbuilderCharacterWeapon): string {
	if (weapon.dice) {
		return `<b>${weapon.name}</b> ${weapon.dice}`;
	}
	if (typeof(weapon.attack) === "number" && typeof(weapon.damageBonus) === "number") {
		const damage = getWeaponDamageDicePart(weapon);
		return `<b>${weapon.display}</b> ${toModifier(weapon.attack)} <b>Damage</b> ${damage}`;
	}
	const wpnItem = findWeapon(weapon);
	if (wpnItem) {
		const profMod = char.getProficiencyMod(weapon.prof as TPathbuilderCharacterProficienciesKey, weapon.name);
		const levelMod = char.getLevelMod(profMod);
		const mod = levelMod
			+ weaponToAttackStatMod(wpnItem, char.abilities.strMod, char.abilities.dexMod)
			+ char.getProficiencyMod(weapon.prof as TPathbuilderCharacterProficienciesKey, weapon.name)
			+ getWeaponAttackItemBonus(weapon);
		const dmg = weaponToDamage(char, weapon, wpnItem);
		return `<b>${wpnItem.type}</b> ${weapon.display} ${toModifier(mod)} <b>Damage</b> ${dmg}`;
	}else {
		/** @todo Figure out if type is melee/ranged */
		const type = "Custom";
		const profMod = char.getProficiencyMod(weapon.prof as TPathbuilderCharacterProficienciesKey);
		const levelMod = char.getLevelMod(profMod);
		const mod = levelMod
			+ profMod
			+ getWeaponAttackItemBonus(weapon);
		const dmg = getWeaponDamageDice(weapon);
		return `<b>${type}</b> ${weapon.display} ${toModifier(mod)} <b>Damage</b> ${dmg}; <i>Dex/Str/Spec mods not included</i>`;
	}
}

type WeaponMacroDiceArgs = { name:string; atkDice?:string; atkMod:number; dmg:string; dmgNote?:string; };

/** Reusable logic for weaponToMacro() */
function buildWeaponMacroDice({ name, atkDice, atkMod, dmg, dmgNote }: WeaponMacroDiceArgs): DiceMacroBase {
	const attack = `${atkDice ?? "1d20"} ${atkMod ? toModifier(atkMod) : ""} "${name}" {atkBonus:+0} {ac}`;
	const damage = `${dmg} {dmgBonus:+0} ${dmgNote ?? ""}`;
	const dice = cleanWhitespace(`[${attack}; ${damage}]`);
	return { name, dice };
}

function weaponToMacro(char: PathbuilderCharacter, weapon: TPathbuilderCharacterWeapon): DiceMacroBase {
	if (weapon.dice) {
		return { name:weapon.name, dice:weapon.dice };
	}

	const name = weapon.display;

	if (typeof(weapon.attack) === "number" && typeof(weapon.damageBonus) === "number") {
		const atkMod = weapon.attack;
		const dmg = getWeaponDamageDicePart(weapon);
		return buildWeaponMacroDice({ name, atkMod, dmg });
	}

	const wpnItem = findWeapon(weapon);
	if (wpnItem) {
		const profMod = char.getProficiencyMod(weapon.prof as TPathbuilderCharacterProficienciesKey, weapon.name);
		const levelMod = char.getLevelMod(profMod);
		const atkMod = levelMod
			+ weaponToAttackStatMod(wpnItem, char.abilities.strMod, char.abilities.dexMod)
			+ profMod
			+ getWeaponAttackItemBonus(weapon);
		const dmg = weaponToDamage(char, weapon, wpnItem);
		return buildWeaponMacroDice({ name, atkMod, dmg });

	}else {
		const profMod = char.getProficiencyMod(weapon.prof as TPathbuilderCharacterProficienciesKey);
		const levelMod = char.getLevelMod(profMod);
		const atkMod = levelMod
			+ profMod
			+ getWeaponAttackItemBonus(weapon);
		const dmg = getWeaponDamageDice(weapon);
		const dmgNote = "<i>Dex/Str/Spec mods may not be included</i>";
		return buildWeaponMacroDice({ name, atkMod, dmg, dmgNote });
	}
}

//#endregion

//#endregion

function eq<T, U>(a: T, b: U, matcher = false): boolean {
	if (matcher) {
		return StringMatcher.matches(String(a), String(b));
	}
	return String(a).toLowerCase() === String(b).toLowerCase();
}

export type TCharacterSectionType = "All" | "Armor" | "Attacks" | "Equipment" | "Feats" | "Formulas" | "Languages" | "Perception" | "Pets" | "Skills" | "Speed" | "Spells" | "SpellsKnown" | "Stats" | "Traits" | "Weapons";
export const CharacterSectionTypes: TCharacterSectionType[] = ["All", "Armor", "Attacks", "Equipment", "Feats", "Formulas", "Languages", "Perception", "Pets", "Skills", "Speed", "Spells", "SpellsKnown", "Stats", "Traits", "Weapons"];
export function getCharacterSections(view: Optional<TCharacterViewType>): TCharacterSectionType[] | null {
	switch(view) {
		case "All": return ["All"];
		case "Combat": return ["Traits", "Perception", "Languages", "Skills", "Weapons", "Armor", "Stats", "Speed", "Attacks"];
		case "Equipment": return ["Traits", "Perception", "Languages", "Skills", "Weapons", "Armor", "Equipment"];
		case "Feats": return ["Traits", "Perception", "Languages", "Skills", "Feats"];
		case "Formulas": return ["Traits", "Perception", "Languages", "Skills", "Formulas"];
		case "Pets": return ["Traits", "Perception", "Languages", "Skills", "Pets"];
		case "Spells": return ["Traits", "Perception", "Languages", "Skills", "Spells", "SpellsKnown"];
	}
	return null;
}

export type TCharacterViewType = "All" | "Combat" | "Equipment" | "Feats" | "Formulas" | "Pets" | "Spells";
export const CharacterViewTypes: TCharacterViewType[] = ["All", "Combat", "Equipment", "Feats", "Formulas", "Pets", "Spells"];

export type TPathbuilderCharacter = PathbuilderCharacterCore;

export class PathbuilderCharacter extends CharacterBase<PathbuilderCharacterCore, TCharacterSectionType, TCharacterViewType> implements IHasAbilities, IHasProficiencies, IHasSavingThrows {
	public get gameSystem(): "PF2e" | "SF2e" {
		/** @todo check a manually set value somewhere? */
		if (this.core.proficiencies.computers) return "SF2e";
		if (this.core.proficiencies.piloting) return "SF2e";
		const sfClasses = ["envoy", "mystic", "operative", "solarian", "soldier", "witchwarper", "mechanic", "technomancer"];
		if (sfClasses.includes(this.core.class.toLowerCase())) return "SF2e";
		if (sfClasses.includes(this.core.dualClass?.toLowerCase() ?? "")) return "SF2e";
		return "PF2e";
	}
	public importedFrom: "Pathbuilder" = "Pathbuilder";

	public get exportJsonId(): number | undefined { return this.core.exportJsonId; }
	public getMods(key: string, type: "Item" | "Potency" | "Untyped"): number {
		return this.core.mods?.[key]?.[`${type} Bonus`] ?? 0;
	}
	public createCheck(key: string): Check | undefined {
		if (SkillRegExps.perception.test(key)) {
			return Check.forSkill(this, Skill.findByName("Perception"));
		}

		const skill = Skill.findByName(key);
		if (skill) {
			return Check.forSkill(this, skill);
		}

		if (SavingThrows.isValidKey(key)) {
			return this.savingThrows.getCheck(key);
		}

		const lore = this.getLore(key);
		if (lore || SkillRegExps.lore.test(key)) {
			const isBardic = SkillRegExps.bardic.test(key);
			const isEsoteric = SkillRegExps.esoteric.test(key);
			const isLoremaster = SkillRegExps.loremaster.test(key);

			const checkAbil: AbilityAbbr = isEsoteric ? "Cha" : "Int";
			const check = lore ? Check.forSkill(this, Skill.forLore(lore[0], checkAbil)) : undefined;

			const bLore = this.getLore("Bardic");
			const bCheck = bLore ? Check.forSkill(this, Skill.forLore(bLore[0])) : undefined;
			if (bCheck && !isBardic) {
				bCheck.subject = `Bardic Lore (${capitalize(key.replace(SkillRegExps.loreG, ""))})`;
			}

			const eLore = this.getLore("Esoteric");
			const eCheck = eLore ? Check.forSkill(this, Skill.forLore(eLore[0], "Cha")) : undefined;
			if (eCheck && !isEsoteric) {
				eCheck.subject = `Esoteric Lore (${capitalize(key.replace(SkillRegExps.loreG, ""))})`;
			}

			const lLore = this.getLore("Loremaster");
			const lCheck = lLore ? Check.forSkill(this, Skill.forLore(lLore[0])) : undefined;
			if (lCheck && !isLoremaster) {
				lCheck.subject = `Loremaster Lore (${capitalize(key.replace(SkillRegExps.loreG, ""))})`;
			}

			if (bCheck && lCheck) {
				bCheck.addCircumstanceModifier("Loremaster", 1);
			}

			const loreMod = check?.modifier ?? 0;
			const loremasterMod = lCheck?.modifier ?? 0;
			const bardicMod = bCheck?.modifier ?? 0;
			const esotericMod = eCheck?.modifier ?? 0;

			const bestMod = Math.max(loreMod, loremasterMod, bardicMod, esotericMod);
			const best = [
				check,
				isLoremaster ? undefined : bCheck,
				isBardic ? undefined : lCheck,
				eCheck
			].find(check => check?.modifier === bestMod);
			return best ?? check;
		}

		if (Ability.isValid(key)) {
			return this.abilities.getCheck(key);
		}

		const keyLower = key.toLowerCase();
		const profKey = Object.keys(this.getCoreProficiencies()).find(profKey => keyLower === profKey.toLowerCase()) as TPathbuilderCharacterProficienciesKey;
		if (profKey) {
			const check = new Check(this, profKey);
			check.addProficiency(profKey);
			if (profKey === "classDC") {
				check.setAbility(Ability.findByName(this.core.keyability).name);
			}
			/** @todo take a long look at all other proficiencies to see how this needs to be expanded */
			return check;
		}

		return undefined;
	}

	/** By accessing proficiencies through this stat we can on the fly hack in custom stats, like "casting" */
	private getCoreProficiencies() {
		const { proficiencies } = this.core;
		const { castingArcane = 0, castingDivine = 0, castingOccult = 0, castingPrimal = 0 } = proficiencies;
		const casting = Math.max(castingArcane, castingDivine, castingOccult, castingPrimal);
		return { casting, ...proficiencies };
	}

	public getStat(key: string, keyLower = key.toLowerCase() as Lowercase<string>): StatResults<string | number, undefined> {
		// return value creator
		const ret = (casedKey = key, value: Optional<number | string> = undefined) => (
			{ isDefined:isDefined(value), key:casedKey, keyLower, value:value??undefined } as StatResults<string | number, undefined>
		);

		let prefix: GetStatPrefix | "arch" | "full" = "";
		let statLower = keyLower;
		if (keyLower.includes(".") && keyLower !== "hp.max") {
			const parts = keyLower.split(".");
			if (["dc", "ext", "label", "labeled", "mod", "p", "prof", "proficiency"].includes(parts[0])) {
				prefix = parts.shift() as GetStatPrefix;
				statLower = parts.join(".") as Lowercase<string>;
			}
			if (["arch", "full"].includes(parts[0]) && ["class", "dualclass"].includes(parts[1])) {
				prefix = parts.shift() as "arch" | "full";
				statLower = parts.join(".") as Lowercase<string>;
			}
		}

		// we don't want a prefix for many of the stats
		if (!prefix) {
			// special case for showing full ability score
			if (Ability.isValid(statLower) && statLower.length > 3) {
				const ability = Ability.findByName(statLower);
				return ret(ability.abbr, this.abilities[ability.abbrKey]);
			}

			switch(statLower) {
				case "ac":
					return ret("ac", this.core.acTotal?.acTotal);
				case "age":
					return ret("age", this.core.age);
				case "ancestry":
					return ret("ancestry", this.core.ancestry);
				case "activeexploration":
					return ret("activeExploration", this.getSheetValue("activeExploration"));
				case "background":
					return ret("background", this.core.background);
				case "class":
					return ret("class", this.core.class.split("(")[0].trim());
				case "classdc":
					return ret("classDC", this.createCheck(statLower)?.toStatString("dc"));
				case "deity":
					return ret("deity", this.core.deity);
				case "dualclass":
					return ret("dualClass", this.core.dualClass?.split("(")[0].trim());
				case "gender":
					return ret("gender", this.core.gender);
				case "heritage":
					return ret("heritage", this.core.heritage);
				case "initskill":
					return ret("initSkill", this.getInitSkill());
				case "keyability":
					return ret("keyability", this.core.keyability);
				case "languages":
					return ret("languages", this.core.languages?.join(", "));
				case "level":
					return ret("level", this.level);
				case "hp.max":
				case "maxhp":
					return ret("hp.max", this.maxHp);
				case "size":
					return ret("size", this.core.sizeName ?? SizeType[this.core.size ?? 2]);
				case "xp":
					return ret("xp", this.core.xp);
				case "upbs":
					return ret(statLower, this.core.money["upb"]);
				case "pp": case "gp": case "sp": case "cp": case "credits":
					return ret(statLower, this.core.money[statLower as keyof TPathbuilderCharacterMoney]);
				default:
					const check = this.createCheck(statLower);
					return ret(check?.subject ?? key, check?.toStatString());
			}
		}

		// now let's check stats that allow prefixes

		if (statLower === "class") {
			if (prefix === "full") {
				return ret("full.class", this.core.class);
			}
			if (prefix === "arch") {
				return ret("arch.class", this.core.class.split("(")[1]?.split(")")[0]);
			}
		}
		if (statLower === "dualclass") {
			if (prefix === "full") {
				return ret("full.dualClass", this.core.dualClass);
			}
			if (prefix === "arch") {
				return ret("arch.dualClass", this.core.dualClass?.split("(")[1]?.split(")")[0]);
			}
		}

		if (statLower === "ac" && prefix === "prof") {
			return ret(keyLower, this.core.acTotal?.acProfBonus);
		}

		if (statLower === "classdc") {
			return ret("classDC", this.createCheck(statLower)?.toStatString(prefix));
		}

		const check = this.createCheck(statLower);
		if (check) {
			return ret(`${prefix}.${check.subject}`, check.toStatString(prefix));
		}

		return ret();
	}

	public getInitSkill(): string {
		const activeExploration = this.getSheetValue("activeExploration");
		switch(activeExploration) {
			case "Avoid Notice": return "Stealth";
			case "Other": return this.getSheetValue("activeSkill") ?? "Perception";
			default: return "Perception";
		}
	}

	public constructor(core: TPathbuilderCharacter, flags: TPathbuilderCharacterCustomFlags = { }) {
		super(core);
		Object.keys(flags).forEach(key => {
			core[key as keyof TPathbuilderCharacterCustomFlags] = flags[key as keyof TPathbuilderCharacterCustomFlags];
		});

		this.abilities = new PbcAbilities(this);
		this.feats = this.core.feats ?? [];
		this.savingThrows = SavingThrows.for(this);
	}

	public getAttackMacros(): DiceMacroBase[] { return this.core.weapons?.map(weapon => weaponToMacro(this, weapon)) ?? []; }
	public getSpellMacros(): DiceMacroBase[] { return []; }

	//#region flags/has

	public hasFeat(value: string): boolean {
		return StringMatcher.matchesAny(value, this.core.feats.map(feat => feat[0]));
	}

	public hasSpecial(value: string): boolean {
		return StringMatcher.matchesAny(value, this.core.specials);
	}

	private _resilientBonus: number | undefined;
	public get resilientBonus(): number {
		if (this._resilientBonus === undefined) {
			if (this.core.armor.find(armor => eq(armor.res, "Major Resilient"))) {
				this._resilientBonus = 3;
			}else if (this.core.armor.find(armor => eq(armor.res, "Greater Resilient"))) {
				this._resilientBonus = 2;
			}else if (this.core.armor.find(armor => eq(armor.res, "Resilient"))) {
				this._resilientBonus = 1;
			}else {
				this._resilientBonus = 0;
			}
		}
		return this._resilientBonus;
	}
	//#endregion

	/** Implements IHasAbilities */
	public abilities: PbcAbilities;
	public feats: TPathbuilderCharacterFeat[];
	public savingThrows: SavingThrows;

	//#region level

	public get level(): number {
		return this.core.level;
	}

	public async setLevel(level: number, save: boolean): Promise<boolean> {
		if (level > 0 && level < 21 && level !== this.core.level) {
			this.core.level = level;
			if (save) {
				return this.save();
			}
			return true;
		}
		return false;
	}

	public async setMoney(money: TPathbuilderCharacterMoney, save: boolean): Promise<boolean> {
		const coreMoney = this.core.money ??= { };
		const coreString = moneyToJsonString(coreMoney);
		const moneyString = moneyToJsonString(money);
		if (coreString !== moneyString) {
			const keys = ["cp", "sp", "gp", "pp", "credits", "upbs"];
			keys.forEach(_key => {
				const key = _key === "upbs" ? "upb" : _key as keyof TPathbuilderCharacterMoney;
				coreMoney[key] = money[key] ?? coreMoney[key] ?? 0;
			});
			if (save) {
				return this.save();
			}
			return true;
		}
		return false;
	}

	/** If using the untrained penalty option of proficiency without level, you have a -2 when untrained instead of a 0. */
	public get untrainedProficiencyMod(): number {
		return this.core._untrainedPenalty === true ? -2 : 0;
	}

	/** If using the proficiency without level option, you don't use your level modifier on checks. */
	public get trainedLevelMod(): number {
		return this.core._proficiencyWithoutLevel === true ? 0 : this.level;
	}

	/**
	 * Returns the level mod, taking into account if the character is trained and applicable optional rules.
	 */
	public getLevelMod(profMod: number): number;
	public getLevelMod(trained: boolean): number;
	public getLevelMod(arg: boolean | number): number {
		const trained = typeof(arg) === "boolean" ? arg : arg > 0;
		return trained ? this.trainedLevelMod : 0;
	}

	//#endregion

	//#region IHasProficiencies

	public getProficiency(key: TPathbuilderCharacterProficienciesKey, specificKey?: string): Proficiency {
		const profMod = this.getProficiencyMod(key, specificKey);
		return profMod === this.untrainedProficiencyMod
			? Proficiency.findByName("U")
			: Proficiency.findByModifier(profMod) ?? Logger.package("@rsc-sage/core").debug({key,specificKey,profMod}) ?? Proficiency.findByName("U");
	}

	public getProficiencyMod(key: TPathbuilderCharacterProficienciesKey, specificKey?: string): ProficiencyType {
		const keys = Object.keys(this.getCoreProficiencies()) as TPathbuilderCharacterProficienciesKey[];
		const lower = key.toLowerCase();
		const found = keys.find(k => k.toLowerCase() === lower);
		if (found) {
			const keyMod = this.getCoreProficiencies()[found] ?? 0;
			const specificMod = specificKey ? this.getSpecificProficiencyMod(specificKey) : 0;
			const profMod = Math.max(keyMod, specificMod);
			return !profMod ? this.untrainedProficiencyMod : profMod;
		}
		const lore = this.getLore(key);
		if (lore) {
			const keyMod = lore[1];
			const specificMod = specificKey ? this.getSpecificProficiencyMod(specificKey) : 0;
			const profMod = Math.max(keyMod, specificMod);
			return !profMod ? this.untrainedProficiencyMod : profMod;
		}
		return this.untrainedProficiencyMod;
	}

	private getSpecificProficiencyMod(key: string): ProficiencyType {
		if (this.core?.specificProficiencies?.legendary?.includes(key)) {
			return ProficiencyType.Legendary;
		}
		if (this.core?.specificProficiencies?.master?.includes(key)) {
			return ProficiencyType.Master;
		}
		if (this.core?.specificProficiencies?.expert?.includes(key)) {
			return ProficiencyType.Expert;
		}
		if (this.core?.specificProficiencies?.trained?.includes(key)) {
			return ProficiencyType.Trained;
		}
		return ProficiencyType.Untrained;
	}

	//#endregion

	public get lores(): TPathbuilderCharacterLore[] {
		return this.core.lores ?? [];
	}

	public getLore(loreToFind: string): TPathbuilderCharacterLore | undefined {
		if (!loreToFind) {
			return undefined;
		}

		// we want to compare the clean lore name without spaces and lowercased
		const cleanLoreToFind = loreToFind.replace(SkillRegExps.loreG, "").replaceAll(" ", "").toLowerCase();

		const lore = this.lores.reduce((out, lore) => {
			// clean the lore name and lowercase it
			const cleanLoreName = lore[0].replace(SkillRegExps.loreG, "").toLowerCase();
			// compare without the spaces
			if (cleanLoreName.replaceAll(" ", "") === cleanLoreToFind) {
				// "formalize" the lore name by adding "Lore" after capitalized words
				const formalLoreName = capitalize(cleanLoreName, { splitOn:" " }) + " Lore";
				return [formalLoreName, lore[1]] as TPathbuilderCharacterLore;
			}
			return out;
		}, undefined as TPathbuilderCharacterLore | undefined);

		if (!lore) {
			return undefined;
		}

		const isLegendary = (skill: string) => this.getProficiencyMod(skill as TPathbuilderCharacterProficienciesKey) === ProficiencyType.Legendary;
		if (cleanLoreToFind.includes("bardic")) {
			lore[1] = isLegendary("Occultism") ? ProficiencyType.Expert : ProficiencyType.Trained;
		}else if (cleanLoreToFind.includes("loremaster")) {
			lore[1] = ["Arcana", "Occultism", "Religion", "Society"].some(isLegendary) ? ProficiencyType.Expert : ProficiencyType.Trained;
		}

		return lore;
	}

	public get perceptionMod(): number {
		const profMod = this.getProficiencyMod("perception");
		const levelMod = this.getLevelMod(profMod);
		return levelMod + profMod + this.abilities.wisMod;
	}

	public get perceptionSpecials(): string[] {
		return this.core.specials
			.filter((s, _, a) =>
			(s === "Low-Light Vision" && !a.includes("Darkvision"))
			|| s === "Darkvision"
			|| s.startsWith("Scent")
			|| s.startsWith("Echolocation")
			|| s.startsWith("Tremorsense")
			);
	}

	/** max hit points */
	public get maxHp(): number {
		const attributes = this.core.attributes;
		return attributes.ancestryhp + attributes.bonushp
			+ (attributes.classhp + attributes.bonushpPerLevel + this.abilities.conMod) * this.level;
	}

	/** max focus points */
	public get maxFp(): number {
		let focusPoints = this.core.focusPoints ?? 0;
		this.core.spellCasters.forEach(sc => focusPoints = Math.max(focusPoints, sc.focusPoints));
		return focusPoints;
	}

	//#region toHtml

	public toHtmlName(): string {
		const name = this.core.name;
		const klass = this.core.class;
		const dualClass = this.core.dualClass ? `/${this.core.dualClass}` : ``;
		const level = this.level;
		return `${name} - ${klass}${dualClass} ${level}`;
	}

	public toHtml(outputTypes: TCharacterSectionType[] = ["All"]): string {
		const html: string[] = [];

		push(`<b><u>${this.toHtmlName()}</u></b>`);

		if (includes(["All", "Traits"])) {
			push(`${bracketTraits(SizeType[this.core.size], this.core.ancestry, this.core.heritage ?? "")}`);
		}

		if (includes(["All", "Perception"])) {
			push(`<b>Perception</b> ${toHtmlPerception(this)}`);
		}

		if (includes(["All", "Languages"]) && this.core.languages.length) {
			push(`<b>Languages</b> ${this.core.languages.join(", ")}`);
		}

		if (includes(["All", "Skills"])) {
			push(`<b>Skills</b> ${skillsToHtml(this)}; <b>Lore</b> ${loreToHtml(this)}; <i>mods from gear excluded</i>`);
		}

		const weapons = includes(["All", "Weapons"]) && this.core.weapons.length;
		const armor = includes(["All", "Armor"]) && this.core.armor.length;
		if (weapons || armor) {
			push(`<b>Items</b> ${itemsToHtml(weapons ? this.core.weapons : [], armor ? this.core.armor : [])}`);
		}

		if (includes(["All", "Stats"])) {
			push();
			push(`${abilitiesToHtml(this)}`);
			push(`<b>AC</b> ${this.core.acTotal?.acTotal ?? "??"}; ${this.savingThrows.toHtml()}; <b>Class DC</b> ${this.getStat("classDC").value ?? "??"}`);
			const hitFocusPoints = [`<b>HP</b> ${this.maxHp}`];
			const maxFp = this.maxFp;
			if (maxFp) {
				hitFocusPoints.push(`<b>Focus Points</b> ${maxFp}`);
			}
			push(hitFocusPoints.join("; "));
		}

		if (includes(["All", "Speed"])) {
			push();
			push(`<b>Speed</b> ${calculateSpeed(this)} feet`);
		}

		if (includes(["All", "Attacks"]) && this.core.weapons.length) {
			push();
			this.core.weapons.map(weapon => weaponToHtml(this, weapon)).forEach(push);
		}

		if (includes(["All", "Spells"]) && this.core.spellCasters?.length) {
			push();
			this.core.spellCasters.map(spellCaster => spellCasterToHtml(this, spellCaster)).forEach(push);
			focusSpellsToHtml(this).forEach(push);
		}

		const preparedCasters = this.core.spellCasters?.filter(caster => caster?.spellcastingType === "prepared");
		if (includes(["All", "SpellsKnown"]) && preparedCasters?.length) {
			push();
			preparedCasters.map(preparedCaster => spellCasterToKnownHtml(preparedCaster)).forEach(push);
		}

		if (includes(["All", "Pets"]) && this.core.pets?.length) {
			push();
			doPets(this).forEach(push);
		}

		if (includes(["All", "Equipment"])) {
			const lines = doEquipmentMoney(this);
			if (lines.length) {
				push();
				lines.forEach(push);
			}
		}

		if (includes(["All", "Feats"]) && this.feats.length) {
			push();
			push(`<b>Feats</b> ${this.feats.map(mapFeat).join(", ")}`);
		}

		//#region formulas
		if (includes(["All", "Formulas"]) && this.core.formula?.length) {
			push();
			const one = this.core.formula.length === 1;
			this.core.formula.forEach(formulaType => {
				const type = formulaType.type !== "other" || one ? ` (${formulaType.type})` : ``;
				push(`<b>Formula Book${type}</b> ${formulaType.known.join(", ")}`);
			});
		}
		//#endregion

		return html.join("");

		function includes(types: TCharacterSectionType[]): boolean {
			return types.find(type => outputTypes.includes(type)) !== undefined;
		}
		function push(value?: string) {
			if (value || html.length > 1) {
				html.push(`${html.length ? "<br/>" : ""}${value ?? "---"}`);
			}
		}
	}

	public getValidSections<V extends string = TCharacterSectionType>(): V[] {
		const outputTypes: TCharacterSectionType[] = [
			"Traits",
			"Perception"
		];

		if (this.core.languages.length) {
			outputTypes.push("Languages");
		}

		outputTypes.push("Skills");

		if (this.core.weapons.length) {
			outputTypes.push("Weapons");
		}

		if (this.core.armor.length) {
			outputTypes.push("Armor");
		}

		outputTypes.push("Stats", "Speed");

		if (this.core.weapons.length) {
			outputTypes.push("Attacks");
		}

		if (this.core.spellCasters.length) {
			outputTypes.push("Spells");
		}

		if (this.core.spellCasters?.filter(caster => caster?.spellcastingType === "prepared").length) {
			outputTypes.push("SpellsKnown");
		}

		if (this.core.pets.length) {
			outputTypes.push("Pets");
		}

		//#region Equipment
		const hasEquipment = this.core.equipment.length > 0;
		const hasMoney = Object.keys(this.core.money).find(key => this.core.money[key as keyof TPathbuilderCharacterMoney]);
		if (hasEquipment || hasMoney) {
			outputTypes.push("Equipment");
		}
		//#endregion

		if (this.core.feats.length) {
			outputTypes.push("Feats");
		}

		if (this.core.formula.length) {
			outputTypes.push("Formulas");
		}

		return outputTypes as V[];
	}

	public getValidViews<V extends string = TCharacterViewType>(): V[] {
		const outputTypes: TCharacterViewType[] = [];

		if (this.core.weapons?.length) {
			outputTypes.push("Combat");
		}

		//#region Equipment
		const hasEquipment = this.core.equipment.length > 0;
		const hasMoney = Object.keys(this.core.money).find(key => this.core.money[key as keyof TPathbuilderCharacterMoney]);
		if (hasEquipment || hasMoney) {
			outputTypes.push("Equipment");
		}
		//#endregion

		if (this.core.feats?.length) {
			outputTypes.push("Feats");
		}

		if (this.core.formula?.length) {
			outputTypes.push("Formulas");
		}

		if (this.core.pets?.length) {
			outputTypes.push("Pets");
		}

		if (this.core.spellCasters?.length) {
			outputTypes.push("Spells");
		}

		return outputTypes as V[];
	}

	//#endregion

	//#region save/load

	/** Attempts to validate if the core for the give characterId exists. */
	public static async exists(characterId: string): Promise<boolean> {
		return await DataTable.characterImportExists("pb2e", characterId);
	}

	/** Fetches the character core for the given characterId and returns a HephaistosCharacterSF1e. */
	public static async loadCharacter(characterId: string): Promise<PathbuilderCharacter | undefined> {
		const core = await DataTable.readCharacterImport<TPathbuilderCharacter>("pb2e", characterId);
		return PathbuilderCharacter.from(core);
	}

	/** @deprecated all data loading should be async */
	public static loadCharacterSync(characterId: string): PathbuilderCharacter | undefined {
		const core = DataTable.readCharacterImportSync<TPathbuilderCharacter>("pb2e", characterId);
		return PathbuilderCharacter.from(core);
	}

	/**
	 * Convenience method for: `core ? new PathbuilderCharacter(core) : undefined`.
	 * @todo look into doing validation of the core to ensure app integrity.
	 */
	public static from(core: Optional<TPathbuilderCharacter>): PathbuilderCharacter | undefined {
		return core ? new PathbuilderCharacter(core) : undefined;
	}

	/** Saves the given imported character core. */
	public static async saveCharacter(character: TPathbuilderCharacter | PathbuilderCharacter): Promise<boolean> {
		return await DataTable.writeCharacterImport("pb2e", character);
	}

	/** Saves the current imported character. */
	public async save(): Promise<boolean> {
		return PathbuilderCharacter.saveCharacter(this);
	}

	//#endregion
}
