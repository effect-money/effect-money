import type * as Schema from "effect/Schema"
import { describe, expect, test } from "tstyche"

import * as Allocation from "../src/Allocation.ts"
import * as Currency from "../src/Currency.ts"
import * as ExchangeRate from "../src/ExchangeRate.ts"
import * as Money from "../src/Money.ts"
import * as MoneyFraction from "../src/MoneyFraction.ts"
import * as Rational from "../src/Rational.ts"
import * as Rounding from "../src/Rounding.ts"

const EUR = Currency.makeUnsafe({ code: "EUR", minorPerMajor: 100n, displayDigits: 2 } as const)
const USD = Currency.makeUnsafe({ code: "USD", minorPerMajor: 100n, displayDigits: 2 } as const)
const EURTenths = Currency.makeUnsafe({
  code: "EUR",
  minorPerMajor: 10n,
  displayDigits: 1,
} as const)
const JPY = Currency.makeUnsafe({ code: "JPY", minorPerMajor: 1n, displayDigits: 0 } as const)

const euros = Money.make(EUR, 100n)
const dollars = Money.make(USD, 100n)
const euroTenths = Money.make(EURTenths, 10n)

describe("currency invariance", () => {
  test("same currency arithmetic compiles", () => {
    expect(Money.add).type.toBeCallableWith(euros, euros)
    expect(Money.subtract).type.toBeCallableWith(euros, euros)
    expect(Money.ratio).type.toBeCallableWith(euros, euros)
  })

  test("different codes cannot be mixed", () => {
    expect(Money.add).type.not.toBeCallableWith(euros, dollars)
    expect(Money.subtract).type.not.toBeCallableWith(euros, dollars)
    expect(Money.compare).type.not.toBeCallableWith(euros, dollars)
  })

  test("conflicting definitions with the same code cannot be mixed", () => {
    expect(Money.add).type.not.toBeCallableWith(euros, euroTenths)
    expect(Money.compare).type.not.toBeCallableWith(euros, euroTenths)
  })

  test("generic helpers do not infer a union escape hatch", () => {
    expect(Money.add).type.not.toBeCallableWith(dollars, euros)
    expect(Money.sumNonEmpty).type.not.toBeCallableWith([euros, dollars] as const)
  })
})

describe("directed exchange rates", () => {
  const eurUsd = ExchangeRate.makeUnsafe({ from: EUR, to: USD, rate: Rational.one })
  const usdJpy = ExchangeRate.makeUnsafe({ from: USD, to: JPY, rate: Rational.one })
  const eurJpy = ExchangeRate.compose(eurUsd, usdJpy)

  test("composition and inversion preserve direction", () => {
    expect(eurJpy).type.toBe<ExchangeRate.ExchangeRate<typeof EUR, typeof JPY>>()
    expect(ExchangeRate.invert(eurUsd)).type.toBe<
      ExchangeRate.ExchangeRate<typeof USD, typeof EUR>
    >()
    expect(ExchangeRate.compose).type.not.toBeCallableWith(usdJpy, eurUsd)
  })

  test("conversion returns the target fractional currency", () => {
    const exact = ExchangeRate.convertExact(eurUsd, euros)
    expect(exact).type.toBe<MoneyFraction.MoneyFraction<typeof USD>>()
    expect(ExchangeRate.convertExact).type.not.toBeCallableWith(eurUsd, dollars)
    expect(MoneyFraction.quantize(exact, Rounding.currencyMinorUnit(Rounding.halfEven))).type.toBe<
      Money.Money<typeof USD>
    >()
  })
})

describe("allocation and schemas", () => {
  test("allocation preserves the source currency", () => {
    expect(Allocation.allocate(euros, [1n, 1n])).type.toBe<
      import("effect/Result").Result<
        readonly [Money.Money<typeof EUR>, ...Array<Money.Money<typeof EUR>>],
        Allocation.AllocationError
      >
    >()
  })

  test("fixed schemas retain the precise currency index", () => {
    const schema = Money.MoneyFromStruct(EUR)
    expect<typeof schema.Type>().type.toBe<Money.Money<typeof EUR>>()
    expect<typeof schema>().type.toBeAssignableTo<Schema.Schema<Money.Money<typeof EUR>>>()
  })
})
