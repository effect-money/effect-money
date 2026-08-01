---
title: Results and errors
description: Handle expected failures without exceptions or hidden Effect execution.
---

# Results and errors

Safe synchronous operations return Effect `Result`. Ordinary absence uses
`Option`. Capabilities such as FX lookup return `Effect`.

## Safe construction

```ts
import { Result } from "effect"
import { Money } from "effect-money"

const parsed = Money.fromMajorString(EUR, input)

const message = Result.match(parsed, {
  onFailure: (error) => `Could not read amount: ${error._tag}`,
  onSuccess: (money) => Money.toMajorString(money),
})
```

The error is a schema-backed tagged value with useful fields. Its message is
not the only source of information.

## Trusted unsafe constructors

Names ending in `Unsafe` are for static declarations that you control. They may
throw when a programmer writes an invalid literal. Do not use them on network,
database, form, or configuration input.

## Dynamic currency operations

Precise generic code should use `Money.add`, `subtract`, and `compare`. When the
currency type was erased at a dynamic boundary, use `addAny`, `subtractAny`, or
`compareAny`. Those functions check the complete currency definitions and
return `CurrencyMismatch`.

## Effects are run by the application

`FxRates` returns an `Effect`. Library modules never call `Effect.run*` for you.
Provide a layer and run the program at your executable boundary.

See the generated [Errors reference](../reference/errors) for every tag and
field.
