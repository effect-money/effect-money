import * as Equal from "effect/Equal"
import * as Hash from "effect/Hash"
import type * as Inspectable from "effect/Inspectable"
import type * as Pipeable from "effect/Pipeable"
import * as Predicate from "effect/Predicate"
import * as Result from "effect/Result"

import type * as Currency from "./Currency.ts"
import { InvalidCurrencyDefinition, InvalidRoundingIncrement, formatError } from "./Errors.ts"
import * as Rational from "./Rational.ts"
import { RoundingPolicyTypeId } from "./internal/typeIds.ts"
import { ValueObjectProto } from "./internal/valueObject.ts"

export { RoundingPolicyTypeId as TypeId }
export type TypeId = typeof RoundingPolicyTypeId

export const towardZero = "toward-zero" as const
export const awayFromZero = "away-from-zero" as const
export const floor = "floor" as const
export const ceiling = "ceiling" as const
export const halfTowardZero = "half-toward-zero" as const
export const halfAwayFromZero = "half-away-from-zero" as const
export const halfEven = "half-even" as const
export const halfOdd = "half-odd" as const

export type RoundingMode =
  | typeof towardZero
  | typeof awayFromZero
  | typeof floor
  | typeof ceiling
  | typeof halfTowardZero
  | typeof halfAwayFromZero
  | typeof halfEven
  | typeof halfOdd

export interface Policy extends Equal.Equal, Inspectable.Inspectable, Pipeable.Pipeable {
  readonly [RoundingPolicyTypeId]: TypeId
  readonly mode: RoundingMode
  readonly increment: bigint
}

export interface PolicyInput {
  readonly mode: RoundingMode
  readonly increment: bigint
}

export const isPolicy = (value: unknown): value is Policy =>
  Predicate.hasProperty(value, RoundingPolicyTypeId)

const Proto = {
  ...ValueObjectProto,
  [RoundingPolicyTypeId]: RoundingPolicyTypeId,
  [Equal.symbol](this: Policy, that: unknown): boolean {
    return isPolicy(that) && this.mode === that.mode && this.increment === that.increment
  },
  [Hash.symbol](this: Policy): number {
    return Hash.combine(Hash.string(this.mode))(Hash.hash(this.increment))
  },
  toJSON(this: Policy) {
    return { _id: "RoundingPolicy", mode: this.mode, increment: String(this.increment) }
  },
} as const

const makePolicy = (input: PolicyInput): Policy =>
  Object.freeze(
    Object.assign(Object.create(Proto), { mode: input.mode, increment: input.increment }),
  )

/** Safe policy constructor. The increment must be a positive minor-unit count. */
export const policy = (input: PolicyInput): Result.Result<Policy, InvalidRoundingIncrement> =>
  input.increment <= 0n
    ? Result.fail(new InvalidRoundingIncrement({ increment: String(input.increment) }))
    : Result.succeed(makePolicy(input))

/** Trusted-literal convenience. Prefer `policy` for dynamic input. */
export const policyUnsafe = (input: PolicyInput): Policy => {
  const result = policy(input)
  if (Result.isFailure(result)) throw new RangeError(formatError(result.failure))
  return result.success
}

export const toIncrement = policy

export const currencyMinorUnit = (mode: RoundingMode): Policy => makePolicy({ mode, increment: 1n })

export const cash = <C extends Currency.AnyCurrency>(
  currency: C,
  mode: RoundingMode,
): Result.Result<Policy, InvalidCurrencyDefinition> =>
  currency.cashIncrement === undefined
    ? Result.fail(
        new InvalidCurrencyDefinition({
          field: "cashIncrement",
          value: "undefined",
          reason: `${currency.code} has no cash rounding increment`,
        }),
      )
    : Result.succeed(makePolicy({ mode, increment: currency.cashIncrement }))

/**
 * Rounds `numerator / denominator` to an integer. The denominator is positive.
 * Bigint division truncates toward zero, so every negative branch is explicit.
 */
const roundRationalToInteger = (value: Rational.Rational, mode: RoundingMode): bigint => {
  const quotient = value.numerator / value.denominator
  const remainder = value.numerator % value.denominator
  if (remainder === 0n) return quotient

  const fromZero = value.numerator < 0n ? quotient - 1n : quotient + 1n
  const lower = value.numerator < 0n ? fromZero : quotient
  const upper = value.numerator < 0n ? quotient : fromZero
  const twiceRemainder = (remainder < 0n ? -remainder : remainder) * 2n

  const nearest = (tie: bigint): bigint =>
    twiceRemainder < value.denominator
      ? quotient
      : twiceRemainder > value.denominator
        ? fromZero
        : tie

  switch (mode) {
    case towardZero:
      return quotient
    case awayFromZero:
      return fromZero
    case floor:
      return lower
    case ceiling:
      return upper
    case halfTowardZero:
      return nearest(quotient)
    case halfAwayFromZero:
      return nearest(fromZero)
    case halfEven:
      return nearest(quotient % 2n === 0n ? quotient : fromZero)
    case halfOdd:
      return nearest(quotient % 2n === 0n ? fromZero : quotient)
  }
}

/** Quantizes exact minor units to an integer multiple of the policy increment. */
export const round = (value: Rational.Rational, rounding: Policy): bigint => {
  const quotient = Rational.makeUnsafe(value.numerator, value.denominator * rounding.increment)
  return roundRationalToInteger(quotient, rounding.mode) * rounding.increment
}
