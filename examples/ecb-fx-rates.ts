import { DateTime, Effect } from "effect"
import { FetchHttpClient } from "effect/unstable/http"
import {
  Currency,
  ExchangeRate,
  Format,
  FxRates,
  Money,
  MoneyFraction,
  Rational,
  Rounding,
} from "effect-money"

import { layerEcbPair } from "./ecb-provider.ts"

const EUR = Currency.makeUnsafe({ code: "EUR", minorPerMajor: 100n, displayDigits: 2 } as const)
const USD = Currency.makeUnsafe({ code: "USD", minorPerMajor: 100n, displayDigits: 2 } as const)

const program = Effect.gen(function* () {
  const rates = yield* FxRates.FxRates
  const evidence = yield* rates.quote(EUR, USD)
  const euros = Money.make(EUR, 10_000n)
  const dollars = MoneyFraction.quantize(
    ExchangeRate.convertExact(evidence.rate, euros),
    Rounding.currencyMinorUnit(Rounding.halfEven),
  )
  return {
    rate: Rational.toStruct(evidence.rate.rate),
    observedAt: DateTime.formatIso(evidence.observedAt),
    source: evidence.source,
    dollars: Format.toMajorString(dollars),
  }
}).pipe(Effect.provide(layerEcbPair(EUR, USD)), Effect.provide(FetchHttpClient.layer))

console.log(await Effect.runPromise(program))
