---
title: Schemas and boundaries
description: Decode canonical JSON safely with fixed currencies or an explicit registry.
---

# Schemas and boundaries

Use Effect Schema at persistence, network, queue, and configuration boundaries.

## Fixed currency

```ts
import { Schema } from "effect"
import { Money } from "effect-money/Money"

const InvoiceAmount = Money.MoneyFromStruct(EUR)

const value = Schema.decodeUnknownSync(InvoiceAmount)({
  currency: "EUR",
  amount: "129995",
})
```

The amount is a decimal string containing minor units. Arbitrary-precision
amounts are never encoded as JSON numbers. The fixed schema rejects a different
currency code.

## Dynamic currency

```ts
import { CurrencyRegistry, Money } from "effect-money"

const registry = Result.getOrThrow(CurrencyRegistry.make([EUR, USD] as const))
const DynamicMoney = Money.MoneyFromDynamicStruct(registry)
```

The decoder resolves the code through this registry. There is no mutable global
registry and no code-only Currency value.

## Input limits

Numeric strings are limited to 1,024 digits by default before `BigInt`
construction. Schema factories ending in `With`, and monetary schema options,
let an application choose a smaller or larger limit deliberately.

Canonical encodings are listed beside each schema in the generated API
reference.
