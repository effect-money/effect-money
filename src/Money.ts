import * as Effect from "effect/Effect"
import * as Equal from "effect/Equal"
import * as Option from "effect/Option"
import * as Order_ from "effect/Order"
import * as Result from "effect/Result"
import * as Schema from "effect/Schema"
import * as SchemaGetter from "effect/SchemaGetter"
import * as SchemaIssue from "effect/SchemaIssue"

import * as Currency from "./Currency.ts"
import * as CurrencyRegistry from "./CurrencyRegistry.ts"
import {
  CurrencyMismatch,
  DivisionByZero,
  InexactMinorUnit,
  InputTooLarge,
  InvalidDecimalString,
  InvalidIntegerString,
  UnknownCurrency,
  formatError,
} from "./Errors.ts"
import * as MoneyFraction from "./MoneyFraction.ts"
import * as Rational from "./Rational.ts"
import { allocateMinorUnits, type AllocationError } from "./internal/allocation.ts"
import { DEFAULT_MAX_INTEGER_DIGITS, parseInteger, pow10 } from "./internal/bigint.ts"
import { isMoney, makeMoney, type Money as MoneyValue } from "./internal/moneyValue.ts"
import { MoneyTypeId } from "./internal/typeIds.ts"

export { MoneyTypeId as TypeId, isMoney }
export type TypeId = typeof MoneyTypeId
export type Money<C extends Currency.AnyCurrency = Currency.AnyCurrency> = MoneyValue<C>

export interface MoneyStruct {
  readonly currency: string
  readonly amount: string
}

export interface DecodeOptions {
  readonly maximumDigits?: number
}

export const make = makeMoney
export const fromMinorUnits = makeMoney

export const zero = <C extends Currency.AnyCurrency>(currency: C): Money<C> =>
  makeMoney(currency, 0n)

export const fromMinorString = <C extends Currency.AnyCurrency>(
  currency: C,
  input: string,
  options: DecodeOptions = {},
): Result.Result<Money<C>, InvalidIntegerString | InputTooLarge> =>
  Result.map(parseInteger(input, options.maximumDigits ?? DEFAULT_MAX_INTEGER_DIGITS), (minor) =>
    makeMoney(currency, minor),
  )

export const fromMajorString = <C extends Currency.AnyCurrency>(
  currency: C,
  input: string,
  options: DecodeOptions = {},
): Result.Result<Money<C>, InvalidDecimalString | InputTooLarge | InexactMinorUnit> =>
  Result.flatMap(Rational.fromDecimalString(input, options), (major) => {
    const minor = Rational.multiply(major, Rational.fromBigInt(currency.minorPerMajor))
    return Rational.isInteger(minor)
      ? Result.succeed(makeMoney(currency, minor.numerator))
      : Result.fail(
          new InexactMinorUnit({
            currency: currency.code,
            input,
            numerator: String(minor.numerator),
            denominator: String(minor.denominator),
          }),
        )
  })

export const currency = <C extends Currency.AnyCurrency>(money: Money<C>): C => money.currency
export const minorUnits = (money: Money): bigint => money.minorUnits
export const toMinorString = (money: Money): string => String(money.minorUnits)

/** Canonical exact major-unit output with the currency's declared display digits. */
export const toMajorString = <C extends Currency.AnyCurrency>(money: Money<C>): string => {
  const digits = money.currency.displayDigits
  if (digits === 0) return String(money.minorUnits)
  const factor = pow10(digits) / money.currency.minorPerMajor
  const negative = money.minorUnits < 0n
  const coefficient = (negative ? -money.minorUnits : money.minorUnits) * factor
  const text = coefficient.toString().padStart(digits + 1, "0")
  const point = text.length - digits
  return `${negative ? "-" : ""}${text.slice(0, point)}.${text.slice(point)}`
}

export const add = <C extends Currency.AnyCurrency>(
  left: Money<C>,
  right: Money<NoInfer<C>>,
): Money<C> => makeMoney(left.currency, left.minorUnits + right.minorUnits)

export const subtract = <C extends Currency.AnyCurrency>(
  left: Money<C>,
  right: Money<NoInfer<C>>,
): Money<C> => makeMoney(left.currency, left.minorUnits - right.minorUnits)

const mismatch = (operation: string, left: Money, right: Money): CurrencyMismatch =>
  new CurrencyMismatch({
    operation,
    left: Currency.fingerprint(left.currency),
    right: Currency.fingerprint(right.currency),
  })

export const addAny = (left: Money, right: Money): Result.Result<Money, CurrencyMismatch> =>
  Currency.equals(left.currency, right.currency)
    ? Result.succeed(makeMoney(left.currency, left.minorUnits + right.minorUnits))
    : Result.fail(mismatch("Money.addAny", left, right))

export const subtractAny = (left: Money, right: Money): Result.Result<Money, CurrencyMismatch> =>
  Currency.equals(left.currency, right.currency)
    ? Result.succeed(makeMoney(left.currency, left.minorUnits - right.minorUnits))
    : Result.fail(mismatch("Money.subtractAny", left, right))

export const sum = <C extends Currency.AnyCurrency>(
  currencyDefinition: C,
  values: Iterable<Money<NoInfer<C>>>,
): Money<C> => {
  let total = 0n
  for (const value of values) total += value.minorUnits
  return makeMoney(currencyDefinition, total)
}

export const sumNonEmpty = <C extends Currency.AnyCurrency>(
  values: readonly [Money<C>, ...Array<Money<NoInfer<C>>>],
): Money<C> => sum(values[0].currency, values)

export const negate = <C extends Currency.AnyCurrency>(money: Money<C>): Money<C> =>
  money.minorUnits === 0n ? money : makeMoney(money.currency, -money.minorUnits)

export const abs = <C extends Currency.AnyCurrency>(money: Money<C>): Money<C> =>
  money.minorUnits < 0n ? negate(money) : money

export const compare = <C extends Currency.AnyCurrency>(
  left: Money<C>,
  right: Money<NoInfer<C>>,
): -1 | 0 | 1 =>
  left.minorUnits < right.minorUnits ? -1 : left.minorUnits > right.minorUnits ? 1 : 0

export const compareAny = (
  left: Money,
  right: Money,
): Result.Result<-1 | 0 | 1, CurrencyMismatch> =>
  Currency.equals(left.currency, right.currency)
    ? Result.succeed(
        left.minorUnits < right.minorUnits ? -1 : left.minorUnits > right.minorUnits ? 1 : 0,
      )
    : Result.fail(mismatch("Money.compareAny", left, right))

export const Order = <C extends Currency.AnyCurrency>(): Order_.Order<Money<C>> =>
  Order_.make(compare)

export const min = <C extends Currency.AnyCurrency>(
  left: Money<C>,
  right: Money<NoInfer<C>>,
): Money<C> => (compare(left, right) <= 0 ? left : right)
export const max = <C extends Currency.AnyCurrency>(
  left: Money<C>,
  right: Money<NoInfer<C>>,
): Money<C> => (compare(left, right) >= 0 ? left : right)

export const isZero = (money: Money): boolean => money.minorUnits === 0n
export const isPositive = (money: Money): boolean => money.minorUnits > 0n
export const isNegative = (money: Money): boolean => money.minorUnits < 0n

export const multiply = <C extends Currency.AnyCurrency>(
  money: Money<C>,
  factor: Rational.Rational,
): MoneyFraction.MoneyFraction<C> =>
  MoneyFraction.make(
    money.currency,
    Rational.multiply(Rational.fromBigInt(money.minorUnits), factor),
  )

export const divide = <C extends Currency.AnyCurrency>(
  money: Money<C>,
  divisor: Rational.Rational,
): Result.Result<MoneyFraction.MoneyFraction<C>, DivisionByZero> =>
  Result.map(Rational.divide(Rational.fromBigInt(money.minorUnits), divisor), (value) =>
    MoneyFraction.make(money.currency, value),
  )

export const ratio = <C extends Currency.AnyCurrency>(
  numerator: Money<C>,
  denominator: Money<NoInfer<C>>,
): Result.Result<Rational.Rational, DivisionByZero> =>
  denominator.minorUnits === 0n
    ? Result.fail(new DivisionByZero({ operation: "Money.ratio" }))
    : Result.succeed(Rational.makeUnsafe(numerator.minorUnits, denominator.minorUnits))

export const allocate = <C extends Currency.AnyCurrency>(
  amount: Money<C>,
  weights: ReadonlyArray<bigint>,
): Result.Result<readonly [Money<C>, ...Array<Money<C>>], AllocationError> =>
  Result.map(
    allocateMinorUnits(amount.minorUnits, weights),
    (shares) =>
      shares.map((share) => makeMoney(amount.currency, share)) as [Money<C>, ...Array<Money<C>>],
  )

export const toStruct = <C extends Currency.AnyCurrency>(money: Money<C>): MoneyStruct => ({
  currency: money.currency.code,
  amount: String(money.minorUnits),
})

/** Direct dynamic boundary decoder with structured failures before Schema wraps them. */
export const fromDynamicStruct = <C extends Currency.AnyCurrency>(
  registry: CurrencyRegistry.CurrencyRegistry<C>,
  input: MoneyStruct,
  options: DecodeOptions = {},
): Result.Result<Money<C>, UnknownCurrency | InvalidIntegerString | InputTooLarge> => {
  const resolved = Option.getOrUndefined(CurrencyRegistry.get(registry, input.currency))
  if (resolved === undefined) return Result.fail(new UnknownCurrency({ code: input.currency }))
  return Result.map(
    parseInteger(input.amount, options.maximumDigits ?? DEFAULT_MAX_INTEGER_DIGITS),
    (minor) => makeMoney(resolved, minor),
  )
}

const issue = (actual: unknown, message: string) =>
  new SchemaIssue.InvalidValue(Option.some(actual), { message })

const wireForCode = (code: string) =>
  Schema.Struct({ currency: Schema.Literal(code), amount: Schema.String }).annotate({
    identifier: `${code}MoneyStruct`,
    description: "money encoded as a currency code and minor-unit integer string",
  })

const dynamicWire = Schema.Struct({ currency: Schema.String, amount: Schema.String }).annotate({
  identifier: "DynamicMoneyStruct",
})

const transformation = <C extends Currency.AnyCurrency>(definition: C, maximumDigits: number) => ({
  decode: SchemaGetter.transformOrFail((input: MoneyStruct) =>
    Result.match(parseInteger(input.amount, maximumDigits), {
      onFailure: (error) => Effect.fail(issue(input, formatError(error))),
      onSuccess: (minor) => Effect.succeed(makeMoney(definition, minor)),
    }),
  ),
  encode: SchemaGetter.transform<MoneyStruct, Money<C>>(toStruct),
})

export const Money = <C extends Currency.AnyCurrency>(definition: C) =>
  Schema.declare(
    (input): input is Money<C> => isMoney(input) && Currency.equals(input.currency, definition),
    {
      identifier: `${definition.code}Money`,
      toCodecJson: () =>
        Schema.link<Money<C>>()(
          wireForCode(definition.code),
          transformation(definition, DEFAULT_MAX_INTEGER_DIGITS),
        ),
    },
  )

export const MoneyFromStruct = <C extends Currency.AnyCurrency>(
  definition: C,
  options: DecodeOptions = {},
) =>
  wireForCode(definition.code)
    .pipe(
      Schema.decodeTo(
        Money(definition),
        transformation(definition, options.maximumDigits ?? DEFAULT_MAX_INTEGER_DIGITS),
      ),
    )
    .annotate({ identifier: `${definition.code}MoneyFromStruct` })

export const MoneyFromMajorString = <C extends Currency.AnyCurrency>(
  definition: C,
  options: DecodeOptions = {},
) =>
  Schema.String.pipe(
    Schema.decodeTo(Money(definition), {
      decode: SchemaGetter.transformOrFail((input: string) =>
        Result.match(fromMajorString(definition, input, options), {
          onFailure: (error) => Effect.fail(issue(input, formatError(error))),
          onSuccess: Effect.succeed,
        }),
      ),
      encode: SchemaGetter.transform<string, Money<C>>(toMajorString),
    }),
  ).annotate({ identifier: `${definition.code}MoneyFromMajorString` })

export const MoneyFromDynamicStruct = <C extends Currency.AnyCurrency>(
  registry: CurrencyRegistry.CurrencyRegistry<C>,
  options: DecodeOptions = {},
) => {
  const target = Schema.declare((input): input is Money<C> => isMoney(input), {
    identifier: "DynamicMoney",
  })
  const maximumDigits = options.maximumDigits ?? DEFAULT_MAX_INTEGER_DIGITS
  return dynamicWire
    .pipe(
      Schema.decodeTo(target, {
        decode: SchemaGetter.transformOrFail((input: MoneyStruct) =>
          Result.match(fromDynamicStruct(registry, input, { maximumDigits }), {
            onFailure: (error) => Effect.fail(issue(input, formatError(error))),
            onSuccess: Effect.succeed,
          }),
        ),
        encode: SchemaGetter.transform<MoneyStruct, Money<C>>(toStruct),
      }),
    )
    .annotate({ identifier: "MoneyFromDynamicStruct" })
}

export const equals = <C extends Currency.AnyCurrency>(
  left: Money<C>,
  right: Money<NoInfer<C>>,
): boolean => Equal.equals(left, right)
