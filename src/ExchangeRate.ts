import * as DateTime from "effect/DateTime"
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
import {
  ExchangeRateCurrencyMismatch,
  InputTooLarge,
  InvalidExchangeRate,
  InvalidIntegerString,
  InvalidRational,
  formatError,
} from "./Errors.ts"
import * as Money from "./Money.ts"
import * as MoneyFraction from "./MoneyFraction.ts"
import * as Rational from "./Rational.ts"
import type * as Rounding from "./Rounding.ts"
import { DEFAULT_MAX_INTEGER_DIGITS, parseInteger } from "./internal/bigint.ts"
import { ExchangeRateQuoteTypeId, ExchangeRateTypeId } from "./internal/typeIds.ts"
import { ValueObjectProto } from "./internal/valueObject.ts"

export { ExchangeRateTypeId as TypeId, ExchangeRateQuoteTypeId as QuoteTypeId }
export type TypeId = typeof ExchangeRateTypeId
export type QuoteTypeId = typeof ExchangeRateQuoteTypeId

export type RateKind = "mid" | "bid" | "ask" | "settlement"

export interface ExchangeRate<
  From extends Currency.AnyCurrency = Currency.AnyCurrency,
  To extends Currency.AnyCurrency = Currency.AnyCurrency,
>
  extends Equal.Equal, Inspectable.Inspectable, Pipeable.Pipeable {
  readonly [ExchangeRateTypeId]: TypeId
  readonly from: From
  readonly to: To
  readonly rate: Rational.Rational
  readonly _invariant: (pair: readonly [From, To]) => readonly [From, To]
}

export interface ExchangeRateInput<
  From extends Currency.AnyCurrency,
  To extends Currency.AnyCurrency,
> {
  readonly from: From
  readonly to: To
  readonly rate: Rational.Rational
}

export interface ExchangeRateStruct {
  readonly from: string
  readonly to: string
  readonly numerator: string
  readonly denominator: string
}

export interface ExchangeRateQuote<
  From extends Currency.AnyCurrency = Currency.AnyCurrency,
  To extends Currency.AnyCurrency = Currency.AnyCurrency,
>
  extends Equal.Equal, Inspectable.Inspectable, Pipeable.Pipeable {
  readonly [ExchangeRateQuoteTypeId]: QuoteTypeId
  readonly rate: ExchangeRate<From, To>
  readonly observedAt: DateTime.Utc
  readonly source: string
  readonly kind: RateKind
  readonly _invariant: (pair: readonly [From, To]) => readonly [From, To]
}

export interface QuoteInput<From extends Currency.AnyCurrency, To extends Currency.AnyCurrency> {
  readonly rate: ExchangeRate<From, To>
  readonly observedAt: DateTime.Utc
  readonly source: string
  readonly kind: RateKind
}

export interface ExchangeRateQuoteStruct {
  readonly rate: ExchangeRateStruct
  readonly observedAt: string
  readonly source: string
  readonly kind: RateKind
}

export const isExchangeRate = (value: unknown): value is ExchangeRate =>
  Predicate.hasProperty(value, ExchangeRateTypeId)
export const isExchangeRateQuote = (value: unknown): value is ExchangeRateQuote =>
  Predicate.hasProperty(value, ExchangeRateQuoteTypeId)

const RateProto = {
  ...ValueObjectProto,
  [ExchangeRateTypeId]: ExchangeRateTypeId,
  [Equal.symbol](this: ExchangeRate, that: unknown): boolean {
    return (
      isExchangeRate(that) &&
      Currency.equals(this.from, that.from) &&
      Currency.equals(this.to, that.to) &&
      Rational.equals(this.rate, that.rate)
    )
  },
  [Hash.symbol](this: ExchangeRate): number {
    return Hash.combine(Hash.combine(Currency.hash(this.from))(Currency.hash(this.to)))(
      Hash.hash(this.rate),
    )
  },
  toJSON(this: ExchangeRate): ExchangeRateStruct & { readonly _id: "ExchangeRate" } {
    return { _id: "ExchangeRate", ...toStruct(this) }
  },
} as const

const QuoteProto = {
  ...ValueObjectProto,
  [ExchangeRateQuoteTypeId]: ExchangeRateQuoteTypeId,
  [Equal.symbol](this: ExchangeRateQuote, that: unknown): boolean {
    return (
      isExchangeRateQuote(that) &&
      Equal.equals(this.rate, that.rate) &&
      Equal.equals(this.observedAt, that.observedAt) &&
      this.source === that.source &&
      this.kind === that.kind
    )
  },
  [Hash.symbol](this: ExchangeRateQuote): number {
    return Hash.combine(Hash.combine(Hash.hash(this.rate))(Hash.hash(this.observedAt)))(
      Hash.string(`${this.kind}|${this.source}`),
    )
  },
  toJSON(this: ExchangeRateQuote) {
    return {
      _id: "ExchangeRateQuote",
      rate: toStruct(this.rate),
      observedAt: DateTime.formatIso(this.observedAt),
      source: this.source,
      kind: this.kind,
    }
  },
} as const

const unsafeRate = <From extends Currency.AnyCurrency, To extends Currency.AnyCurrency>(
  input: ExchangeRateInput<From, To>,
): ExchangeRate<From, To> =>
  Object.freeze(
    Object.assign(Object.create(RateProto), {
      ...input,
      _invariant: (value: unknown) => value,
    }),
  ) as ExchangeRate<From, To>

export const make = <From extends Currency.AnyCurrency, To extends Currency.AnyCurrency>(
  input: ExchangeRateInput<From, To>,
): Result.Result<ExchangeRate<From, To>, InvalidExchangeRate> =>
  input.rate.numerator <= 0n
    ? Result.fail(
        new InvalidExchangeRate({
          from: input.from.code,
          to: input.to.code,
          numerator: String(input.rate.numerator),
          denominator: String(input.rate.denominator),
          reason: "exchange rates must be strictly positive",
        }),
      )
    : Result.succeed(unsafeRate(input))

export const makeUnsafe = <From extends Currency.AnyCurrency, To extends Currency.AnyCurrency>(
  input: ExchangeRateInput<From, To>,
): ExchangeRate<From, To> => {
  const result = make(input)
  if (Result.isFailure(result)) throw new RangeError(formatError(result.failure))
  return result.success
}

export const identity = <C extends Currency.AnyCurrency>(currency: C): ExchangeRate<C, C> =>
  unsafeRate({ from: currency, to: currency, rate: Rational.one })

export const invert = <From extends Currency.AnyCurrency, To extends Currency.AnyCurrency>(
  value: ExchangeRate<From, To>,
): ExchangeRate<To, From> =>
  unsafeRate({
    from: value.to,
    to: value.from,
    rate: Rational.makeUnsafe(value.rate.denominator, value.rate.numerator),
  })

export const compose = <
  A extends Currency.AnyCurrency,
  B extends Currency.AnyCurrency,
  C extends Currency.AnyCurrency,
>(
  first: ExchangeRate<A, B>,
  second: ExchangeRate<NoInfer<B>, C>,
): ExchangeRate<A, C> =>
  unsafeRate({ from: first.from, to: second.to, rate: Rational.multiply(first.rate, second.rate) })

export const composeAny = (
  first: ExchangeRate,
  second: ExchangeRate,
): Result.Result<ExchangeRate, ExchangeRateCurrencyMismatch> =>
  Currency.equals(first.to, second.from)
    ? Result.succeed(
        unsafeRate({
          from: first.from,
          to: second.to,
          rate: Rational.multiply(first.rate, second.rate),
        }),
      )
    : Result.fail(
        new ExchangeRateCurrencyMismatch({
          leftTo: Currency.fingerprint(first.to),
          rightFrom: Currency.fingerprint(second.from),
        }),
      )

/** Exact subdivision-aware conversion; no settlement or rounding occurs. */
export const convertExact = <From extends Currency.AnyCurrency, To extends Currency.AnyCurrency>(
  exchangeRate: ExchangeRate<From, To>,
  money: Money.Money<NoInfer<From>>,
): MoneyFraction.MoneyFraction<To> => {
  const sourceMinor = Rational.fromBigInt(money.minorUnits)
  const targetMinor = Rational.multiply(
    Rational.multiply(sourceMinor, exchangeRate.rate),
    Rational.makeUnsafe(exchangeRate.to.minorPerMajor, exchangeRate.from.minorPerMajor),
  )
  return MoneyFraction.make(exchangeRate.to, targetMinor)
}

export const convert = <From extends Currency.AnyCurrency, To extends Currency.AnyCurrency>(
  exchangeRate: ExchangeRate<From, To>,
  money: Money.Money<NoInfer<From>>,
  policy: Rounding.Policy,
): Money.Money<To> => MoneyFraction.quantize(convertExact(exchangeRate, money), policy)

export const quote = <From extends Currency.AnyCurrency, To extends Currency.AnyCurrency>(
  input: QuoteInput<From, To>,
): ExchangeRateQuote<From, To> =>
  Object.freeze(
    Object.assign(Object.create(QuoteProto), {
      ...input,
      _invariant: (value: unknown) => value,
    }),
  ) as ExchangeRateQuote<From, To>

export const toStruct = <From extends Currency.AnyCurrency, To extends Currency.AnyCurrency>(
  value: ExchangeRate<From, To>,
): ExchangeRateStruct => ({
  from: value.from.code,
  to: value.to.code,
  numerator: String(value.rate.numerator),
  denominator: String(value.rate.denominator),
})

const issue = (actual: unknown, message: string) =>
  new SchemaIssue.InvalidValue(Option.some(actual), { message })

const wire = (from: string, to: string) =>
  Schema.Struct({
    from: Schema.Literal(from),
    to: Schema.Literal(to),
    numerator: Schema.String,
    denominator: Schema.String,
  }).annotate({ identifier: `${from}To${to}ExchangeRateStruct` })

type DecodeError = InvalidIntegerString | InputTooLarge | InvalidRational | InvalidExchangeRate

const decodeRate = <From extends Currency.AnyCurrency, To extends Currency.AnyCurrency>(
  from: From,
  to: To,
  input: ExchangeRateStruct,
): Result.Result<ExchangeRate<From, To>, DecodeError> =>
  Result.gen(function* () {
    const numerator = yield* parseInteger(input.numerator, DEFAULT_MAX_INTEGER_DIGITS)
    const denominator = yield* parseInteger(input.denominator, DEFAULT_MAX_INTEGER_DIGITS)
    const rate = yield* Rational.make(numerator, denominator)
    return yield* make({ from, to, rate })
  })

const transformation = <From extends Currency.AnyCurrency, To extends Currency.AnyCurrency>(
  from: From,
  to: To,
) => ({
  decode: SchemaGetter.transformOrFail((input: ExchangeRateStruct) =>
    Result.match(decodeRate(from, to, input), {
      onFailure: (error) => Effect.fail(issue(input, formatError(error))),
      onSuccess: Effect.succeed,
    }),
  ),
  encode: SchemaGetter.transform<ExchangeRateStruct, ExchangeRate<From, To>>(toStruct),
})

export const ExchangeRate = <From extends Currency.AnyCurrency, To extends Currency.AnyCurrency>(
  from: From,
  to: To,
) =>
  Schema.declare(
    (input): input is ExchangeRate<From, To> =>
      isExchangeRate(input) && Currency.equals(input.from, from) && Currency.equals(input.to, to),
    {
      identifier: `${from.code}To${to.code}ExchangeRate`,
      toCodecJson: () =>
        Schema.link<ExchangeRate<From, To>>()(wire(from.code, to.code), transformation(from, to)),
    },
  )

export const ExchangeRateFromStruct = <
  From extends Currency.AnyCurrency,
  To extends Currency.AnyCurrency,
>(
  from: From,
  to: To,
) =>
  wire(from.code, to.code)
    .pipe(Schema.decodeTo(ExchangeRate(from, to), transformation(from, to)))
    .annotate({ identifier: `${from.code}To${to.code}ExchangeRateFromStruct` })

const quoteWire = <From extends Currency.AnyCurrency, To extends Currency.AnyCurrency>(
  from: From,
  to: To,
) =>
  Schema.Struct({
    rate: ExchangeRateFromStruct(from, to),
    observedAt: Schema.DateTimeUtcFromString,
    source: Schema.String,
    kind: Schema.Literals(["mid", "bid", "ask", "settlement"]),
  }).annotate({ identifier: `${from.code}To${to.code}ExchangeRateQuoteStruct` })

export const ExchangeRateQuote = <
  From extends Currency.AnyCurrency,
  To extends Currency.AnyCurrency,
>(
  from: From,
  to: To,
) => {
  const target = Schema.declare(
    (input): input is ExchangeRateQuote<From, To> =>
      isExchangeRateQuote(input) &&
      Currency.equals(input.rate.from, from) &&
      Currency.equals(input.rate.to, to),
    { identifier: `${from.code}To${to.code}ExchangeRateQuote` },
  )
  return quoteWire(from, to).pipe(
    Schema.decodeTo(target, {
      decode: SchemaGetter.transform<ExchangeRateQuote<From, To>, QuoteInput<From, To>>((input) =>
        quote(input),
      ),
      encode: SchemaGetter.transform<QuoteInput<From, To>, ExchangeRateQuote<From, To>>(
        (input) => ({
          rate: input.rate,
          observedAt: input.observedAt,
          source: input.source,
          kind: input.kind,
        }),
      ),
    }),
  )
}

export const ExchangeRateQuoteFromStruct = ExchangeRateQuote
