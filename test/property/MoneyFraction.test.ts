import { describe, expect, it } from "@effect/vitest"
import * as Equal from "effect/Equal"
import * as FastCheck from "effect/testing/FastCheck"
import * as Result from "effect/Result"

import * as Currency from "../../src/Currency.ts"
import * as Money from "../../src/Money.ts"
import * as MoneyFraction from "../../src/MoneyFraction.ts"
import * as Rational from "../../src/Rational.ts"
import * as Rounding from "../../src/Rounding.ts"

const EUR = Currency.makeUnsafe({ code: "EUR", minorPerMajor: 100n, displayDigits: 2 } as const)
const integer = FastCheck.bigInt({ min: -(2n ** 96n), max: 2n ** 96n })
const rational = FastCheck.tuple(integer, FastCheck.bigInt({ min: 1n, max: 2n ** 48n })).map(
  ([numerator, denominator]) => Rational.makeUnsafe(numerator, denominator),
)
const mode = FastCheck.constantFrom(
  Rounding.towardZero,
  Rounding.awayFromZero,
  Rounding.floor,
  Rounding.ceiling,
  Rounding.halfTowardZero,
  Rounding.halfAwayFromZero,
  Rounding.halfEven,
  Rounding.halfOdd,
)

describe("MoneyFraction laws", () => {
  it("round-trips money exactly and preserves its currency", () => {
    FastCheck.assert(
      FastCheck.property(integer, (minorUnits) => {
        const money = Money.make(EUR, minorUnits)
        const fraction = MoneyFraction.fromMoney(money)
        expect(MoneyFraction.isSettleable(fraction)).toBe(true)
        expect(Equal.equals(Result.getOrThrow(MoneyFraction.toMoneyExact(fraction)), money)).toBe(
          true,
        )
        expect(fraction.currency).toBe(EUR)
      }),
      { numRuns: 2_000, seed: 20260813 },
    )
  })

  it("settlement is idempotent and preserves the source currency", () => {
    FastCheck.assert(
      FastCheck.property(
        rational,
        FastCheck.constantFrom(1n, 5n, 25n, 100n),
        mode,
        (value, increment, selectedMode) => {
          const fraction = MoneyFraction.make(EUR, value)
          const policy = Result.getOrThrow(Rounding.policy({ mode: selectedMode, increment }))
          const once = MoneyFraction.quantize(fraction, policy)
          const twice = MoneyFraction.quantize(MoneyFraction.fromMoney(once), policy)
          expect(Equal.equals(once, twice)).toBe(true)
          expect(once.currency).toBe(EUR)
        },
      ),
      { numRuns: 2_000, seed: 20260814 },
    )
  })
})
