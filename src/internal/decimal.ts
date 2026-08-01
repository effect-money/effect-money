import * as Result from "effect/Result"

import { InputTooLarge, InvalidDecimalString } from "../Errors.ts"
import { DEFAULT_MAX_INTEGER_DIGITS, pow10 } from "./bigint.ts"

export interface DecimalParts {
  readonly coefficient: bigint
  readonly scale: number
}

const decimalPattern = /^-?(0|[1-9][0-9]*)(?:\.([0-9]+))?$/

/** Strictly parses a canonical base-10 decimal without using floating point. */
export const parseDecimal = (
  input: string,
  maximumDigits = DEFAULT_MAX_INTEGER_DIGITS,
): Result.Result<DecimalParts, InvalidDecimalString | InputTooLarge> => {
  const match = decimalPattern.exec(input)
  if (match === null) {
    return Result.fail(
      new InvalidDecimalString({
        input,
        reason: "expected -?(0|[1-9][0-9]*)(.[0-9]+)?",
      }),
    )
  }
  const integer = match[1]!
  const fraction = match[2] ?? ""
  const digits = integer.length + fraction.length
  if (digits > maximumDigits) {
    return Result.fail(
      new InputTooLarge({ component: "decimal", limit: maximumDigits, actual: digits }),
    )
  }
  const negative = input.startsWith("-")
  const unsigned = `${integer}${fraction}`
  const coefficient = BigInt(unsigned)
  return Result.succeed({
    coefficient: negative && coefficient !== 0n ? -coefficient : coefficient,
    scale: fraction.length,
  })
}

export const denominatorForScale = (scale: number): bigint => pow10(scale)
