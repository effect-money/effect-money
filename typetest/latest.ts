import type * as Schema from "effect/Schema"
import * as Allocation from "../src/Allocation.ts"
import * as Currency from "../src/Currency.ts"
import * as ExchangeRate from "../src/ExchangeRate.ts"
import * as Money from "../src/Money.ts"
import * as MoneyFraction from "../src/MoneyFraction.ts"
import * as Rational from "../src/Rational.ts"
import * as Rounding from "../src/Rounding.ts"

const EUR = Currency.makeUnsafe({ code: "EUR", minorPerMajor: 100n, displayDigits: 2 } as const)
const USD = Currency.makeUnsafe({ code: "USD", minorPerMajor: 100n, displayDigits: 2 } as const)
const conflictingEUR = Currency.makeUnsafe({
  code: "EUR",
  minorPerMajor: 10n,
  displayDigits: 1,
} as const)
const JPY = Currency.makeUnsafe({ code: "JPY", minorPerMajor: 1n, displayDigits: 0 } as const)

const euros = Money.make(EUR, 1n)
const dollars = Money.make(USD, 1n)
const conflictingEuros = Money.make(conflictingEUR, 1n)

Money.add(euros, euros)

const uncertainLeft: typeof euros | typeof dollars = Math.random() > 0.5 ? euros : dollars
const uncertainRight: typeof euros | typeof dollars = Math.random() > 0.5 ? euros : dollars

// @ts-expect-error Different currency codes are not addable.
Money.add(euros, dollars)

// @ts-expect-error Conflicting definitions with the same code are not addable.
Money.add(euros, conflictingEuros)

// @ts-expect-error Independently selected currency unions cannot bypass invariance.
Money.add(uncertainLeft, uncertainRight)

// @ts-expect-error A mixed tuple cannot infer an unsafe union currency.
Money.sumNonEmpty([euros, dollars])

const eurUsd = ExchangeRate.makeUnsafe({ from: EUR, to: USD, rate: Rational.one })
const usdJpy = ExchangeRate.makeUnsafe({ from: USD, to: JPY, rate: Rational.one })
const eurJpy = ExchangeRate.compose(eurUsd, usdJpy)
const exact: MoneyFraction.MoneyFraction<typeof USD> = ExchangeRate.convertExact(eurUsd, euros)
const settled: Money.Money<typeof USD> = MoneyFraction.quantize(
  exact,
  Rounding.currencyMinorUnit(Rounding.halfEven),
)
const allocation: import("effect/Result").Result<
  readonly [Money.Money<typeof EUR>, ...Array<Money.Money<typeof EUR>>],
  Allocation.AllocationError
> = Allocation.allocate(euros, [1n, 1n])
const fixedSchema: Schema.Schema<Money.Money<typeof EUR>> = Money.MoneyFromStruct(EUR)

void eurJpy
void settled
void allocation
void fixedSchema

// @ts-expect-error The rate begins in EUR, so USD money cannot be converted.
ExchangeRate.convertExact(eurUsd, dollars)

// @ts-expect-error USD -> JPY cannot be followed by EUR -> USD.
ExchangeRate.compose(usdJpy, eurUsd)
