import type { GameSystemCode } from "@rsc-sage/data";
import type { AnyCurrency, Currency, CurrencyConstructor, CurrencyCore, CurrencyData } from "../Currency.js";

export function convertCurrency<
	GameSystem extends GameSystemCode,
	DenomKeys extends string,
	Core extends CurrencyCore<GameSystem, DenomKeys> = CurrencyCore<GameSystem, DenomKeys>,
	CurrClass extends Currency<GameSystem, DenomKeys, Core> = Currency<GameSystem, DenomKeys, Core>,
	CurrConstructor extends CurrencyConstructor<CurrClass, DenomKeys> = CurrencyConstructor<CurrClass, DenomKeys>
>(from: AnyCurrency | undefined, target: CurrConstructor): CurrClass {
	// no value to convert
	if (!from) {
		return new target();
	}

	// same currency can be cloned
	if (from.gameSystem === target.GameSystem) {
		return from.clone() as CurrClass;
	}

	const fromData = (from.constructor as unknown as { CurrencyData?: CurrencyData }).CurrencyData;
	const toData = target.CurrencyData;

	// find the rate `from`'s data declares going from -> target; if absent, infer it by inverting
	// the reverse rate (target -> from) declared in `to`'s data, so one direction is enough
	let exchangeRate = fromData?.exchangeRates.find(rate => rate.from.system === from.gameSystem && rate.to.system === target.GameSystem);
	if (!exchangeRate) {
		const reverse = toData.exchangeRates.find(rate => rate.from.system === target.GameSystem && rate.to.system === from.gameSystem);
		if (reverse) {
			exchangeRate = { from: reverse.to, to: reverse.from };
		}
	}

	// if we don't have an exchange rate, nothing to convert
	if (!exchangeRate) {
		return new target();
	}

	// a missing value is 1; express the source total in the rate's from denomination
	// (toValue falls back to that system's value-1 denomination when denom is omitted)
	const fromValue = exchangeRate.from.value ?? 1;
	const toValue = exchangeRate.to.value ?? 1;
	const sourceAmount = from.toValue(exchangeRate.from.denom);

	// apply the declared equivalence: fromValue x from.denom == toValue x to.denom
	const targetAmount = sourceAmount * (toValue / fromValue);

	// build the target currency in the rate's to denomination, or its default when denom is omitted
	const toDenom = exchangeRate.to.denom;
	return target.parse(toDenom ? `${targetAmount} ${toDenom}` : targetAmount);
}