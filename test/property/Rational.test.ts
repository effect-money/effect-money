import { describe, expect, it } from "@effect/vitest"
import * as Equal from "effect/Equal"
import * as FastCheck from "effect/testing/FastCheck"
import * as Option from "effect/Option"
import * as Result from "effect/Result"
import * as Schema from "effect/Schema"

import * as Rational from "../../src/Rational.ts"

const integer = FastCheck.bigInt({ min: -(2n ** 96n), max: 2n ** 96n })
const positive = FastCheck.bigInt({ min: 1n, max: 2n ** 48n })
const rational = FastCheck.tuple(integer, positive).map(([n, d]) => Rational.makeUnsafe(n, d))
const nonZero = rational.filter((value) => !Rational.isZero(value))

const same = (left: Rational.Rational, right: Rational.Rational): boolean =>
  Equal.equals(left, right)

describe("Rational field laws", () => {
  it("normalizes sign, gcd, and zero", () => {
    FastCheck.assert(
      FastCheck.property(integer, positive, (n, d) => {
        const value = Rational.makeUnsafe(n, -d)
        expect(value.denominator).toBeGreaterThan(0n)
        expect(Rational.makeUnsafe(value.numerator, value.denominator)).toEqual(value)
        if (n === 0n) expect(value).toEqual(Rational.zero)
      }),
      { numRuns: 2_000, seed: 20260801 },
    )
  })

  it("obeys additive group laws", () => {
    FastCheck.assert(
      FastCheck.property(rational, rational, rational, (a, b, c) => {
        expect(same(Rational.add(a, Rational.zero), a)).toBe(true)
        expect(same(Rational.add(a, Rational.negate(a)), Rational.zero)).toBe(true)
        expect(same(Rational.add(a, b), Rational.add(b, a))).toBe(true)
        expect(same(Rational.add(Rational.add(a, b), c), Rational.add(a, Rational.add(b, c)))).toBe(
          true,
        )
      }),
      { numRuns: 2_000, seed: 20260802 },
    )
  })

  it("obeys multiplicative and distributive laws", () => {
    FastCheck.assert(
      FastCheck.property(rational, rational, rational, (a, b, c) => {
        expect(same(Rational.multiply(a, Rational.one), a)).toBe(true)
        expect(same(Rational.multiply(a, b), Rational.multiply(b, a))).toBe(true)
        expect(
          same(
            Rational.multiply(Rational.multiply(a, b), c),
            Rational.multiply(a, Rational.multiply(b, c)),
          ),
        ).toBe(true)
        expect(
          same(
            Rational.multiply(a, Rational.add(b, c)),
            Rational.add(Rational.multiply(a, b), Rational.multiply(a, c)),
          ),
        ).toBe(true)
      }),
      { numRuns: 2_000, seed: 20260803 },
    )
  })

  it("has multiplicative inverses for non-zero values", () => {
    FastCheck.assert(
      FastCheck.property(nonZero, (value) => {
        const inverse = Rational.reciprocal(value)
        expect(Result.isSuccess(inverse)).toBe(true)
        if (Result.isSuccess(inverse)) {
          expect(same(Rational.multiply(value, inverse.success), Rational.one)).toBe(true)
        }
      }),
      { numRuns: 2_000, seed: 20260804 },
    )
  })

  it("comparison is total and equality-consistent", () => {
    FastCheck.assert(
      FastCheck.property(rational, rational, (a, b) => {
        const ab = Rational.compare(a, b)
        const ba = Rational.compare(b, a)
        expect(ab === -1 || ab === 0 || ab === 1).toBe(true)
        expect(ab).toBe(-ba)
        expect(ab === 0).toBe(Rational.equals(a, b))
      }),
      { numRuns: 2_000, seed: 20260805 },
    )
  })
})

describe("Rational parsing and schemas", () => {
  it.each([
    ["0", 0n, 1n],
    ["-0", 0n, 1n],
    ["12.3400", 617n, 50n],
    ["-0.005", -1n, 200n],
  ] as const)("parses %s exactly", (input, numerator, denominator) => {
    const parsed = Rational.fromDecimalString(input)
    expect(Result.isSuccess(parsed)).toBe(true)
    if (Result.isSuccess(parsed)) {
      expect(parsed.success.numerator).toBe(numerator)
      expect(parsed.success.denominator).toBe(denominator)
    }
  })

  it.each(["+1", "01", " 1", "1 ", "1e3", ".1", "1.", "NaN", "Infinity", "1,2"])(
    "rejects non-canonical decimal %s",
    (input) => expect(Result.isFailure(Rational.fromDecimalString(input))).toBe(true),
  )

  it("formats only finite decimal expansions", () => {
    expect(Option.getOrThrow(Rational.toDecimalStringExact(Rational.makeUnsafe(-1n, 8n)))).toBe(
      "-0.125",
    )
    expect(Option.isNone(Rational.toDecimalStringExact(Rational.makeUnsafe(1n, 3n)))).toBe(true)
  })

  it("round-trips canonical struct encoding deterministically", () => {
    FastCheck.assert(
      FastCheck.property(rational, (value) => {
        const encoded = Schema.encodeSync(Rational.RationalFromStruct)(value)
        const decoded = Schema.decodeUnknownSync(Rational.RationalFromStruct)(encoded)
        expect(same(decoded, value)).toBe(true)
        expect(encoded).toEqual(Rational.toStruct(value))
      }),
      { numRuns: 1_000, seed: 20260806 },
    )
  })

  it("rejects invalid and oversized encodings before BigInt construction", () => {
    expect(() =>
      Schema.decodeUnknownSync(Rational.RationalFromStruct)({ numerator: "1", denominator: "0" }),
    ).toThrow()
    const limited = Rational.RationalFromStructWith({ maximumDigits: 8 })
    expect(() =>
      Schema.decodeUnknownSync(limited)({ numerator: "123456789", denominator: "1" }),
    ).toThrow()
  })
})
