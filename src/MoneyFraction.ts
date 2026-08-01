import * as Effect from "effect/Effect"
import * as Equal from "effect/Equal"
import * as Hash from "effect/Hash"
import type * as Inspectable from "effect/Inspectable"
import * as Option from "effect/Option"
import type * as Pipeable from "effect/Pipeable"
import * as Predicate from "effect/Predicate"
import * as Result from "effect/Result"
import * as Schema from "effect/Schema"
import * as SchemaGetter from "effect/SchemaGetter"
import * as SchemaIssue from "effect/SchemaIssue"

import * as Currency from "./Currency.ts"
import * as CurrencyRegistry from "./CurrencyRegistry.ts"
import {
  CurrencyMismatch,
  DivisionByZero,
  InexactMoneyFraction,
  InputTooLarge,
  InvalidDecimalString,
  InvalidIntegerString,
  InvalidRational,
  UnknownCurrency,
  formatError,
} from "./Errors.ts"
import * as Rational from "./Rational.ts"
import type * as Rounding from "./Rounding.ts"
import { round } from "./Rounding.ts"
import { DEFAULT_MAX_INTEGER_DIGITS, parseInteger } from "./internal/bigint.ts"
import { makeMoney, type Money as MoneyValue } from "./internal/moneyValue.ts"
import { MoneyFractionTypeId } from "./internal/typeIds.ts"
import { ValueObjectProto } from "./internal/valueObject.ts"

export { MoneyFractionTypeId as TypeId }
export type TypeId = typeof MoneyFractionTypeId

export interface MoneyFraction<C extends Currency.AnyCurrency = Currency.AnyCurrency>
  extends Equal.Equal, Inspectable.Inspectable, Pipeable.Pipeable {
  readonly [MoneyFractionTypeId]: TypeId
  readonly currency: C
  readonly value: Rational.Rational
  readonly _invariant: (currency: C) => C
}

export interface MoneyFractionStruct {
  readonly currency: string
  readonly numerator: string
  readonly denominator: string
}

export interface DecodeOptions {
  readonly maximumDigits?: number
}

export const isMoneyFraction = (value: unknown): value is MoneyFraction =>
  Predicate.hasProperty(value, MoneyFractionTypeId)

const Proto = {
  ...ValueObjectProto,
  [MoneyFractionTypeId]: MoneyFractionTypeId,
  [Equal.symbol](this: MoneyFraction, that: unknown): boolean {
    return (
      isMoneyFraction(that) &&
      Currency.equals(this.currency, that.currency) &&
      Rational.equals(this.value, that.value)
    )
  },
  [Hash.symbol](this: MoneyFraction): number {
    return Hash.combine(Currency.hash(this.currency))(Hash.hash(this.value))
  },
  toJSON(this: MoneyFraction): MoneyFractionStruct & { readonly _id: "MoneyFraction" } {
    return { _id: "MoneyFraction", ...toStruct(this) }
  },
} as const

export const make = <C extends Currency.AnyCurrency>(
  currency: C,
  value: Rational.Rational,
): MoneyFraction<C> =>
  // The cast is isolated to the invariant carrier; both public fields are
  // already immutable Effect value objects.
  Object.freeze(
    Object.assign(Object.create(Proto), {
      currency,
      value,
      _invariant: (input: unknown) => input,
    }),
  ) as MoneyFraction<C>

export const fromMoney = <C extends Currency.AnyCurrency>(money: MoneyValue<C>): MoneyFraction<C> =>
  make(money.currency, Rational.fromBigInt(money.minorUnits))

export const fromMajorString = <C extends Currency.AnyCurrency>(
  currency: C,
  input: string,
  options: DecodeOptions = {},
): Result.Result<MoneyFraction<C>, InvalidDecimalString | InputTooLarge> =>
  Result.map(Rational.fromDecimalString(input, options), (major) =>
    make(currency, Rational.multiply(major, Rational.fromBigInt(currency.minorPerMajor))),
  )

export const currency = <C extends Currency.AnyCurrency>(value: MoneyFraction<C>): C =>
  value.currency
export const value = <C extends Currency.AnyCurrency>(
  fraction: MoneyFraction<C>,
): Rational.Rational => fraction.value

export const add = <C extends Currency.AnyCurrency>(
  left: MoneyFraction<C>,
  right: MoneyFraction<NoInfer<C>>,
): MoneyFraction<C> => make(left.currency, Rational.add(left.value, right.value))

export const subtract = <C extends Currency.AnyCurrency>(
  left: MoneyFraction<C>,
  right: MoneyFraction<NoInfer<C>>,
): MoneyFraction<C> => make(left.currency, Rational.subtract(left.value, right.value))

export const negate = <C extends Currency.AnyCurrency>(
  fraction: MoneyFraction<C>,
): MoneyFraction<C> => make(fraction.currency, Rational.negate(fraction.value))

export const abs = <C extends Currency.AnyCurrency>(fraction: MoneyFraction<C>): MoneyFraction<C> =>
  fraction.value.numerator < 0n ? negate(fraction) : fraction

export const multiply = <C extends Currency.AnyCurrency>(
  fraction: MoneyFraction<C>,
  factor: Rational.Rational,
): MoneyFraction<C> => make(fraction.currency, Rational.multiply(fraction.value, factor))

export const divide = <C extends Currency.AnyCurrency>(
  fraction: MoneyFraction<C>,
  divisor: Rational.Rational,
): Result.Result<MoneyFraction<C>, DivisionByZero> =>
  Result.map(Rational.divide(fraction.value, divisor), (quotient) =>
    make(fraction.currency, quotient),
  )

export const compare = <C extends Currency.AnyCurrency>(
  left: MoneyFraction<C>,
  right: MoneyFraction<NoInfer<C>>,
): -1 | 0 | 1 => Rational.compare(left.value, right.value)

export const compareAny = (
  left: MoneyFraction,
  right: MoneyFraction,
): Result.Result<-1 | 0 | 1, CurrencyMismatch> =>
  Currency.equals(left.currency, right.currency)
    ? Result.succeed(Rational.compare(left.value, right.value))
    : Result.fail(
        new CurrencyMismatch({
          operation: "MoneyFraction.compareAny",
          left: Currency.fingerprint(left.currency),
          right: Currency.fingerprint(right.currency),
        }),
      )

export const isSettleable = <C extends Currency.AnyCurrency>(fraction: MoneyFraction<C>): boolean =>
  Rational.isInteger(fraction.value)

export const toMoneyExact = <C extends Currency.AnyCurrency>(
  fraction: MoneyFraction<C>,
): Result.Result<MoneyValue<C>, InexactMoneyFraction> =>
  Rational.isInteger(fraction.value)
    ? Result.succeed(makeMoney(fraction.currency, fraction.value.numerator))
    : Result.fail(
        new InexactMoneyFraction({
          currency: fraction.currency.code,
          numerator: String(fraction.value.numerator),
          denominator: String(fraction.value.denominator),
        }),
      )

/** Settlement is total because `Policy` has already validated its increment. */
export const quantize = <C extends Currency.AnyCurrency>(
  fraction: MoneyFraction<C>,
  policy: Rounding.Policy,
): MoneyValue<C> => makeMoney(fraction.currency, round(fraction.value, policy))

export const toStruct = <C extends Currency.AnyCurrency>(
  fraction: MoneyFraction<C>,
): MoneyFractionStruct => ({
  currency: fraction.currency.code,
  numerator: String(fraction.value.numerator),
  denominator: String(fraction.value.denominator),
})

/** Direct dynamic boundary decoder with structured failures before Schema wraps them. */
export const fromDynamicStruct = <C extends Currency.AnyCurrency>(
  registry: CurrencyRegistry.CurrencyRegistry<C>,
  input: MoneyFractionStruct,
  options: DecodeOptions = {},
): Result.Result<
  MoneyFraction<C>,
  UnknownCurrency | InvalidIntegerString | InputTooLarge | InvalidRational
> => {
  const resolved = Option.getOrUndefined(CurrencyRegistry.get(registry, input.currency))
  if (resolved === undefined) return Result.fail(new UnknownCurrency({ code: input.currency }))
  return Result.map(
    decodeValue(input, options.maximumDigits ?? DEFAULT_MAX_INTEGER_DIGITS),
    (decoded) => make(resolved, decoded),
  )
}

const issue = (actual: unknown, message: string) =>
  new SchemaIssue.InvalidValue(Option.some(actual), { message })

const wireForCode = (code: string) =>
  Schema.Struct({
    currency: Schema.Literal(code),
    numerator: Schema.String,
    denominator: Schema.String,
  }).annotate({
    identifier: `${code}MoneyFractionStruct`,
    description: "exact fractional minor units encoded with decimal integer strings",
  })

const dynamicWire = Schema.Struct({
  currency: Schema.String,
  numerator: Schema.String,
  denominator: Schema.String,
}).annotate({ identifier: "DynamicMoneyFractionStruct" })

type DecodeFailure = InvalidIntegerString | InputTooLarge | InvalidRational

const decodeValue = (
  input: MoneyFractionStruct,
  maximumDigits: number,
): Result.Result<Rational.Rational, DecodeFailure> =>
  Result.gen(function* () {
    const numerator = yield* parseInteger(input.numerator, maximumDigits)
    const denominator = yield* parseInteger(input.denominator, maximumDigits)
    return yield* Rational.make(numerator, denominator)
  })

const transformation = <C extends Currency.AnyCurrency>(definition: C, maximumDigits: number) => ({
  decode: SchemaGetter.transformOrFail((input: MoneyFractionStruct) =>
    Result.match(decodeValue(input, maximumDigits), {
      onFailure: (error) => Effect.fail(issue(input, formatError(error))),
      onSuccess: (decoded) => Effect.succeed(make(definition, decoded)),
    }),
  ),
  encode: SchemaGetter.transform<MoneyFractionStruct, MoneyFraction<C>>(toStruct),
})

export const MoneyFraction = <C extends Currency.AnyCurrency>(definition: C) =>
  Schema.declare(
    (input): input is MoneyFraction<C> =>
      isMoneyFraction(input) && Currency.equals(input.currency, definition),
    {
      identifier: `${definition.code}MoneyFraction`,
      toCodecJson: () =>
        Schema.link<MoneyFraction<C>>()(
          wireForCode(definition.code),
          transformation(definition, DEFAULT_MAX_INTEGER_DIGITS),
        ),
    },
  )

export const MoneyFractionFromStruct = <C extends Currency.AnyCurrency>(
  definition: C,
  options: DecodeOptions = {},
) =>
  wireForCode(definition.code)
    .pipe(
      Schema.decodeTo(
        MoneyFraction(definition),
        transformation(definition, options.maximumDigits ?? DEFAULT_MAX_INTEGER_DIGITS),
      ),
    )
    .annotate({ identifier: `${definition.code}MoneyFractionFromStruct` })

export const MoneyFractionFromDynamicStruct = <C extends Currency.AnyCurrency>(
  registry: CurrencyRegistry.CurrencyRegistry<C>,
  options: DecodeOptions = {},
) => {
  const target = Schema.declare((input): input is MoneyFraction<C> => isMoneyFraction(input), {
    identifier: "DynamicMoneyFraction",
  })
  const maximumDigits = options.maximumDigits ?? DEFAULT_MAX_INTEGER_DIGITS
  return dynamicWire.pipe(
    Schema.decodeTo(target, {
      decode: SchemaGetter.transformOrFail((input: MoneyFractionStruct) =>
        Result.match(fromDynamicStruct(registry, input, { maximumDigits }), {
          onFailure: (error) => Effect.fail(issue(input, formatError(error))),
          onSuccess: Effect.succeed,
        }),
      ),
      encode: SchemaGetter.transform<MoneyFractionStruct, MoneyFraction<C>>(toStruct),
    }),
  )
}
