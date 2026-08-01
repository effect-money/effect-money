import * as Result from "effect/Result"

import { FormattingError } from "./Errors.ts"
import * as Money from "./Money.ts"
import type * as Currency from "./Currency.ts"

export interface Parts {
  readonly currency: string
  readonly sign: "-" | ""
  readonly integer: string
  readonly fraction: string
}

export interface IntlOptions {
  readonly useGrouping?: Intl.NumberFormatOptions["useGrouping"]
  readonly currencyDisplay?: "code" | "symbol" | "narrowSymbol"
  readonly currencySign?: "standard" | "accounting"
  readonly signDisplay?: Intl.NumberFormatOptions["signDisplay"]
}

export const toMinorString = Money.toMinorString
export const toMajorString = Money.toMajorString

export const toParts = <C extends Currency.AnyCurrency>(money: Money.Money<C>): Parts => {
  const major = Money.toMajorString(money)
  const sign = major.startsWith("-") ? "-" : ""
  const unsigned = sign === "-" ? major.slice(1) : major
  const point = unsigned.indexOf(".")
  return {
    currency: money.currency.code,
    sign,
    integer: point === -1 ? unsigned : unsigned.slice(0, point),
    fraction: point === -1 ? "" : unsigned.slice(point + 1),
  }
}

const localeLabel = (locale: string | ReadonlyArray<string>): string =>
  typeof locale === "string" ? locale : locale.join(",")

/**
 * Formats exact money with host `Intl`. The full amount is never converted to
 * `number`: `Intl` groups an exact bigint major-unit probe and supplies locale
 * affixes, while the exact fractional digits replace the probe's zero fraction.
 *
 * Supported options are grouping, code/symbol/narrow-symbol display, standard
 * or accounting signs, and sign display. Locale-aware parsing is not provided.
 */
export const intl = <C extends Currency.AnyCurrency>(
  money: Money.Money<C>,
  locale: string | ReadonlyArray<string>,
  options: IntlOptions = {},
): Result.Result<string, FormattingError> => {
  const exact = toParts(money)
  const integer = BigInt(exact.integer)
  const signedInteger = exact.sign === "-" ? -integer : integer
  // A non-zero subunit amount needs a non-zero probe so Intl emits the correct
  // sign for `always`/`exceptZero` and accounting parentheses.
  const probe =
    integer === 0n && money.minorUnits !== 0n ? (money.minorUnits < 0n ? -1n : 1n) : signedInteger

  try {
    const formatter = new Intl.NumberFormat(locale as string | string[], {
      style: "currency",
      currency: money.currency.code,
      minimumFractionDigits: money.currency.displayDigits,
      maximumFractionDigits: money.currency.displayDigits,
      ...(options.useGrouping === undefined ? {} : { useGrouping: options.useGrouping }),
      ...(options.currencyDisplay === undefined
        ? { currencyDisplay: "code" as const }
        : { currencyDisplay: options.currencyDisplay }),
      ...(options.currencySign === undefined ? {} : { currencySign: options.currencySign }),
      ...(options.signDisplay === undefined ? {} : { signDisplay: options.signDisplay }),
    })
    const parts = formatter.formatToParts(probe)
    let replacedInteger = false
    let sawFraction = money.currency.displayDigits === 0
    const output = parts
      .map((part) => {
        if (part.type === "integer" && integer === 0n && money.minorUnits !== 0n) {
          if (replacedInteger) return ""
          replacedInteger = true
          return "0"
        }
        if (part.type === "group" && integer === 0n && money.minorUnits !== 0n) return ""
        if (part.type === "fraction") {
          sawFraction = true
          return exact.fraction
        }
        return part.value
      })
      .join("")

    if (!sawFraction) {
      return Result.fail(
        new FormattingError({
          locale: localeLabel(locale),
          reason: "host Intl did not return the requested fractional part",
        }),
      )
    }
    return Result.succeed(output)
  } catch (cause) {
    return Result.fail(
      new FormattingError({
        locale: localeLabel(locale),
        reason: cause instanceof Error ? cause.message : String(cause),
      }),
    )
  }
}
