import { describe, expect, it } from "@effect/vitest"
import * as FastCheck from "effect/testing/FastCheck"
import * as Result from "effect/Result"

import * as Currency from "../../src/Currency.ts"
import * as Format from "../../src/Format.ts"
import * as Money from "../../src/Money.ts"

const EUR = Currency.makeUnsafe({ code: "EUR", minorPerMajor: 100n, displayDigits: 2 } as const)

describe("exact formatting", () => {
  it("returns canonical parts", () => {
    expect(Format.toParts(Money.make(EUR, -5n))).toEqual({
      currency: "EUR",
      sign: "-",
      integer: "0",
      fraction: "05",
    })
  })

  it("matches native Intl across a large safe range", () => {
    const locales = ["en-US", "de-DE", "hi-IN", "ja-JP"] as const
    FastCheck.assert(
      FastCheck.property(
        FastCheck.bigInt({ min: -1_000_000_000n, max: 1_000_000_000n }),
        FastCheck.constantFrom(...locales),
        (minor, locale) => {
          const exact = Result.getOrThrow(
            Format.intl(Money.make(EUR, minor), locale, { currencyDisplay: "code" }),
          )
          const native = new Intl.NumberFormat(locale, {
            style: "currency",
            currency: "EUR",
            currencyDisplay: "code",
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          }).format(Number(minor) / 100)
          expect(exact).toBe(native)
        },
      ),
      { numRuns: 4_000, seed: 20260811 },
    )
  })

  it("formats values far beyond Number.MAX_SAFE_INTEGER without precision loss", () => {
    const huge = Money.make(EUR, 12345678901234567890123456789005n)
    const rendered = Result.getOrThrow(Format.intl(huge, "en-US", { currencyDisplay: "code" }))
    expect(rendered).toBe("EUR 123,456,789,012,345,678,901,234,567,890.05")
  })

  it("preserves accounting signs for negative subunit amounts", () => {
    const rendered = Result.getOrThrow(
      Format.intl(Money.make(EUR, -5n), "en-US", {
        currencyDisplay: "code",
        currencySign: "accounting",
      }),
    )
    expect(rendered).toBe("(EUR 0.05)")
  })
})
