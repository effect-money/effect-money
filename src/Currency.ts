import * as Effect from "effect/Effect"
import * as Equal from "effect/Equal"
import * as Equivalence_ from "effect/Equivalence"
import * as Hash from "effect/Hash"
import type * as Inspectable from "effect/Inspectable"
import * as Option from "effect/Option"
import type * as Pipeable from "effect/Pipeable"
import * as Predicate from "effect/Predicate"
import * as Result from "effect/Result"
import * as Schema from "effect/Schema"
import * as SchemaGetter from "effect/SchemaGetter"
import * as SchemaIssue from "effect/SchemaIssue"

import {
  InputTooLarge,
  InvalidCurrencyCode,
  InvalidCurrencyDefinition,
  InvalidIntegerString,
  formatError,
} from "./Errors.ts"
import { DEFAULT_MAX_INTEGER_DIGITS, parseUnsignedInteger, pow10 } from "./internal/bigint.ts"
import { CurrencyTypeId } from "./internal/typeIds.ts"
import { ValueObjectProto } from "./internal/valueObject.ts"

export { CurrencyTypeId as TypeId }
export type TypeId = typeof CurrencyTypeId

export const MAX_CURRENCY_CODE_LENGTH = 32
export const MAX_DISPLAY_DIGITS = 100

export interface CurrencyDefinition<
  Code extends string = string,
  MinorPerMajor extends bigint = bigint,
  DisplayDigits extends number = number,
  CashIncrement extends bigint | undefined = bigint | undefined,
> {
  readonly code: Code
  readonly minorPerMajor: MinorPerMajor
  readonly displayDigits: DisplayDigits
  readonly cashIncrement?: CashIncrement
  readonly numericCode?: string
  readonly name?: string
}

/**
 * A validated immutable monetary unit. The carrier is invariant so a union
 * cannot be inferred to bypass same-currency operations.
 */
export interface Currency<
  Code extends string = string,
  MinorPerMajor extends bigint = bigint,
  DisplayDigits extends number = number,
  CashIncrement extends bigint | undefined = bigint | undefined,
>
  extends Equal.Equal, Inspectable.Inspectable, Pipeable.Pipeable {
  readonly [CurrencyTypeId]: TypeId
  readonly code: Code
  readonly minorPerMajor: MinorPerMajor
  readonly displayDigits: DisplayDigits
  readonly cashIncrement: CashIncrement
  readonly numericCode: string | undefined
  readonly name: string | undefined
  readonly _invariant: (
    value: readonly [Code, MinorPerMajor, DisplayDigits, CashIncrement],
  ) => readonly [Code, MinorPerMajor, DisplayDigits, CashIncrement]
}

/** Constraint type. `any` is intentional so invariant literal currencies satisfy it. */
export type AnyCurrency = Currency<any, any, any, any>

export type FromDefinition<D extends CurrencyDefinition> = Currency<
  D["code"],
  D["minorPerMajor"],
  D["displayDigits"],
  D extends { readonly cashIncrement: infer Cash extends bigint } ? Cash : undefined
>

export interface CurrencyStruct {
  readonly code: string
  readonly minorPerMajor: string
  readonly displayDigits: number
  readonly cashIncrement?: string
  readonly numericCode?: string
  readonly name?: string
}

export const isCurrency = (value: unknown): value is AnyCurrency =>
  Predicate.hasProperty(value, CurrencyTypeId)

export const fingerprint = (currency: AnyCurrency): string =>
  `${currency.code}|${currency.minorPerMajor}|${currency.displayDigits}|${currency.cashIncrement === undefined ? "-" : currency.cashIncrement}`

export const equals = (left: AnyCurrency, right: AnyCurrency): boolean =>
  left.code === right.code &&
  left.minorPerMajor === right.minorPerMajor &&
  left.displayDigits === right.displayDigits &&
  left.cashIncrement === right.cashIncrement

export const hash = (currency: AnyCurrency): number => Hash.string(fingerprint(currency))

export const Equivalence: Equivalence_.Equivalence<AnyCurrency> = Equivalence_.make(equals)

const Proto = {
  ...ValueObjectProto,
  [CurrencyTypeId]: CurrencyTypeId,
  [Equal.symbol](this: AnyCurrency, that: unknown): boolean {
    return isCurrency(that) && equals(this, that)
  },
  [Hash.symbol](this: AnyCurrency): number {
    return hash(this)
  },
  toJSON(this: AnyCurrency): CurrencyStruct & { readonly _id: "Currency" } {
    return { _id: "Currency", ...toStruct(this) }
  },
} as const

const codePattern = /^[A-Z][A-Z0-9_-]*$/
const isoLikePattern = /^[A-Z]{3}$/

type DefinitionError = InvalidCurrencyCode | InvalidCurrencyDefinition

const validateDefinition = (
  definition: CurrencyDefinition,
): Result.Result<void, DefinitionError> => {
  if (
    definition.code.length === 0 ||
    definition.code.length > MAX_CURRENCY_CODE_LENGTH ||
    !codePattern.test(definition.code)
  ) {
    return Result.fail(
      new InvalidCurrencyCode({
        code: definition.code,
        reason: `expected ASCII [A-Z][A-Z0-9_-]{0,${MAX_CURRENCY_CODE_LENGTH - 1}}`,
      }),
    )
  }
  if (definition.minorPerMajor <= 0n) {
    return Result.fail(
      new InvalidCurrencyDefinition({
        field: "minorPerMajor",
        value: String(definition.minorPerMajor),
        reason: "must be positive",
      }),
    )
  }
  if (
    !Number.isSafeInteger(definition.displayDigits) ||
    definition.displayDigits < 0 ||
    definition.displayDigits > MAX_DISPLAY_DIGITS
  ) {
    return Result.fail(
      new InvalidCurrencyDefinition({
        field: "displayDigits",
        value: String(definition.displayDigits),
        reason: `must be a safe integer from 0 through ${MAX_DISPLAY_DIGITS}`,
      }),
    )
  }
  if (pow10(definition.displayDigits) % definition.minorPerMajor !== 0n) {
    return Result.fail(
      new InvalidCurrencyDefinition({
        field: "minorPerMajor",
        value: String(definition.minorPerMajor),
        reason: `must divide 10^displayDigits (${definition.displayDigits})`,
      }),
    )
  }
  if (definition.cashIncrement !== undefined && definition.cashIncrement <= 0n) {
    return Result.fail(
      new InvalidCurrencyDefinition({
        field: "cashIncrement",
        value: String(definition.cashIncrement),
        reason: "must be positive when present",
      }),
    )
  }
  return Result.succeed(undefined)
}

const unsafeFromDefinition = <const D extends CurrencyDefinition>(
  definition: D,
): FromDefinition<D> =>
  // This is the one isolated type-carrier cast: validation establishes runtime
  // fields, while the cast reconnects the literal input fields to the invariant
  // phantom function that consumers cannot mutate.
  Object.freeze(
    Object.assign(Object.create(Proto), {
      code: definition.code,
      minorPerMajor: definition.minorPerMajor,
      displayDigits: definition.displayDigits,
      cashIncrement: "cashIncrement" in definition ? definition.cashIncrement : undefined,
      numericCode: definition.numericCode,
      name: definition.name,
      _invariant: (value: unknown) => value,
    }),
  ) as FromDefinition<D>

export const make = <const D extends CurrencyDefinition>(
  definition: D,
): Result.Result<FromDefinition<D>, DefinitionError> =>
  Result.map(validateDefinition(definition), () => unsafeFromDefinition(definition))

/** Trusted static declaration constructor. Throws on an invalid definition. */
export const makeUnsafe = <const D extends CurrencyDefinition>(
  definition: D,
): FromDefinition<D> => {
  const result = make(definition)
  if (Result.isFailure(result)) throw new RangeError(formatError(result.failure))
  return result.success
}

export const makeCustom = make

export const makeIso = <const D extends CurrencyDefinition>(
  definition: D,
): Result.Result<FromDefinition<D>, DefinitionError> => {
  if (!isoLikePattern.test(definition.code)) {
    return Result.fail(
      new InvalidCurrencyCode({
        code: definition.code,
        reason: "ISO-like declarations require exactly three uppercase ASCII letters",
      }),
    )
  }
  return make(definition)
}

export const code = <C extends AnyCurrency>(currency: C): C["code"] => currency.code
export const minorPerMajor = <C extends AnyCurrency>(currency: C): C["minorPerMajor"] =>
  currency.minorPerMajor
export const displayDigits = <C extends AnyCurrency>(currency: C): C["displayDigits"] =>
  currency.displayDigits
export const cashIncrement = <C extends AnyCurrency>(currency: C): C["cashIncrement"] =>
  currency.cashIncrement

export const toStruct = (currency: AnyCurrency): CurrencyStruct => {
  const required = {
    code: currency.code,
    minorPerMajor: String(currency.minorPerMajor),
    displayDigits: currency.displayDigits,
  }
  return {
    ...required,
    ...(currency.cashIncrement === undefined
      ? {}
      : { cashIncrement: String(currency.cashIncrement) }),
    ...(currency.numericCode === undefined ? {} : { numericCode: currency.numericCode }),
    ...(currency.name === undefined ? {} : { name: currency.name }),
  }
}

const wire = Schema.Struct({
  code: Schema.String,
  minorPerMajor: Schema.String,
  displayDigits: Schema.Int,
  cashIncrement: Schema.optionalKey(Schema.String),
  numericCode: Schema.optionalKey(Schema.String),
  name: Schema.optionalKey(Schema.String),
}).annotate({
  identifier: "CurrencyDefinition",
  description: "a complete currency definition with integer fields encoded as strings",
})

export const definitionSchema = wire

const issue = (actual: unknown, message: string) =>
  new SchemaIssue.InvalidValue(Option.some(actual), { message })

const decodeStruct = (
  input: CurrencyStruct,
): Result.Result<AnyCurrency, DefinitionError | InputTooLarge | InvalidIntegerString> =>
  Result.gen(function* () {
    const minor = yield* parseUnsignedInteger(input.minorPerMajor, DEFAULT_MAX_INTEGER_DIGITS)
    const cash =
      input.cashIncrement === undefined
        ? undefined
        : yield* parseUnsignedInteger(input.cashIncrement, DEFAULT_MAX_INTEGER_DIGITS)
    return yield* make({
      code: input.code,
      minorPerMajor: minor,
      displayDigits: input.displayDigits,
      ...(cash === undefined ? {} : { cashIncrement: cash }),
      ...(input.numericCode === undefined ? {} : { numericCode: input.numericCode }),
      ...(input.name === undefined ? {} : { name: input.name }),
    })
  })

const transformation = {
  decode: SchemaGetter.transformOrFail((input: CurrencyStruct) =>
    Result.match(decodeStruct(input), {
      onFailure: (error) => Effect.fail(issue(input, formatError(error))),
      onSuccess: Effect.succeed,
    }),
  ),
  encode: SchemaGetter.transform(toStruct),
}

export const Currency = Schema.declare(isCurrency, {
  identifier: "Currency",
  toFormatter: () => fingerprint,
  toEquivalence: () => Equivalence,
  toCodecJson: () => Schema.link<AnyCurrency>()(wire, transformation),
})

export const CurrencyFromStruct = wire
  .pipe(Schema.decodeTo(Currency, transformation))
  .annotate({ identifier: "CurrencyFromStruct" })
