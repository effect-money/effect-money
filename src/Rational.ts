import * as Effect from "effect/Effect"
import * as Equal from "effect/Equal"
import * as Equivalence_ from "effect/Equivalence"
import * as Function from "effect/Function"
import * as Hash from "effect/Hash"
import type * as Inspectable from "effect/Inspectable"
import * as Option from "effect/Option"
import * as Order_ from "effect/Order"
import type * as Ordering from "effect/Ordering"
import type * as Pipeable from "effect/Pipeable"
import * as Predicate from "effect/Predicate"
import * as Result from "effect/Result"
import * as Schema from "effect/Schema"
import * as SchemaGetter from "effect/SchemaGetter"
import * as SchemaIssue from "effect/SchemaIssue"

import {
  DivisionByZero,
  InputTooLarge,
  InvalidDecimalString,
  InvalidIntegerString,
  InvalidRational,
  formatError,
} from "./Errors.ts"
import {
  DEFAULT_MAX_INTEGER_DIGITS,
  abs as bigintAbs,
  compare as compareBigInt,
  gcd,
  parseInteger,
} from "./internal/bigint.ts"
import { denominatorForScale, parseDecimal } from "./internal/decimal.ts"
import { RationalTypeId } from "./internal/typeIds.ts"
import { ValueObjectProto } from "./internal/valueObject.ts"

export { DEFAULT_MAX_INTEGER_DIGITS }
export { RationalTypeId as TypeId }
export type TypeId = typeof RationalTypeId

/** A canonical arbitrary-precision rational number. */
export interface Rational extends Equal.Equal, Inspectable.Inspectable, Pipeable.Pipeable {
  readonly [RationalTypeId]: TypeId
  readonly numerator: bigint
  readonly denominator: bigint
}

export interface DecodeLimits {
  readonly maximumDigits?: number
}

export interface RationalStruct {
  readonly numerator: string
  readonly denominator: string
}

export const isRational = (value: unknown): value is Rational =>
  Predicate.hasProperty(value, RationalTypeId)

const Proto = {
  ...ValueObjectProto,
  [RationalTypeId]: RationalTypeId,
  [Equal.symbol](this: Rational, that: unknown): boolean {
    return isRational(that) && equals(this, that)
  },
  [Hash.symbol](this: Rational): number {
    return Hash.combine(Hash.hash(this.numerator))(Hash.hash(this.denominator))
  },
  toJSON(this: Rational): RationalStruct & { readonly _id: "Rational" } {
    return { _id: "Rational", ...toStruct(this) }
  },
} as const

/** Internal only: callers prove the pair is reduced and has a positive denominator. */
const ofReduced = (numerator: bigint, denominator: bigint): Rational =>
  Object.freeze(Object.assign(Object.create(Proto), { numerator, denominator }))

/**
 * Domain: denominator is non-zero. Result: the unique reduced representative
 * with positive denominator. Invariant: gcd(abs(n), d) = 1 and zero is 0/1.
 */
const normalize = (numerator: bigint, denominator: bigint): Rational => {
  const sign = denominator < 0n ? -1n : 1n
  const n = numerator * sign
  const d = denominator * sign
  if (n === 0n) return ofReduced(0n, 1n)
  const divisor = gcd(n, d)
  return ofReduced(n / divisor, d / divisor)
}

export const make = (
  numerator: bigint,
  denominator: bigint = 1n,
): Result.Result<Rational, InvalidRational> =>
  denominator === 0n
    ? Result.fail(
        new InvalidRational({
          numerator: String(numerator),
          denominator: "0",
          reason: "denominator must be non-zero",
        }),
      )
    : Result.succeed(normalize(numerator, denominator))

/** Trusted-literal constructor. Throws only when the denominator is zero. */
export const makeUnsafe = (numerator: bigint, denominator: bigint = 1n): Rational => {
  if (denominator === 0n) {
    throw new RangeError("Rational.makeUnsafe: denominator must be non-zero")
  }
  return normalize(numerator, denominator)
}

export const fromBigInt = (value: bigint): Rational => ofReduced(value, 1n)

export const fromSafeInteger = (value: number): Result.Result<Rational, InvalidRational> =>
  Number.isSafeInteger(value)
    ? Result.succeed(fromBigInt(BigInt(value)))
    : Result.fail(
        new InvalidRational({
          numerator: String(value),
          denominator: "1",
          reason: "value must be a safe integer",
        }),
      )

export const fromDecimalString = (
  input: string,
  options: DecodeLimits = {},
): Result.Result<Rational, InvalidDecimalString | InputTooLarge> =>
  Result.map(parseDecimal(input, options.maximumDigits ?? DEFAULT_MAX_INTEGER_DIGITS), (parts) =>
    normalize(parts.coefficient, denominatorForScale(parts.scale)),
  )

export const zero: Rational = fromBigInt(0n)
export const one: Rational = fromBigInt(1n)

export const add: {
  (right: Rational): (left: Rational) => Rational
  (left: Rational, right: Rational): Rational
} = Function.dual(
  2,
  (left: Rational, right: Rational): Rational =>
    normalize(
      left.numerator * right.denominator + right.numerator * left.denominator,
      left.denominator * right.denominator,
    ),
)

export const subtract: {
  (right: Rational): (left: Rational) => Rational
  (left: Rational, right: Rational): Rational
} = Function.dual(
  2,
  (left: Rational, right: Rational): Rational =>
    normalize(
      left.numerator * right.denominator - right.numerator * left.denominator,
      left.denominator * right.denominator,
    ),
)

export const multiply: {
  (right: Rational): (left: Rational) => Rational
  (left: Rational, right: Rational): Rational
} = Function.dual(2, (left: Rational, right: Rational): Rational => {
  // Cross-cancellation bounds intermediate products without changing semantics.
  const leftDivisor = gcd(left.numerator, right.denominator)
  const rightDivisor = gcd(right.numerator, left.denominator)
  return ofReduced(
    (left.numerator / leftDivisor) * (right.numerator / rightDivisor),
    (left.denominator / rightDivisor) * (right.denominator / leftDivisor),
  )
})

export const reciprocal = (value: Rational): Result.Result<Rational, DivisionByZero> =>
  value.numerator === 0n
    ? Result.fail(new DivisionByZero({ operation: "Rational.reciprocal" }))
    : Result.succeed(normalize(value.denominator, value.numerator))

export const divide: {
  (divisor: Rational): (dividend: Rational) => Result.Result<Rational, DivisionByZero>
  (dividend: Rational, divisor: Rational): Result.Result<Rational, DivisionByZero>
} = Function.dual(2, (dividend: Rational, divisor: Rational) =>
  divisor.numerator === 0n
    ? Result.fail(new DivisionByZero({ operation: "Rational.divide" }))
    : Result.succeed(
        normalize(
          dividend.numerator * divisor.denominator,
          dividend.denominator * divisor.numerator,
        ),
      ),
)

export const negate = (value: Rational): Rational =>
  value.numerator === 0n ? zero : ofReduced(-value.numerator, value.denominator)

export const abs = (value: Rational): Rational => (value.numerator < 0n ? negate(value) : value)

export const compare: {
  (right: Rational): (left: Rational) => Ordering.Ordering
  (left: Rational, right: Rational): Ordering.Ordering
} = Function.dual(
  2,
  (left: Rational, right: Rational): Ordering.Ordering =>
    compareBigInt(left.numerator * right.denominator, right.numerator * left.denominator),
)

export const equals: {
  (right: Rational): (left: Rational) => boolean
  (left: Rational, right: Rational): boolean
} = Function.dual(
  2,
  (left: Rational, right: Rational): boolean =>
    left.numerator === right.numerator && left.denominator === right.denominator,
)

export const Equivalence: Equivalence_.Equivalence<Rational> = Equivalence_.make(equals)
export const Order: Order_.Order<Rational> = Order_.make(compare)

export const sign = (value: Rational): Ordering.Ordering =>
  value.numerator < 0n ? -1 : value.numerator > 0n ? 1 : 0

/** Truncation toward zero. JavaScript bigint division has exactly this law. */
export const truncate = (value: Rational): bigint => value.numerator / value.denominator

export const floor = (value: Rational): bigint => {
  const quotient = truncate(value)
  return value.numerator < 0n && value.numerator % value.denominator !== 0n
    ? quotient - 1n
    : quotient
}

export const ceiling = (value: Rational): bigint => {
  const quotient = truncate(value)
  return value.numerator > 0n && value.numerator % value.denominator !== 0n
    ? quotient + 1n
    : quotient
}

export const isZero = (value: Rational): boolean => value.numerator === 0n
export const isInteger = (value: Rational): boolean => value.denominator === 1n

export const toBigIntExact = (value: Rational): Option.Option<bigint> =>
  isInteger(value) ? Option.some(value.numerator) : Option.none()

const factorCount = (input: bigint, prime: bigint): readonly [bigint, number] => {
  let rest = input
  let count = 0
  while (rest % prime === 0n) {
    rest /= prime
    count += 1
  }
  return [rest, count]
}

/** Returns the exact finite base-10 expansion, or None for recurring decimals. */
export const toDecimalStringExact = (value: Rational): Option.Option<string> => {
  if (value.denominator === 1n) return Option.some(String(value.numerator))
  const [withoutTwos, twos] = factorCount(value.denominator, 2n)
  const [rest, fives] = factorCount(withoutTwos, 5n)
  if (rest !== 1n) return Option.none()

  const scale = Math.max(twos, fives)
  const magnitude = bigintAbs(value.numerator)
  const digits = ((magnitude * 10n ** BigInt(scale)) / value.denominator)
    .toString()
    .padStart(scale + 1, "0")
  const point = digits.length - scale
  let rendered = `${digits.slice(0, point)}.${digits.slice(point)}`
  rendered = rendered.replace(/0+$/, "").replace(/\.$/, "")
  return Option.some(value.numerator < 0n ? `-${rendered}` : rendered)
}

export const toStruct = (value: Rational): RationalStruct => ({
  numerator: String(value.numerator),
  denominator: String(value.denominator),
})

const parseStruct = (
  input: RationalStruct,
  maximumDigits: number,
): Result.Result<Rational, InvalidIntegerString | InputTooLarge | InvalidRational> =>
  Result.gen(function* () {
    const numerator = yield* parseInteger(input.numerator, maximumDigits)
    const denominator = yield* parseInteger(input.denominator, maximumDigits)
    return yield* make(numerator, denominator)
  })

const issue = (actual: unknown, message: string) =>
  new SchemaIssue.InvalidValue(Option.some(actual), { message })

const structSchema = Schema.Struct({
  numerator: Schema.String,
  denominator: Schema.String,
}).annotate({
  identifier: "RationalStruct",
  description: "a reduced exact rational encoded with decimal integer strings",
})

const fromStructTransformation = (maximumDigits: number) => ({
  decode: SchemaGetter.transformOrFail((input: RationalStruct) =>
    Result.match(parseStruct(input, maximumDigits), {
      onFailure: (error) => Effect.fail(issue(input, formatError(error))),
      onSuccess: Effect.succeed,
    }),
  ),
  encode: SchemaGetter.transform(toStruct),
})

const fromDecimalTransformation = (maximumDigits: number) => ({
  decode: SchemaGetter.transformOrFail((input: string) =>
    Result.match(fromDecimalString(input, { maximumDigits }), {
      onFailure: (error) => Effect.fail(issue(input, formatError(error))),
      onSuccess: Effect.succeed,
    }),
  ),
  encode: SchemaGetter.transformOrFail((value: Rational) =>
    Option.match(toDecimalStringExact(value), {
      onNone: () => Effect.fail(issue(value, "rational has no finite base-10 expansion")),
      onSome: Effect.succeed,
    }),
  ),
})

/** Identity schema; its JSON codec is the canonical numerator/denominator struct. */
export const Rational = Schema.declare(isRational, {
  identifier: "Rational",
  toFormatter: () => (value) => `${value.numerator}/${value.denominator}`,
  toEquivalence: () => Equivalence,
  toArbitrary: () => (fc) =>
    fc
      .tuple(fc.bigInt(), fc.bigInt({ min: 1n }))
      .map(([numerator, denominator]) => makeUnsafe(numerator, denominator)),
  toCodecJson: () =>
    Schema.link<Rational>()(structSchema, fromStructTransformation(DEFAULT_MAX_INTEGER_DIGITS)),
})

export const RationalFromStructWith = (options: DecodeLimits = {}) =>
  structSchema
    .pipe(
      Schema.decodeTo(
        Rational,
        fromStructTransformation(options.maximumDigits ?? DEFAULT_MAX_INTEGER_DIGITS),
      ),
    )
    .annotate({ identifier: "RationalFromStruct" })

export const RationalFromStruct = RationalFromStructWith()

export const RationalFromDecimalStringWith = (options: DecodeLimits = {}) =>
  Schema.String.annotate({
    description: "a strict finite base-10 decimal decoded exactly as a Rational",
  })
    .pipe(
      Schema.decodeTo(
        Rational,
        fromDecimalTransformation(options.maximumDigits ?? DEFAULT_MAX_INTEGER_DIGITS),
      ),
    )
    .annotate({ identifier: "RationalFromDecimalString" })

export const RationalFromDecimalString = RationalFromDecimalStringWith()
