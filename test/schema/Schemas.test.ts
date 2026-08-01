import { describe, expect, it } from "@effect/vitest"
import * as DateTime from "effect/DateTime"
import * as Equal from "effect/Equal"
import * as Result from "effect/Result"
import * as Schema from "effect/Schema"

import * as Currency from "../../src/Currency.ts"
import * as CurrencyRegistry from "../../src/CurrencyRegistry.ts"
import * as ExchangeRate from "../../src/ExchangeRate.ts"
import * as Money from "../../src/Money.ts"
import * as MoneyFraction from "../../src/MoneyFraction.ts"
import * as Rational from "../../src/Rational.ts"

const EUR = Currency.makeUnsafe({ code: "EUR", minorPerMajor: 100n, displayDigits: 2 } as const)
const USD = Currency.makeUnsafe({ code: "USD", minorPerMajor: 100n, displayDigits: 2 } as const)

describe("canonical schemas", () => {
  it("round-trips complete currency definitions", () => {
    const encoded = Schema.encodeSync(Currency.CurrencyFromStruct)(EUR)
    expect(encoded).toEqual({ code: "EUR", minorPerMajor: "100", displayDigits: 2 })
    expect(Equal.equals(Schema.decodeUnknownSync(Currency.CurrencyFromStruct)(encoded), EUR)).toBe(
      true,
    )
    expect(() =>
      Schema.decodeUnknownSync(Currency.CurrencyFromStruct)({
        code: "EUR",
        minorPerMajor: 100,
        displayDigits: 2,
      }),
    ).toThrow()
  })

  it("round-trips fixed money with JSON-safe strings", () => {
    const schema = Money.MoneyFromStruct(EUR)
    const value = Money.make(EUR, 129995n)
    const encoded = Schema.encodeSync(schema)(value)
    expect(encoded).toEqual({ currency: "EUR", amount: "129995" })
    expect(Equal.equals(Schema.decodeUnknownSync(schema)(encoded), value)).toBe(true)
    expect(() => Schema.decodeUnknownSync(schema)({ currency: "USD", amount: "129995" })).toThrow()
    expect(() => Schema.decodeUnknownSync(schema)({ currency: "EUR", amount: 129995 })).toThrow()
  })

  it("decodes dynamic money only through its supplied registry", () => {
    const registry = Result.getOrThrow(CurrencyRegistry.make([EUR, USD] as const))
    const schema = Money.MoneyFromDynamicStruct(registry)
    const decoded = Schema.decodeUnknownSync(schema)({ currency: "USD", amount: "42" })
    expect(decoded.currency).toBe(USD)
    expect(decoded.minorUnits).toBe(42n)
    expect(() => Schema.decodeUnknownSync(schema)({ currency: "GBP", amount: "42" })).toThrow()
    const unknown = Money.fromDynamicStruct(registry, { currency: "GBP", amount: "42" })
    expect(Result.isFailure(unknown) && unknown.failure["_tag"]).toBe("UnknownCurrency")
  })

  it("round-trips exact money fractions", () => {
    const schema = MoneyFraction.MoneyFractionFromStruct(EUR)
    const value = MoneyFraction.make(EUR, Rational.makeUnsafe(10n, 3n))
    expect(Schema.encodeSync(schema)(value)).toEqual({
      currency: "EUR",
      numerator: "10",
      denominator: "3",
    })
    expect(
      Equal.equals(Schema.decodeUnknownSync(schema)(Schema.encodeSync(schema)(value)), value),
    ).toBe(true)
  })

  it("round-trips directed rates and quotes", () => {
    const rate = ExchangeRate.makeUnsafe({
      from: EUR,
      to: USD,
      rate: Rational.makeUnsafe(11n, 10n),
    })
    const rateSchema = ExchangeRate.ExchangeRateFromStruct(EUR, USD)
    expect(Schema.encodeSync(rateSchema)(rate)).toEqual({
      from: "EUR",
      to: "USD",
      numerator: "11",
      denominator: "10",
    })
    const quote = ExchangeRate.quote({
      rate,
      observedAt: DateTime.makeUnsafe("2026-08-01T12:00:00Z"),
      source: "test",
      kind: "mid",
    })
    const quoteSchema = ExchangeRate.ExchangeRateQuoteFromStruct(EUR, USD)
    const encoded = Schema.encodeSync(quoteSchema)(quote)
    expect(encoded).toEqual({
      rate: { from: "EUR", to: "USD", numerator: "11", denominator: "10" },
      observedAt: "2026-08-01T12:00:00.000Z",
      source: "test",
      kind: "mid",
    })
    expect(Equal.equals(Schema.decodeUnknownSync(quoteSchema)(encoded), quote)).toBe(true)
  })

  it("enforces decoder digit limits", () => {
    const schema = Money.MoneyFromStruct(EUR, { maximumDigits: 4 })
    expect(() => Schema.decodeUnknownSync(schema)({ currency: "EUR", amount: "12345" })).toThrow()
  })

  it("does not allow decoded fields to pollute object prototypes", () => {
    const input = JSON.parse('{"currency":"EUR","amount":"1","__proto__":{"polluted":true}}')
    expect(Schema.decodeUnknownSync(Money.MoneyFromStruct(EUR))(input).minorUnits).toBe(1n)
    expect(Object.prototype).not.toHaveProperty("polluted")
  })
})
