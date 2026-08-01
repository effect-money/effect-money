import { Result } from "effect"
import {
  Allocation,
  Currency,
  ExchangeRate,
  Format,
  Money,
  MoneyFraction,
  Rational,
  Rounding,
} from "effect-money"

const EUR = Currency.makeUnsafe({
  code: "EUR",
  minorPerMajor: 100n,
  displayDigits: 2,
} as const)

const USD = Currency.makeUnsafe({
  code: "USD",
  minorPerMajor: 100n,
  displayDigits: 2,
} as const)

const fare = Result.getOrThrow(Money.fromMajorString(EUR, "1299.95"))
const fees = Money.fromMinorUnits(EUR, 18_432n)
const subtotal = Money.add(fare, fees)

const exactCommission = Money.multiply(subtotal, Rational.makeUnsafe(175n, 10_000n))
const commission = MoneyFraction.quantize(
  exactCommission,
  Rounding.currencyMinorUnit(Rounding.halfEven),
)

const shares = Result.getOrThrow(Allocation.allocate(subtotal, [1n, 1n, 1n]))

const eurToUsd = ExchangeRate.makeUnsafe({
  from: EUR,
  to: USD,
  rate: Rational.makeUnsafe(11n, 10n),
})
const exactDollars = ExchangeRate.convertExact(eurToUsd, subtotal)
const dollars = MoneyFraction.quantize(exactDollars, Rounding.currencyMinorUnit(Rounding.halfEven))

const display = Result.getOrThrow(Format.intl(dollars, "en-US", { currencyDisplay: "code" }))

void commission
void shares
void display
