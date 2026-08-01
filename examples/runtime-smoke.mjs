import * as Allocation from "../dist/Allocation.js"
import * as Currency from "../dist/Currency.js"
import * as CurrencyRegistry from "../dist/CurrencyRegistry.js"
import * as ExchangeRate from "../dist/ExchangeRate.js"
import * as Format from "../dist/Format.js"
import * as FxRates from "../dist/FxRates.js"
import * as Money from "../dist/Money.js"
import * as MoneyFraction from "../dist/MoneyFraction.js"
import * as Rational from "../dist/Rational.js"
import * as Rounding from "../dist/Rounding.js"
import * as Testing from "../dist/testing/index.js"

const EUR = Currency.makeUnsafe({ code: "EUR", minorPerMajor: 100n, displayDigits: 2 })
const value = Money.make(EUR, 1234n)

if (Format.toMajorString(value) !== "12.34") {
  throw new Error("runtime smoke test failed")
}

void Allocation
void CurrencyRegistry
void ExchangeRate
void FxRates
void MoneyFraction
void Rational
void Rounding
void Testing
