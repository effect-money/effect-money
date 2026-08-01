import * as FastCheck from "effect/testing/FastCheck"

import type * as Currency from "../Currency.ts"
import * as Money from "../Money.ts"
import * as Rational from "../Rational.ts"

export interface RationalConstraints {
  readonly numeratorMin?: bigint
  readonly numeratorMax?: bigint
  readonly denominatorMax?: bigint
}

export const rational = (
  constraints: RationalConstraints = {},
): FastCheck.Arbitrary<Rational.Rational> =>
  FastCheck.tuple(
    FastCheck.bigInt({
      min: constraints.numeratorMin ?? -(2n ** 128n),
      max: constraints.numeratorMax ?? 2n ** 128n,
    }),
    FastCheck.bigInt({ min: 1n, max: constraints.denominatorMax ?? 2n ** 64n }),
  ).map(([numerator, denominator]) => Rational.makeUnsafe(numerator, denominator))

export const nonZeroRational = (
  constraints: RationalConstraints = {},
): FastCheck.Arbitrary<Rational.Rational> =>
  rational(constraints).filter((value) => !Rational.isZero(value))

export const money = <C extends Currency.AnyCurrency>(
  currency: C,
  constraints: { readonly min?: bigint; readonly max?: bigint } = {},
): FastCheck.Arbitrary<Money.Money<C>> =>
  FastCheck.bigInt({
    min: constraints.min ?? -(2n ** 128n),
    max: constraints.max ?? 2n ** 128n,
  }).map((minorUnits) => Money.make(currency, minorUnits))

export const allocationWeights = (
  constraints: {
    readonly minLength?: number
    readonly maxLength?: number
    readonly maximumWeight?: bigint
  } = {},
): FastCheck.Arbitrary<readonly [bigint, ...Array<bigint>]> =>
  FastCheck.array(FastCheck.bigInt({ min: 0n, max: constraints.maximumWeight ?? 1_000_000n }), {
    minLength: constraints.minLength ?? 1,
    maxLength: constraints.maxLength ?? 100,
  })
    .filter((weights) => weights.some((weight) => weight > 0n))
    .map((weights) => weights as [bigint, ...Array<bigint>])
