import * as Equal from "effect/Equal"
import * as FastCheck from "effect/testing/FastCheck"
import * as Result from "effect/Result"

import * as Allocation from "../Allocation.ts"
import type * as Currency from "../Currency.ts"
import * as ExchangeRate from "../ExchangeRate.ts"
import * as Money from "../Money.ts"
import * as MoneyFraction from "../MoneyFraction.ts"
import * as Rational from "../Rational.ts"
import * as Rounding from "../Rounding.ts"
import * as Arbitraries from "./Arbitraries.ts"

export interface LawOptions {
  readonly numRuns?: number
  readonly seed?: number
}

const parameters = (options: LawOptions): FastCheck.Parameters<unknown> => ({
  numRuns: options.numRuns ?? 1_000,
  seed: options.seed ?? 20260801,
})

/** Throws FastCheck's replayable failure when any rational field law fails. */
export const checkRationalLaws = (options: LawOptions = {}): void => {
  const arbitrary = Arbitraries.rational()
  FastCheck.assert(
    FastCheck.property(arbitrary, arbitrary, arbitrary, (a, b, c) => {
      if (!Equal.equals(Rational.add(a, Rational.zero), a)) return false
      if (!Equal.equals(Rational.add(a, Rational.negate(a)), Rational.zero)) return false
      if (!Equal.equals(Rational.add(a, b), Rational.add(b, a))) return false
      if (!Equal.equals(Rational.add(Rational.add(a, b), c), Rational.add(a, Rational.add(b, c)))) {
        return false
      }
      if (!Equal.equals(Rational.multiply(a, Rational.one), a)) return false
      if (!Equal.equals(Rational.multiply(a, b), Rational.multiply(b, a))) return false
      if (
        !Equal.equals(
          Rational.multiply(Rational.multiply(a, b), c),
          Rational.multiply(a, Rational.multiply(b, c)),
        )
      ) {
        return false
      }
      if (
        !Equal.equals(
          Rational.multiply(a, Rational.add(b, c)),
          Rational.add(Rational.multiply(a, b), Rational.multiply(a, c)),
        )
      ) {
        return false
      }
      if (Rational.compare(a, b) !== -Rational.compare(b, a)) return false
      if ((Rational.compare(a, b) === 0) !== Rational.equals(a, b)) return false
      const normalized = Rational.makeUnsafe(a.numerator, a.denominator)
      if (!Equal.equals(normalized, a)) return false
      if (!Rational.isZero(a)) {
        const reciprocal = Rational.reciprocal(a)
        if (
          Result.isFailure(reciprocal) ||
          !Equal.equals(Rational.multiply(a, reciprocal.success), Rational.one)
        ) {
          return false
        }
      }
      return true
    }),
    parameters(options),
  )
}

/** Throws a replayable failure when one-currency money laws fail. */
export const checkMoneyLaws = <C extends Currency.AnyCurrency>(
  currency: C,
  options: LawOptions = {},
): void => {
  const arbitrary = Arbitraries.money(currency)
  FastCheck.assert(
    FastCheck.property(arbitrary, arbitrary, arbitrary, (a, b, c) => {
      if (!Equal.equals(Money.add(a, Money.zero(currency)), a)) return false
      if (!Equal.equals(Money.add(a, Money.negate(a)), Money.zero(currency))) return false
      if (!Equal.equals(Money.subtract(Money.add(a, b), b), a)) return false
      if (!Equal.equals(Money.add(a, b), Money.add(b, a))) return false
      if (!Equal.equals(Money.add(Money.add(a, b), c), Money.add(a, Money.add(b, c)))) {
        return false
      }
      if ((Money.compare(a, b) === 0) !== Equal.equals(a, b)) return false
      return Money.add(a, b).currency === currency && Money.negate(a).currency === currency
    }),
    parameters(options),
  )
}

/** Throws a replayable failure when allocation stops conserving or being symmetric. */
export const checkAllocationLaws = <C extends Currency.AnyCurrency>(
  currency: C,
  options: LawOptions = {},
): void => {
  FastCheck.assert(
    FastCheck.property(
      Arbitraries.money(currency),
      Arbitraries.allocationWeights(),
      (amount, weights) => {
        const positive = Allocation.allocate(amount, weights)
        const negative = Allocation.allocate(Money.negate(amount), weights)
        if (Result.isFailure(positive) || Result.isFailure(negative)) return false
        const total = positive.success.reduce((sum, share) => sum + share.minorUnits, 0n)
        const totalWeight = weights.reduce((sum, weight) => sum + weight, 0n)
        const magnitude = amount.minorUnits < 0n ? -amount.minorUnits : amount.minorUnits
        return (
          total === amount.minorUnits &&
          positive.success.length === weights.length &&
          positive.success.every((share, index) => {
            const weight = weights[index]!
            const shareMagnitude = share.minorUnits < 0n ? -share.minorUnits : share.minorUnits
            const difference = shareMagnitude * totalWeight - magnitude * weight
            const absoluteDifference = difference < 0n ? -difference : difference
            return (
              share.minorUnits === -negative.success[index]!.minorUnits &&
              (weight !== 0n || share.minorUnits === 0n) &&
              absoluteDifference < totalWeight
            )
          })
        )
      },
    ),
    parameters(options),
  )
}

/** Throws a replayable failure when exact fractions stop preserving settlement laws. */
export const checkMoneyFractionLaws = <C extends Currency.AnyCurrency>(
  currency: C,
  options: LawOptions = {},
): void => {
  FastCheck.assert(
    FastCheck.property(Arbitraries.money(currency), Arbitraries.rational(), (money, value) => {
      const fromMoney = MoneyFraction.fromMoney(money)
      if (!MoneyFraction.isSettleable(fromMoney)) return false
      const exact = MoneyFraction.toMoneyExact(fromMoney)
      if (Result.isFailure(exact) || !Equal.equals(exact.success, money)) return false
      const policy = Rounding.currencyMinorUnit(Rounding.halfEven)
      const once = MoneyFraction.quantize(MoneyFraction.make(currency, value), policy)
      const twice = MoneyFraction.quantize(MoneyFraction.fromMoney(once), policy)
      return Equal.equals(once, twice) && once.currency === currency
    }),
    parameters(options),
  )
}

/** Throws a replayable failure when core rounding bounds or direction laws fail. */
export const checkRoundingLaws = (options: LawOptions = {}): void => {
  FastCheck.assert(
    FastCheck.property(
      Arbitraries.rational(),
      FastCheck.constantFrom(1n, 5n, 25n, 100n),
      (value, increment) => {
        const nearest = Rounding.policyUnsafe({ mode: Rounding.halfEven, increment })
        const rounded = Rounding.round(value, nearest)
        const repeated = Rounding.round(Rational.fromBigInt(rounded), nearest)
        const floor = Rounding.round(
          value,
          Rounding.policyUnsafe({ mode: Rounding.floor, increment }),
        )
        const ceiling = Rounding.round(
          value,
          Rounding.policyUnsafe({ mode: Rounding.ceiling, increment }),
        )
        const error = rounded * value.denominator - value.numerator
        const absoluteError = error < 0n ? -error : error
        return (
          rounded % increment === 0n &&
          repeated === rounded &&
          absoluteError <= increment * value.denominator &&
          floor * value.denominator <= value.numerator &&
          ceiling * value.denominator >= value.numerator
        )
      },
    ),
    parameters(options),
  )
}

/** Throws a replayable failure when exact directed conversion laws fail. */
export const checkExchangeRateLaws = <
  From extends Currency.AnyCurrency,
  To extends Currency.AnyCurrency,
>(
  from: From,
  to: To,
  options: LawOptions = {},
): void => {
  FastCheck.assert(
    FastCheck.property(
      Arbitraries.money(from),
      FastCheck.bigInt({ min: 1n, max: 1_000_000n }),
      FastCheck.bigInt({ min: 1n, max: 1_000_000n }),
      (money, numerator, denominator) => {
        const rate = ExchangeRate.makeUnsafe({
          from,
          to,
          rate: Rational.makeUnsafe(numerator, denominator),
        })
        if (!Equal.equals(ExchangeRate.invert(ExchangeRate.invert(rate)), rate)) return false
        if (!Equal.equals(ExchangeRate.compose(ExchangeRate.identity(from), rate), rate)) {
          return false
        }
        if (!Equal.equals(ExchangeRate.compose(rate, ExchangeRate.identity(to)), rate)) {
          return false
        }
        const identity = ExchangeRate.convertExact(ExchangeRate.identity(from), money)
        if (!Equal.equals(identity.value, Rational.fromBigInt(money.minorUnits))) return false
        const expected = Rational.makeUnsafe(
          money.minorUnits * numerator * to.minorPerMajor,
          denominator * from.minorPerMajor,
        )
        return Equal.equals(ExchangeRate.convertExact(rate, money).value, expected)
      },
    ),
    parameters(options),
  )
}

/** Generic encode/decode and deterministic-encoding law for any public schema adapter. */
export const checkSchemaLaws = <A, I>(input: {
  readonly arbitrary: FastCheck.Arbitrary<A>
  readonly encode: (value: A) => I
  readonly decode: (encoded: I) => A
  readonly equals?: (left: A, right: A) => boolean
  readonly options?: LawOptions
}): void => {
  const equals = input.equals ?? Equal.equals
  FastCheck.assert(
    FastCheck.property(input.arbitrary, (value) => {
      const first = input.encode(value)
      const second = input.encode(value)
      return equals(input.decode(first), value) && JSON.stringify(first) === JSON.stringify(second)
    }),
    parameters(input.options ?? {}),
  )
}
