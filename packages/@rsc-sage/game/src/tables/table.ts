import { toUniqueDefined } from "@rsc-utils/collection-utils";
import { cloneJson } from "@rsc-utils/json-utils";
import { rollDie } from "@rsc-utils/random-utils";
import type { Optional, OrUndefined } from "@rsc-utils/type-utils";
import type { TDice } from "../dice/dice/Dice.js";
import { DiceGroup } from "../dice/dice/DiceGroup.js";

const allTables: { [key: string]: Table<TableItem> } = {};

/** Base data object for rolling on tables. */
export type RollableTable = {
	/** the items that make up the table */
	items: RollableTableItem[];
	/** a unique identifier, such as: "Table 1-1" */
	name: string;
	/** the unique identifier of the table to roll next */
	next?: string;
}

/**
 * This table represents rolling on RPG tables, such as treasure or weather tables.
 * Table.name is a unique identifier, such as: "Table 1-1".
 * Table.next is the Table.name to roll on after rolling on this table.
 * Each item represents an entry in the table.
 */
export class Table<TI extends TableItem> implements RollableTable {
	public items: TI[];
	public name: string;
	public next?: string;

	public constructor(table: RollableTable);
	public constructor(name: string, items: TI[]);
	public constructor(name: string, items: TI[], next: Optional<string>);
	public constructor(tableOrName: string | RollableTable, items?: TI[], next?: Optional<string>) {
		if (typeof(tableOrName) === "string") {
			this.name = tableOrName;
			this.items = items ?? [];
			this.next = next ?? undefined;
		}else {
			this.name = tableOrName.name;
			this.items = tableOrName.items?.map(this.createTableItem) ?? [];
			this.next = tableOrName.next;
		}
		if (allTables[this.name]) {
			throw new Error(`Table "${this.name}" is already registered.`);
		}
		allTables[this.name] = this;
	}

	protected createTableItem(tableItem: RollableTableItem): TI {
		return new TableItem(tableItem) as TI;
	}
	protected createTableResults(count: number): TableResults<TI> {
		return new TableResults(this, count);
	}
	createTableResultsItem(value: number): TableResultsItem<TI> {
		return new TableResultsItem<TI>(this, value);
	}

	public clone(newName?: string): Table<TI> {
		return new (this.constructor as typeof Table<TI>)(newName ?? `${this.name} (clone)`, cloneJson(this.items), this.next);
	}
	public getItemByValue(value: number): OrUndefined<TI> {
		if (value < 1) {
			return undefined;
		}
		let spread: number = 1;
		return this.items.find(item => {
				spread += item.spread;
			return value < spread;
		});
	}
	public getTotalSpread(): number {
		return this.items.reduce((sum, item) => sum + item.spread, 0);
	}
	public roll(count = 1): TableResults<TI> {
		return this.createTableResults(count);
	}
	public toString(): string{
		return `[object rpg.Table(${this.name})]`;
	}

	public static getByName(name: string): OrUndefined<Table<TableItem>>;
	public static getByName<T extends Table<TableItem>>(name: string): OrUndefined<T>;
	public static getByName<T extends Table<TableItem>>(name: string): OrUndefined<T> {
		return allTables[name] as T;
	}

	public static rollByName(name: string): OrUndefined<TableResults<TableItem>>;
	public static rollByName<T extends TableResults<TableItem>>(name: string): OrUndefined<T>;
	public static rollByName<T extends TableResults<TableItem>>(name: string): OrUndefined<T> {
		return allTables[name]?.roll() as T;
	}

	public static unregister(name: string): void {
		delete allTables[name];
	}
}

/** Base table item data object for rolling on tables. */
export type RollableTableItem = {
	/** highest number you can roll and get this result, paired with `low`, cannot be set if `spread` is set */
	high: number;
	label?: string;
	/** lowest number you can roll and get this result, paired with `high`, cannot be set if `spread` is set */
	low: number;
	next?: string;
	nextDice?: string;
	nextTimes?: string;
	/** represents the portion of total possible roll values that can get this result; "1-2" is a spread of 2; "2-4" is a spread of 3 */
	spread: number;
	text?: string;
	/** is this a unique result, only allowed once */
	unique: boolean;
}

/**
 * This item populate rollable RPG tables.
 * They can be combined to indicate what results are rolled as well as which table to roll on next.
 */
export class TableItem implements RollableTableItem {
	public high: number = 0;
	public label?: string;
	public low: number = 0;
	public next?: string;
	public nextDice?: string;
	public nextTimes?: string;
	public spread: number = 0;
	public text?: string;
	public unique: boolean = false;

	public constructor();
	public constructor(tableItem: RollableTableItem);
	public constructor(spread: number, label?: string, text?: string);
	public constructor(tableItemOrSpread?: number | RollableTableItem, label?: string, text?: string) {
		if (typeof(tableItemOrSpread) === "number") {
			this.spread = tableItemOrSpread;
			this.label = label ?? undefined;
			this.text = text ?? undefined;
		}else if (tableItemOrSpread) {
			this.label = tableItemOrSpread.label;
			this.next = tableItemOrSpread.next;
			this.nextDice = tableItemOrSpread.nextDice;
			this.nextTimes = tableItemOrSpread.nextTimes;
			this.text = tableItemOrSpread.text;
			this.high = tableItemOrSpread.high ?? 0;
			this.low = tableItemOrSpread.low ?? 0;
			this.spread = tableItemOrSpread.spread ?? 0;
			this.unique = tableItemOrSpread.unique ?? false;
			if (!Number.isSafeInteger(this.high) || this.high < 1) {
				this.high = 0;
			}
			if (!Number.isSafeInteger(this.low) || this.low < 1) {
				this.low = 0;
			}
			const high = Math.max(this.high, this.low);
			this.low = Math.min(this.high, this.low);
			this.high = high;
		}
		if (!Number.isSafeInteger(this.spread) || this.spread < 1) {
			this.spread = 0;
		}
		if (this.spread === 0) {
			this.spread = 1 + this.high - this.low;
		}
	}

	public clone(): TableItem {
		return new TableItem(this.spread, this.label, this.text);
	}
	public toString(): string {
		const spread = this.spread,
			numbers = this.high > 0 ? `(${this.low}-${this.high})` : ``,
			label = this.label;
		return `${spread} ${numbers} ${label}`;
	}
}

/** Parsed content that helps navigate between tables. */
export type NextTableInfoItem = {
	tableName: string;
	dice: TDice;
	times: number;
	descriptor?: string;
}

function subtractSecondValue(table: NextTableInfo, neg: boolean): void {
	// Some Items say: 1d4 items, 1d3-1 of which are blah. so you subtract the values and roll on two tables
	const second = table.items[1]!;
	if ((table.items.length === 2) && neg) {
		table.items[0]!.times -= second.times;
	}
}

export class NextTableInfo {
	public items: NextTableInfoItem[] = [];

	public constructor(targets: string);
	public constructor(targets: string, dice: Optional<string>);
	public constructor(targets: string, dice: Optional<string>, times: Optional<string>);
	public constructor(targetString: string, diceString?: Optional<string>, timesString?: Optional<string>) {
		const targetsArray = targetString.split("|") as [string],
			diceArray = (diceString ?? "").split("|") as [string],
			timesArray = (timesString ?? "").split("|");

		let neg = false;
		let target: string, dice: string, times: string;
		let parts: [string, string | undefined], desc: Optional<string>;
		const count: number = Math.max(targetsArray.length, diceArray.length, timesArray.length);
		for (let index = count - 1; index >= 0; index--) {
			target = targetsArray[index] || targetsArray[0];
			dice = diceArray[index] || diceArray[0];
			times = timesArray[index] || timesArray[0] || "1";
			neg = times.startsWith("-");
			if (neg) {
				times = times.slice(1);
			}

			parts = target.split("(") as [string, string | undefined];
			target = parts[0].trim();
			desc = parts.length > 1 ? parts[1]!.split(")")[0]!.trim() : undefined;

			const parsedDice = DiceGroup.parse(dice)?.children[0]!;
			this.items[index] = {
				tableName: target,
				dice: parsedDice,
				times: parsedDice.roll().total,
				descriptor: desc
			};
		}

		// Some Items say: 1d4 items, 1d3-1 of which are blah. so you subtract the values and roll on two tables
		subtractSecondValue(this, neg);
	}

	public roll<TRI extends TableResultsItem<TableItem>>(): TRI[] {
		const nextItems = this.items,
			items: TRI[] = [];
		let nextItem: NextTableInfoItem,
			nextTable: Table<TableItem>,
			nextResults: TRI,
			itemIndex = 0,
			spread: number,
			value: number;

		for (let index = nextItems.length - 1; index >= 0; index--) {
			nextItem = nextItems[index]!;
			//TODO: Nest the Times roll as a special table to show what was rolled on it
			nextTable = allTables[nextItem.tableName];
			if (!nextTable) {
				throw new Error(`Table "${nextItem.tableName}" is not registered.`);
			}
			spread = nextTable.getTotalSpread();
			for (let loopIndex = nextItem.times; loopIndex > 0; loopIndex--) {
				value = rollDie(spread);
				nextResults = <TRI>nextTable.createTableResultsItem(value);
				nextResults.descriptor = nextItem.descriptor;
				items[itemIndex++] = nextResults;
			}
		}
		return items;
	}

}

/** The results of rolling on a rollable RPG table. */
export class TableResults<TI extends TableItem> {
	public items: TableResultsItem<TI>[] = [];
	public rolls: number;
	public table: Table<TI>;

	public constructor(table: Table<TI>, rolls: number) {
		this.rolls = rolls;
		this.table = table;

		const totalSpread: number = table.getTotalSpread(),
			items = this.items;
		let value: number;
		for (let counter = rolls; counter > 0; counter--) {
			value = rollDie(totalSpread);
			items[counter - 1] = table.createTableResultsItem(value);
		}
	}
	public toString(): string {
		return `[object TableResults(${this.items.length})]`;
	}
}

/** A single result item from rolling on a rollable RPG table. */
export class TableResultsItem<TI extends TableItem> {
	public descriptor?: string;
	public item?: TI;
	public items: TableResultsItem<TI>[] = [];

	public constructor(public table: Table<TI>, public value: number) {
		const item = this.item = table.getItemByValue(this.value),
			nextString = item?.next;

		let nextInfo: NextTableInfo;
		if (nextString !== undefined) {
			nextInfo = new NextTableInfo(nextString, item?.nextDice, item?.nextTimes);
			let hasDuplicates: boolean = false,
				allLabels: string[],
				itemCount: number,
				tries = 0;
			do {
				this.items = nextInfo.roll<TableResultsItem<TI>>();
				itemCount = 1 + this.items.length;
				allLabels = this.getUniqueLabels();
				hasDuplicates = itemCount !== allLabels.length;
				tries++;
				if (tries > 10) {
					break;
				}
			} while (hasDuplicates);
		}

		const next = table.next;
		if (next?.trim()) {
			nextInfo = new NextTableInfo(next);
			const nextItems = nextInfo.roll<TableResultsItem<TI>>();
			this.items = this.items.concat((nextItems));
		}
	}

	public getUniqueLabels(): string[] {
		let labels: OrUndefined<string>[] = [this.item?.label];
		const items = this.items ?? [];
		for (let itemIndex = items.length - 1; itemIndex >= 0; itemIndex--) {
			labels = labels.concat(items[itemIndex]!.getUniqueLabels());
		}
		return labels.filter(toUniqueDefined);
	}
	public toHtmlString(tabLevel: number): string {
		let html = "<div class='Result'><table><tr>";

		for (let tabIndex = tabLevel - 1; tabIndex >= 0; tabIndex--) {
			html += `<td class='Tab'>${tabIndex > 0 ? "" : "&#8627;"}</td>`;
		}

		const descriptor = this.descriptor ? `<br/>(${this.descriptor})` : ``;
		html += `<td class='Label'>${this.table.name}${descriptor}</td>`;
		// TODO: why was this here? html += "<td class='Value'>(" + this.Value + ")</td>";

		const item = this.item;
		// check that the item exists
		if (item) {
			html += "<td class='Text'>" + item.label;
			if (item.text) {
				html += "<br/>" + item.text;
			}
			html += "</td>";
		}else {
			// kick out a missing result
			html += "<td class='Text'>Item Missing!</td>";
		}

		html += "</tr></table></div>";

		if (this.items.length > 0) {
			const newTabLevel = tabLevel + 1;
			html += this.items.map(child => child.toHtmlString(newTabLevel)).join("");
		}
		return html;
	}
	public toString(): string {
		const itemLabel = this.item?.label ?? "";
		const additionalItems = this.items.length;
		const hasAdditionalItems = additionalItems > 0;
		const additionalItemsText = hasAdditionalItems ? `${itemLabel ? " " : ""}(+${additionalItems})` : "";
		return `${this.value}: ${itemLabel}${additionalItemsText}`;
	}
}
