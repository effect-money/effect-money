import { describe, expect, it } from "@effect/vitest"
import * as Equal from "effect/Equal"
import * as Result from "effect/Result"

import * as Currency from "../../src/Currency.ts"
import * as CurrencyRegistry from "../../src/CurrencyRegistry.ts"
import * as Money from "../../src/Money.ts"
import * as MoneyFraction from "../../src/MoneyFraction.ts"
import * as Rational from "../../src/Rational.ts"
import * as Rounding from "../../src/Rounding.ts"

const EUR = Currency.makeUnsafe({ code: "EUR", minorPerMajor: 100n, displayDigits: 2 } as const)
const USD = Currency.makeUnsafe({ code: "USD", minorPerMajor: 100n, displayDigits: 2 } as const)
const FIFTHS = Currency.makeUnsafe({ code: "FIFTHS", minorPerMajor: 5n, displayDigits: 1 } as const)

describe("Currency", () => {
  it("validates exact decimal display and cash increments", () => {
    expect(
      Result.isSuccess(Currency.make({ code: "JPY", minorPerMajor: 1n, displayDigits: 0 })),
    ).toBe(true)
    expect(
      Result.isFailure(Currency.make({ code: "BAD", minorPerMajor: 3n, displayDigits: 2 })),
    ).toBe(true)
    expect(
      Result.isFailure(
        Currency.make({ code: "BAD", minorPerMajor: 100n, displayDigits: 2, cashIncrement: 0n }),
      ),
    ).toBe(true)
    expect(
      Result.isFailure(
        Currency.make({ code: "A".repeat(33), minorPerMajor: 100n, displayDigits: 2 }),
      ),
    ).toBe(true)
    expect(
      Result.isFailure(Currency.make({ code: "WIDE", minorPerMajor: 1n, displayDigits: 101 })),
    ).toBe(true)
  })

  it("uses subdivision metadata in equality and fingerprinting", () => {
    const conflicting = Currency.makeUnsafe({
      code: "EUR",
      minorPerMajor: 10n,
      displayDigits: 1,
    } as const)
    expect(Currency.equals(EUR, conflicting)).toBe(false)
    expect(Currency.fingerprint(EUR)).not.toBe(Currency.fingerprint(conflicting))
  })

  it("builds persistent registries and rejects conflicts", () => {
    const first = Result.getOrThrow(CurrencyRegistry.add(CurrencyRegistry.empty, EUR))
    const duplicate = Result.getOrThrow(CurrencyRegistry.add(first, EUR))
    expect(duplicate).toBe(first)
    const both = Result.getOrThrow(CurrencyRegistry.add(first, USD))
    expect(CurrencyRegistry.values(both).map((value) => value.code)).toEqual(["EUR", "USD"])
    const conflicting = Currency.makeUnsafe({
      code: "EUR",
      minorPerMajor: 10n,
      displayDigits: 1,
    } as const)
    expect(Result.isFailure(CurrencyRegistry.add(first, conflicting))).toBe(true)
    expect(CurrencyRegistry.has(CurrencyRegistry.remove(both, "USD"), "USD")).toBe(false)
    expect(Object.isFrozen(CurrencyRegistry.values(both))).toBe(true)
  })

  it("exposes immutable value objects", () => {
    const rational = Rational.makeUnsafe(1n, 3n)
    const money = Money.make(EUR, 10n)
    const fraction = MoneyFraction.make(EUR, rational)
    const policy = Rounding.currencyMinorUnit(Rounding.halfEven)
    expect([EUR, rational, money, fraction, policy].every(Object.isFrozen)).toBe(true)
  })
})

describe("Money construction and arithmetic", () => {
  it("parses major strings only when exactly settleable", () => {
    expect(Result.getOrThrow(Money.fromMajorString(EUR, "12.34")).minorUnits).toBe(1234n)
    expect(Result.getOrThrow(Money.fromMajorString(EUR, "12.3400")).minorUnits).toBe(1234n)
    expect(Result.isFailure(Money.fromMajorString(EUR, "12.345"))).toBe(true)
    expect(
      Result.getOrThrow(
        Money.fromMajorString(
          Currency.makeUnsafe({ code: "JPY", minorPerMajor: 1n, displayDigits: 0 }),
          "12.0",
        ),
      ).minorUnits,
    ).toBe(12n)
    expect(Result.getOrThrow(Money.fromMajorString(FIFTHS, "1.2")).minorUnits).toBe(6n)
  })

  it("formats exact major and minor strings", () => {
    expect(Money.toMajorString(Money.make(EUR, 1234n))).toBe("12.34")
    expect(Money.toMajorString(Money.make(EUR, -5n))).toBe("-0.05")
    expect(Money.toMajorString(Money.make(FIFTHS, 6n))).toBe("1.2")
    expect(Money.toMinorString(Money.make(EUR, 1234n))).toBe("1234")
  })

  it("adds, subtracts, compares, and checks dynamic currencies", () => {
    const a = Money.make(EUR, 100n)
    const b = Money.make(EUR, 25n)
    expect(Money.add(a, b).minorUnits).toBe(125n)
    expect(Money.subtract(a, b).minorUnits).toBe(75n)
    expect(Money.compare(a, b)).toBe(1)
    expect(Money.sum(EUR, []).minorUnits).toBe(0n)
    expect(Result.isFailure(Money.addAny(a, Money.make(USD, 1n)))).toBe(true)
  })

  it("keeps percentage results fractional until explicit settlement", () => {
    const amount = Money.make(EUR, 10n)
    const exact = Money.multiply(amount, Rational.makeUnsafe(1n, 3n))
    expect(exact.value).toEqual(Rational.makeUnsafe(10n, 3n))
    expect(MoneyFraction.isSettleable(exact)).toBe(false)
    expect(Result.isFailure(MoneyFraction.toMoneyExact(exact))).toBe(true)
    const rounded = MoneyFraction.quantize(exact, Rounding.currencyMinorUnit(Rounding.halfEven))
    expect(rounded.minorUnits).toBe(3n)
    expect(Equal.equals(MoneyFraction.fromMoney(rounded), MoneyFraction.fromMoney(rounded))).toBe(
      true,
    )
  })
})
