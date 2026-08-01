---
title: Getting started
description: Define a currency, create money, keep a percentage exact, and settle it explicitly.
---

# Getting started

Install the package with the exact supported Effect cohort:

```sh
bun add effect-money effect@4.0.0-beta.102
```

## 1. Define a currency

Use `makeUnsafe` only for a trusted definition written in source code.

```ts
import { Currency } from "effect-money"

const EUR = Currency.makeUnsafe({
  code: "EUR",
  minorPerMajor: 100n,
  displayDigits: 2,
} as const)
```

The literal fields remain in the type. A different code or subdivision is a
different currency type.

## 2. Create money exactly

```ts
import { Result } from "effect"
import { Money } from "effect-money"

const price = Result.getOrThrow(Money.fromMajorString(EUR, "12.34"))
const fee = Money.fromMinorUnits(EUR, 25n)
const total = Money.add(price, fee)

Money.toMajorString(total) // "12.59"
```

`fromMajorString` returns `Result` because dynamic text can be invalid or too
precise for the currency. It never rounds.

## 3. Keep percentages fractional

```ts
import { MoneyFraction, Rational, Rounding } from "effect-money"

const rate = Rational.makeUnsafe(175n, 10_000n) // 1.75%
const exactFee = Money.multiply(total, rate)

const settledFee = MoneyFraction.quantize(exactFee, Rounding.currencyMinorUnit(Rounding.halfEven))
```

`exactFee` is a `MoneyFraction<typeof EUR>`. The final call makes the rounding
decision visible and returns `Money<typeof EUR>`.

## Next

Read [Choosing a value type](./choosing-a-type), then use the generated
[Money reference](./reference/money) while coding.
