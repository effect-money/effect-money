import { describe, expect, it } from "vitest"

import { detectEffectShapes } from "../../tools/effect-docs/src/index.ts"

describe("effect-docs", () => {
  it("explains Result success and failure channels", () => {
    expect(
      detectEffectShapes(
        "<C>(input: C) => Result.Result<Money<C>, InvalidDecimalString | InputTooLarge>",
      ),
    ).toContainEqual({
      label: "Result",
      lines: [
        "Success: `Money<C>`",
        "Expected failure: `InvalidDecimalString | InputTooLarge`",
        "This operation is synchronous. Expected failures are values, not thrown errors.",
      ],
    })
  })

  it("splits nested Effect type arguments without losing commas", () => {
    expect(
      detectEffectShapes(
        "Effect.Effect<readonly [Money<C>, Money<C>], RateNotFound, FxRates | Clock>",
      ),
    ).toContainEqual({
      label: "Effect",
      lines: [
        "Success: `readonly [Money<C>, Money<C>]`",
        "Expected error: `RateNotFound`",
        "Requirements: `FxRates | Clock`",
        "The effect is lazy. The library does not run it for you.",
      ],
    })
  })

  it("shows never for omitted Layer error and requirement channels", () => {
    expect(detectEffectShapes("Layer.Layer<FxRates>")).toContainEqual({
      label: "Layer",
      lines: ["Provides: `FxRates`", "Expected error: `never`", "Requirements: `never`"],
    })
  })
})
