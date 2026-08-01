import { describe, expect, it } from "@effect/vitest"
import * as FastCheck from "effect/testing/FastCheck"
import * as Result from "effect/Result"

import * as Currency from "../../src/Currency.ts"
import * as Rational from "../../src/Rational.ts"
import * as Rounding from "../../src/Rounding.ts"

const samples = [
  Rational.makeUnsafe(4n, 10n),
  Rational.makeUnsafe(5n, 10n),
  Rational.makeUnsafe(6n, 10n),
  Rational.makeUnsafe(15n, 10n),
  Rational.makeUnsafe(25n, 10n),
]

const values = (mode: Rounding.RoundingMode): ReadonlyArray<bigint> => {
  const policy = Rounding.currencyMinorUnit(mode)
  return [
    ...samples.map((value) => Rounding.round(value, policy)),
    ...samples.map((value) => Rounding.round(Rational.negate(value), policy)),
  ]
}

describe("Rounding truth table", () => {
  it("rounds toward zero", () => {
    expect(values(Rounding.towardZero)).toEqual([0n, 0n, 0n, 1n, 2n, 0n, 0n, 0n, -1n, -2n])
  })

  it("rounds away from zero", () => {
    expect(values(Rounding.awayFromZero)).toEqual([1n, 1n, 1n, 2n, 3n, -1n, -1n, -1n, -2n, -3n])
  })

  it("rounds to floor and ceiling", () => {
    expect(values(Rounding.floor)).toEqual([0n, 0n, 0n, 1n, 2n, -1n, -1n, -1n, -2n, -3n])
    expect(values(Rounding.ceiling)).toEqual([1n, 1n, 1n, 2n, 3n, 0n, 0n, 0n, -1n, -2n])
  })

  it("rounds exact halves toward and away from zero", () => {
    expect(values(Rounding.halfTowardZero)).toEqual([0n, 0n, 1n, 1n, 2n, 0n, 0n, -1n, -1n, -2n])
    expect(values(Rounding.halfAwayFromZero)).toEqual([0n, 1n, 1n, 2n, 3n, 0n, -1n, -1n, -2n, -3n])
  })

  it("rounds exact halves to even and odd quotients", () => {
    expect(values(Rounding.halfEven)).toEqual([0n, 0n, 1n, 2n, 2n, 0n, 0n, -1n, -2n, -2n])
    expect(values(Rounding.halfOdd)).toEqual([0n, 1n, 1n, 1n, 3n, 0n, -1n, -1n, -1n, -3n])
  })

  it("validates increments and supports cash policies", () => {
    expect(Result.isFailure(Rounding.policy({ mode: Rounding.halfEven, increment: 0n }))).toBe(true)
    const CHF = Currency.makeUnsafe({
      code: "CHF",
      minorPerMajor: 100n,
      displayDigits: 2,
      cashIncrement: 5n,
    } as const)
    expect(Result.getOrThrow(Rounding.cash(CHF, Rounding.halfAwayFromZero)).increment).toBe(5n)
  })
})

describe("Rounding laws", () => {
  it("is idempotent, bounded, directed correctly, and returns an increment multiple", () => {
    const rational = FastCheck.tuple(
      FastCheck.bigInt({ min: -10_000n, max: 10_000n }),
      FastCheck.bigInt({ min: 1n, max: 1_000n }),
    ).map(([n, d]) => Rational.makeUnsafe(n, d))
    const increment = FastCheck.constantFrom(1n, 5n, 25n, 100n)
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
    FastCheck.assert(
      FastCheck.property(rational, increment, mode, (value, inc, selectedMode) => {
        const policy = Result.getOrThrow(Rounding.policy({ mode: selectedMode, increment: inc }))
        const once = Rounding.round(value, policy)
        const twice = Rounding.round(Rational.fromBigInt(once), policy)
        expect(once % inc).toBe(0n)
        expect(twice).toBe(once)

        const errorNumerator = once * value.denominator - value.numerator
        const absoluteError = errorNumerator < 0n ? -errorNumerator : errorNumerator
        expect(absoluteError).toBeLessThanOrEqual(inc * value.denominator)

        const roundedFloor = Rounding.round(
          value,
          Result.getOrThrow(Rounding.policy({ mode: Rounding.floor, increment: inc })),
        )
        const roundedCeiling = Rounding.round(
          value,
          Result.getOrThrow(Rounding.policy({ mode: Rounding.ceiling, increment: inc })),
        )
        expect(roundedFloor * value.denominator).toBeLessThanOrEqual(value.numerator)
        expect(roundedCeiling * value.denominator).toBeGreaterThanOrEqual(value.numerator)

        const roundedTowardZero = Rounding.round(
          value,
          Result.getOrThrow(Rounding.policy({ mode: Rounding.towardZero, increment: inc })),
        )
        const roundedAway = Rounding.round(
          value,
          Result.getOrThrow(Rounding.policy({ mode: Rounding.awayFromZero, increment: inc })),
        )
        const absoluteNumerator = value.numerator < 0n ? -value.numerator : value.numerator
        const absoluteTowardZero = roundedTowardZero < 0n ? -roundedTowardZero : roundedTowardZero
        const absoluteAway = roundedAway < 0n ? -roundedAway : roundedAway
        expect(absoluteTowardZero * value.denominator).toBeLessThanOrEqual(absoluteNumerator)
        if (value.numerator !== 0n) {
          expect(absoluteAway * value.denominator).toBeGreaterThanOrEqual(absoluteNumerator)
        }
      }),
      { numRuns: 2_000, seed: 20260807 },
    )
  })

  it("chooses an even increment quotient on exact half ties", () => {
    FastCheck.assert(
      FastCheck.property(
        FastCheck.bigInt({ min: -1_000n, max: 1_000n }),
        FastCheck.constantFrom(1n, 5n, 25n, 100n),
        (quotient, increment) => {
          const tie = Rational.makeUnsafe((2n * quotient + 1n) * increment, 2n)
          const rounded = Rounding.round(
            tie,
            Result.getOrThrow(Rounding.policy({ mode: Rounding.halfEven, increment })),
          )
          expect((rounded / increment) % 2n).toBe(0n)
        },
      ),
      { numRuns: 1_000, seed: 20260812 },
    )
  })
})
