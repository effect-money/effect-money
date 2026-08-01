import * as Result from "effect/Result"

import { InputTooLarge, InvalidIntegerString } from "../Errors.ts"

export const DEFAULT_MAX_INTEGER_DIGITS = 1_024

const canonicalIntegerPattern = /^-?(0|[1-9][0-9]*)$/
const unsignedIntegerPattern = /^(0|[1-9][0-9]*)$/

export const abs = (value: bigint): bigint => (value < 0n ? -value : value)

/** Euclid's algorithm. Domain: integers. Result: the non-negative gcd. */
export const gcd = (left: bigint, right: bigint): bigint => {
  let a = abs(left)
  let b = abs(right)
  while (b !== 0n) {
    const remainder = a % b
    a = b
    b = remainder
  }
  return a
}

export const pow10 = (digits: number): bigint => 10n ** BigInt(digits)

export const digitCount = (input: string): number =>
  input.charCodeAt(0) === 45 ? input.length - 1 : input.length

export const parseInteger = (
  input: string,
  maximumDigits = DEFAULT_MAX_INTEGER_DIGITS,
): Result.Result<bigint, InvalidIntegerString | InputTooLarge> => {
  if (!canonicalIntegerPattern.test(input)) {
    return Result.fail(
      new InvalidIntegerString({ input, reason: "expected canonical signed integer" }),
    )
  }
  const digits = digitCount(input)
  if (digits > maximumDigits) {
    return Result.fail(
      new InputTooLarge({ component: "integer", limit: maximumDigits, actual: digits }),
    )
  }
  return Result.succeed(BigInt(input))
}

export const parseUnsignedInteger = (
  input: string,
  maximumDigits = DEFAULT_MAX_INTEGER_DIGITS,
): Result.Result<bigint, InvalidIntegerString | InputTooLarge> => {
  if (!unsignedIntegerPattern.test(input)) {
    return Result.fail(
      new InvalidIntegerString({ input, reason: "expected canonical unsigned integer" }),
    )
  }
  if (input.length > maximumDigits) {
    return Result.fail(
      new InputTooLarge({
        component: "unsigned integer",
        limit: maximumDigits,
        actual: input.length,
      }),
    )
  }
  return Result.succeed(BigInt(input))
}

export const compare = (left: bigint, right: bigint): -1 | 0 | 1 =>
  left < right ? -1 : left > right ? 1 : 0

export const sign = (value: bigint): -1 | 0 | 1 => (value < 0n ? -1 : value > 0n ? 1 : 0)
