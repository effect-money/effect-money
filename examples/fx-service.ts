import { DateTime, Effect } from "effect"
import {
  Currency,
  ExchangeRate,
  FxRates,
  Money,
  MoneyFraction,
  Rational,
  Rounding,
} from "effect-money"

const EUR = Currency.makeUnsafe({ code: "EUR", minorPerMajor: 100n, displayDigits: 2 } as const)
const USD = Currency.makeUnsafe({ code: "USD", minorPerMajor: 100n, displayDigits: 2 } as const)
const subtotal = Money.make(EUR, 148_427n)
const rate = ExchangeRate.makeUnsafe({
  from: EUR,
  to: USD,
  rate: Rational.makeUnsafe(11n, 10n),
})
const quote = ExchangeRate.quote({
  rate,
  observedAt: DateTime.makeUnsafe("2026-08-01T12:00:00Z"),
  source: "example-table",
  kind: "mid",
})

export const program = Effect.gen(function* () {
  const rates = yield* FxRates.FxRates
  const evidence = yield* rates.quote(EUR, USD)
  return MoneyFraction.quantize(
    ExchangeRate.convertExact(evidence.rate, subtotal),
    Rounding.currencyMinorUnit(Rounding.halfEven),
  )
}).pipe(Effect.provide(FxRates.layerConstant(quote)))
