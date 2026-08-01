import { describe, expect, it } from "@effect/vitest"
import * as Equal from "effect/Equal"
import * as FastCheck from "effect/testing/FastCheck"
import * as Result from "effect/Result"

import * as Allocation from "../../src/Allocation.ts"
import * as Currency from "../../src/Currency.ts"
import * as Money from "../../src/Money.ts"

const EUR = Currency.makeUnsafe({ code: "EUR", minorPerMajor: 100n, displayDigits: 2 } as const)
const amount = FastCheck.bigInt({ min: -(2n ** 80n), max: 2n ** 80n })
const weights = FastCheck.array(FastCheck.bigInt({ min: 0n, max: 1_000_000n }), {
  minLength: 1,
  maxLength: 100,
}).filter((items) => items.some((item) => item > 0n))

describe("Money laws", () => {
  it("forms an additive group for one currency", () => {
    FastCheck.assert(
      FastCheck.property(amount, amount, amount, (a, b, c) => {
        const ma = Money.make(EUR, a)
        const mb = Money.make(EUR, b)
        const mc = Money.make(EUR, c)
        expect(Equal.equals(Money.add(ma, Money.zero(EUR)), ma)).toBe(true)
        expect(Equal.equals(Money.add(ma, Money.negate(ma)), Money.zero(EUR))).toBe(true)
        expect(Equal.equals(Money.subtract(Money.add(ma, mb), mb), ma)).toBe(true)
        expect(Equal.equals(Money.add(ma, mb), Money.add(mb, ma))).toBe(true)
        expect(
          Equal.equals(Money.add(Money.add(ma, mb), mc), Money.add(ma, Money.add(mb, mc))),
        ).toBe(true)
      }),
      { numRuns: 3_000, seed: 20260808 },
    )
  })
})

describe("Allocation laws", () => {
  it("conserves, is deterministic, sign-symmetric, and keeps zero weights zero", () => {
    FastCheck.assert(
      FastCheck.property(amount, weights, (minor, allocationWeights) => {
        const original = Money.make(EUR, minor)
        const allocated = Result.getOrThrow(Allocation.allocate(original, allocationWeights))
        const repeated = Result.getOrThrow(Allocation.allocateStable(original, allocationWeights))
        const negative = Result.getOrThrow(
          Allocation.allocate(Money.negate(original), allocationWeights),
        )
        expect(allocated.length).toBe(allocationWeights.length)
        expect(allocated.reduce((sum, share) => sum + share.minorUnits, 0n)).toBe(minor)
        expect(repeated.map((share) => share.minorUnits)).toEqual(
          allocated.map((share) => share.minorUnits),
        )
        expect(negative.map((share) => share.minorUnits)).toEqual(
          allocated.map((share) => -share.minorUnits),
        )
        const totalWeight = allocationWeights.reduce((sum, weight) => sum + weight, 0n)
        const magnitude = minor < 0n ? -minor : minor
        allocationWeights.forEach((weight, index) => {
          if (weight === 0n) expect(allocated[index]!.minorUnits).toBe(0n)
          const share = allocated[index]!.minorUnits
          const shareMagnitude = share < 0n ? -share : share
          const difference = shareMagnitude * totalWeight - magnitude * weight
          const absoluteDifference = difference < 0n ? -difference : difference
          expect(absoluteDifference).toBeLessThan(totalWeight)
        })
      }),
      { numRuns: 2_000, seed: 20260809 },
    )
  })

  it("uses stable input order for equal remainders", () => {
    expect(
      Result.getOrThrow(Allocation.allocate(Money.make(EUR, 2n), [1n, 1n, 1n])).map(
        (share) => share.minorUnits,
      ),
    ).toEqual([1n, 1n, 0n])
    expect(
      Result.getOrThrow(Allocation.allocate(Money.make(EUR, -2n), [1n, 1n, 1n])).map(
        (share) => share.minorUnits,
      ),
    ).toEqual([-1n, -1n, 0n])
  })

  it("rejects empty, negative, and all-zero weight inputs", () => {
    const value = Money.make(EUR, 10n)
    const empty = Allocation.allocate(value, [])
    const negative = Allocation.allocate(value, [1n, -1n])
    const zero = Allocation.allocate(value, [0n, 0n])
    expect(Result.isFailure(empty) && empty.failure["_tag"]).toBe("EmptyAllocation")
    expect(Result.isFailure(negative) && negative.failure["_tag"]).toBe("NegativeAllocationWeight")
    expect(Result.isFailure(zero) && zero.failure["_tag"]).toBe("ZeroAllocationWeightTotal")
  })

  it("does not loop per unit for enormous amounts", () => {
    const huge = 10n ** 100_000n
    const result = Result.getOrThrow(
      Allocation.allocate(Money.make(EUR, huge), new Array<bigint>(10_000).fill(1n)),
    )
    expect(result.length).toBe(10_000)
    expect(result.reduce((sum, share) => sum + share.minorUnits, 0n)).toBe(huge)
  })
})
