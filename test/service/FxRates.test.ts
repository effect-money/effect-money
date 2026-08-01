import { expect, it } from "@effect/vitest"
import * as DateTime from "effect/DateTime"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import * as TestClock from "effect/testing/TestClock"

import * as Currency from "../../src/Currency.ts"
import * as ExchangeRate from "../../src/ExchangeRate.ts"
import * as FxRates from "../../src/FxRates.ts"
import * as Rational from "../../src/Rational.ts"

const EUR = Currency.makeUnsafe({ code: "EUR", minorPerMajor: 100n, displayDigits: 2 } as const)
const USD = Currency.makeUnsafe({ code: "USD", minorPerMajor: 100n, displayDigits: 2 } as const)
const observedAt = DateTime.makeUnsafe("2026-08-01T12:00:00Z")
const quote = ExchangeRate.quote({
  rate: ExchangeRate.makeUnsafe({ from: EUR, to: USD, rate: Rational.makeUnsafe(11n, 10n) }),
  observedAt,
  source: "test-table",
  kind: "mid",
})

it.effect("looks up exact pairs without hidden inversion", () =>
  Effect.gen(function* () {
    yield* TestClock.setTime(DateTime.toEpochMillis(DateTime.makeUnsafe("2026-08-02T00:00:00Z")))
    const rates = yield* FxRates.FxRates
    const found = yield* rates.quote(EUR, USD)
    expect(found).toBe(quote)
    const reverse = yield* Effect.result(rates.quote(USD, EUR))
    expect(reverse["_tag"]).toBe("Failure")
  }).pipe(Effect.provide(FxRates.layerConstant(quote))),
)

it.effect("supports opt-in exact inversion", () =>
  Effect.gen(function* () {
    yield* TestClock.setTime(DateTime.toEpochMillis(DateTime.makeUnsafe("2026-08-02T00:00:00Z")))
    const rates = yield* FxRates.FxRates
    const reverse = yield* rates.quote(USD, EUR)
    expect(reverse.rate.rate).toEqual(Rational.makeUnsafe(10n, 11n))
    expect(reverse.source).toBe("test-table")
  }).pipe(Effect.provide(FxRates.layerConstant(quote, { automaticInversion: true }))),
)

it.effect("rejects stale evidence relative to an explicit requested time", () =>
  Effect.gen(function* () {
    const rates = yield* FxRates.FxRates
    const result = yield* Effect.result(
      rates.quote(EUR, USD, {
        at: DateTime.makeUnsafe("2026-08-01T14:00:00Z"),
        maximumAge: Duration.hours(1),
      }),
    )
    expect(result["_tag"]).toBe("Failure")
    if (result["_tag"] === "Failure") expect(result.failure["_tag"]).toBe("StaleRate")
  }).pipe(Effect.provide(FxRates.layerConstant(quote))),
)

it.effect("uses Effect's clock when no requested time is supplied", () =>
  Effect.gen(function* () {
    yield* TestClock.setTime(DateTime.toEpochMillis(DateTime.makeUnsafe("2026-08-01T14:00:00Z")))
    const rates = yield* FxRates.FxRates
    const result = yield* Effect.result(rates.quote(EUR, USD, { maximumAge: Duration.hours(1) }))
    expect(result["_tag"]).toBe("Failure")
    if (result["_tag"] === "Failure") expect(result.failure["_tag"]).toBe("StaleRate")
  }).pipe(Effect.provide(FxRates.layerConstant(quote))),
)
