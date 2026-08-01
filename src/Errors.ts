import * as Schema from "effect/Schema"

import "./internal/effectCompat.ts"

const failure = (name: string) => ({ identifier: `effect-money/${name}` })

export class InvalidCurrencyCode extends Schema.TaggedErrorClass<InvalidCurrencyCode>()(
  "InvalidCurrencyCode",
  { code: Schema.String, reason: Schema.String },
  failure("InvalidCurrencyCode"),
) {}

export class InvalidCurrencyDefinition extends Schema.TaggedErrorClass<InvalidCurrencyDefinition>()(
  "InvalidCurrencyDefinition",
  { field: Schema.String, value: Schema.String, reason: Schema.String },
  failure("InvalidCurrencyDefinition"),
) {}

export class CurrencyDefinitionConflict extends Schema.TaggedErrorClass<CurrencyDefinitionConflict>()(
  "CurrencyDefinitionConflict",
  { code: Schema.String, existingFingerprint: Schema.String, incomingFingerprint: Schema.String },
  failure("CurrencyDefinitionConflict"),
) {}

export class UnknownCurrency extends Schema.TaggedErrorClass<UnknownCurrency>()(
  "UnknownCurrency",
  { code: Schema.String },
  failure("UnknownCurrency"),
) {}

export class InvalidIntegerString extends Schema.TaggedErrorClass<InvalidIntegerString>()(
  "InvalidIntegerString",
  { input: Schema.String, reason: Schema.String },
  failure("InvalidIntegerString"),
) {}

export class InvalidDecimalString extends Schema.TaggedErrorClass<InvalidDecimalString>()(
  "InvalidDecimalString",
  { input: Schema.String, reason: Schema.String },
  failure("InvalidDecimalString"),
) {}

export class InputTooLarge extends Schema.TaggedErrorClass<InputTooLarge>()(
  "InputTooLarge",
  { component: Schema.String, limit: Schema.Int, actual: Schema.Int },
  failure("InputTooLarge"),
) {}

export class InexactMinorUnit extends Schema.TaggedErrorClass<InexactMinorUnit>()(
  "InexactMinorUnit",
  {
    currency: Schema.String,
    input: Schema.String,
    numerator: Schema.String,
    denominator: Schema.String,
  },
  failure("InexactMinorUnit"),
) {}

export class InvalidRational extends Schema.TaggedErrorClass<InvalidRational>()(
  "InvalidRational",
  { numerator: Schema.String, denominator: Schema.String, reason: Schema.String },
  failure("InvalidRational"),
) {}

export class DivisionByZero extends Schema.TaggedErrorClass<DivisionByZero>()(
  "DivisionByZero",
  { operation: Schema.String },
  failure("DivisionByZero"),
) {}

export class CurrencyMismatch extends Schema.TaggedErrorClass<CurrencyMismatch>()(
  "CurrencyMismatch",
  { operation: Schema.String, left: Schema.String, right: Schema.String },
  failure("CurrencyMismatch"),
) {}

export class InvalidRoundingIncrement extends Schema.TaggedErrorClass<InvalidRoundingIncrement>()(
  "InvalidRoundingIncrement",
  { increment: Schema.String },
  failure("InvalidRoundingIncrement"),
) {}

export class QuantizationRequired extends Schema.TaggedErrorClass<QuantizationRequired>()(
  "QuantizationRequired",
  { currency: Schema.String, numerator: Schema.String, denominator: Schema.String },
  failure("QuantizationRequired"),
) {}

export class InexactMoneyFraction extends Schema.TaggedErrorClass<InexactMoneyFraction>()(
  "InexactMoneyFraction",
  { currency: Schema.String, numerator: Schema.String, denominator: Schema.String },
  failure("InexactMoneyFraction"),
) {}

export class EmptyAllocation extends Schema.TaggedErrorClass<EmptyAllocation>()(
  "EmptyAllocation",
  {},
  failure("EmptyAllocation"),
) {}

export class NegativeAllocationWeight extends Schema.TaggedErrorClass<NegativeAllocationWeight>()(
  "NegativeAllocationWeight",
  { index: Schema.Int, weight: Schema.String },
  failure("NegativeAllocationWeight"),
) {}

export class ZeroAllocationWeightTotal extends Schema.TaggedErrorClass<ZeroAllocationWeightTotal>()(
  "ZeroAllocationWeightTotal",
  {},
  failure("ZeroAllocationWeightTotal"),
) {}

export class InvalidExchangeRate extends Schema.TaggedErrorClass<InvalidExchangeRate>()(
  "InvalidExchangeRate",
  {
    from: Schema.String,
    to: Schema.String,
    numerator: Schema.String,
    denominator: Schema.String,
    reason: Schema.String,
  },
  failure("InvalidExchangeRate"),
) {}

export class ExchangeRateCurrencyMismatch extends Schema.TaggedErrorClass<ExchangeRateCurrencyMismatch>()(
  "ExchangeRateCurrencyMismatch",
  { leftTo: Schema.String, rightFrom: Schema.String },
  failure("ExchangeRateCurrencyMismatch"),
) {}

export class RateNotFound extends Schema.TaggedErrorClass<RateNotFound>()(
  "RateNotFound",
  { from: Schema.String, to: Schema.String, kind: Schema.String },
  failure("RateNotFound"),
) {}

export class UnsupportedCurrencyPair extends Schema.TaggedErrorClass<UnsupportedCurrencyPair>()(
  "UnsupportedCurrencyPair",
  { from: Schema.String, to: Schema.String },
  failure("UnsupportedCurrencyPair"),
) {}

export class StaleRate extends Schema.TaggedErrorClass<StaleRate>()(
  "StaleRate",
  {
    from: Schema.String,
    to: Schema.String,
    observedAt: Schema.String,
    maximumAgeMillis: Schema.Number,
  },
  failure("StaleRate"),
) {}

export class ProviderFailure extends Schema.TaggedErrorClass<ProviderFailure>()(
  "ProviderFailure",
  { provider: Schema.String, reason: Schema.String },
  failure("ProviderFailure"),
) {}

export class InvalidProviderRate extends Schema.TaggedErrorClass<InvalidProviderRate>()(
  "InvalidProviderRate",
  { provider: Schema.String, from: Schema.String, to: Schema.String, reason: Schema.String },
  failure("InvalidProviderRate"),
) {}

export class FormattingError extends Schema.TaggedErrorClass<FormattingError>()(
  "FormattingError",
  { locale: Schema.String, reason: Schema.String },
  failure("FormattingError"),
) {}

export type MoneyError =
  | InvalidCurrencyCode
  | InvalidCurrencyDefinition
  | CurrencyDefinitionConflict
  | UnknownCurrency
  | InvalidIntegerString
  | InvalidDecimalString
  | InputTooLarge
  | InexactMinorUnit
  | InvalidRational
  | DivisionByZero
  | CurrencyMismatch
  | InvalidRoundingIncrement
  | QuantizationRequired
  | InexactMoneyFraction
  | EmptyAllocation
  | NegativeAllocationWeight
  | ZeroAllocationWeightTotal
  | InvalidExchangeRate
  | ExchangeRateCurrencyMismatch
  | RateNotFound
  | UnsupportedCurrencyPair
  | StaleRate
  | ProviderFailure
  | InvalidProviderRate
  | FormattingError

/** A short message for logs and user-facing diagnostics. Structured fields remain authoritative. */
export const formatError = (error: MoneyError): string => {
  switch (error["_tag"]) {
    case "InvalidCurrencyCode":
      return `Invalid currency code ${JSON.stringify(error.code)}: ${error.reason}`
    case "InvalidCurrencyDefinition":
      return `Invalid currency field ${error.field} (${error.value}): ${error.reason}`
    case "CurrencyDefinitionConflict":
      return `Currency ${error.code} has conflicting definitions: ${error.existingFingerprint} and ${error.incomingFingerprint}`
    case "UnknownCurrency":
      return `Unknown currency code ${error.code}`
    case "InvalidIntegerString":
      return `Invalid integer ${JSON.stringify(error.input)}: ${error.reason}`
    case "InvalidDecimalString":
      return `Invalid decimal ${JSON.stringify(error.input)}: ${error.reason}`
    case "InputTooLarge":
      return `${error.component} has ${error.actual} digits; the limit is ${error.limit}`
    case "InexactMinorUnit":
      return `${JSON.stringify(error.input)} is not a whole minor unit of ${error.currency}`
    case "InvalidRational":
      return `Invalid rational ${error.numerator}/${error.denominator}: ${error.reason}`
    case "DivisionByZero":
      return `${error.operation} cannot divide by zero`
    case "CurrencyMismatch":
      return `${error.operation} requires one currency definition; received ${error.left} and ${error.right}`
    case "InvalidRoundingIncrement":
      return `Rounding increment must be positive; received ${error.increment}`
    case "QuantizationRequired":
      return `${error.currency} value ${error.numerator}/${error.denominator} requires an explicit rounding policy`
    case "InexactMoneyFraction":
      return `${error.currency} value ${error.numerator}/${error.denominator} is not a whole minor unit`
    case "EmptyAllocation":
      return "Allocation needs at least one weight"
    case "NegativeAllocationWeight":
      return `Allocation weight ${error.index} is negative (${error.weight})`
    case "ZeroAllocationWeightTotal":
      return "At least one allocation weight must be positive"
    case "InvalidExchangeRate":
      return `Invalid ${error.from} to ${error.to} rate ${error.numerator}/${error.denominator}: ${error.reason}`
    case "ExchangeRateCurrencyMismatch":
      return `Cannot compose exchange rates: ${error.leftTo} does not match ${error.rightFrom}`
    case "RateNotFound":
      return `No ${error.kind} rate was found from ${error.from} to ${error.to}`
    case "UnsupportedCurrencyPair":
      return `The provider does not support ${error.from} to ${error.to}`
    case "StaleRate":
      return `${error.from} to ${error.to} rate from ${error.observedAt} exceeds ${error.maximumAgeMillis} ms`
    case "ProviderFailure":
      return `Rate provider ${error.provider} failed: ${error.reason}`
    case "InvalidProviderRate":
      return `Rate provider ${error.provider} returned an invalid ${error.from} to ${error.to} rate: ${error.reason}`
    case "FormattingError":
      return `Could not format money for ${error.locale}: ${error.reason}`
  }
}
