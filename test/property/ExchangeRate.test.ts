import { describe, expect, it } from "@effect/vitest"
import * as Equal from "effect/Equal"
import * as FastCheck from "effect/testing/FastCheck"

import * as Currency from "../../src/Currency.ts"
import * as ExchangeRate from "../../src/ExchangeRate.ts"
import * as Money from "../../src/Money.ts"
import * as Rational from "../../src/Rational.ts"

const EUR = Currency.makeUnsafe({ code: "EUR", minorPerMajor: 100n, displayDigits: 2 } as const)
const USD = Currency.makeUnsafe({ code: "USD", minorPerMajor: 100n, displayDigits: 2 } as const)
const JPY = Currency.makeUnsafe({ code: "JPY", minorPerMajor: 1n, displayDigits: 0 } as const)

describe("ExchangeRate laws", () => {
  it("preserves identity, inversion, composition, and exact subdivision meaning", () => {
    const positive = FastCheck.bigInt({ min: 1n, max: 10n ** 20n })
    FastCheck.assert(
      FastCheck.property(
        FastCheck.bigInt({ min: -(10n ** 20n), max: 10n ** 20n }),
        positive,
        positive,
        (amount, n, d) => {
          const rate = ExchangeRate.makeUnsafe({
            from: EUR,
            to: USD,
            rate: Rational.makeUnsafe(n, d),
          })
          expect(Equal.equals(ExchangeRate.invert(ExchangeRate.invert(rate)), rate)).toBe(true)
          expect(Equal.equals(ExchangeRate.compose(ExchangeRate.identity(EUR), rate), rate)).toBe(
            true,
          )
          expect(Equal.equals(ExchangeRate.compose(rate, ExchangeRate.identity(USD)), rate)).toBe(
            true,
          )
          const identity = ExchangeRate.convertExact(
            ExchangeRate.identity(EUR),
            Money.make(EUR, amount),
          )
          expect(identity.value).toEqual(Rational.fromBigInt(amount))
          const converted = ExchangeRate.convertExact(rate, Money.make(EUR, amount))
          expect(converted.value).toEqual(Rational.makeUnsafe(amount * n, d))
        },
      ),
      { numRuns: 2_000, seed: 20260810 },
    )
  })

  it("accounts for different currency subdivisions", () => {
    const eurToJpy = ExchangeRate.makeUnsafe({
      from: EUR,
      to: JPY,
      rate: Rational.makeUnsafe(3n, 2n),
    })
    const exact = ExchangeRate.convertExact(eurToJpy, Money.make(EUR, 250n))
    expect(exact.value).toEqual(Rational.makeUnsafe(15n, 4n))
  })
})
