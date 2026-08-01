---
title: Rounding and allocation
description: Settle exact fractions explicitly and split discrete money without losing units.
---

# Rounding and allocation

Rounding and allocation solve different problems. Rounding settles one exact
fraction. Allocation splits one already-discrete amount while conserving it.

```mermaid
flowchart LR
  A["10 minor units"] --> B["Exact shares: 10/3, 10/3, 10/3"]
  B --> C["Floor each share: 3, 3, 3"]
  C --> D["One unit remains"]
  D --> E["First equal remainder wins"]
  E --> F["Result: 4, 3, 3; total: 10"]
```

## Rounding

```ts
const policy = Rounding.currencyMinorUnit(Rounding.halfEven)
const settled = MoneyFraction.quantize(exactFraction, policy)
```

For cash rounding, call `Rounding.cash(currency, mode)`. It returns `Result`
because a currency may not define a cash increment.

The eight modes have mathematical names. They work symmetrically for negative
values and never convert through `number`.

## Allocation

```ts
const shares = Result.getOrThrow(Allocation.allocate(total, [3n, 2n, 0n]))
```

Weights are non-negative bigints. At least one must be positive. A zero weight
receives zero.

The algorithm floors each exact absolute share, then assigns the remaining
minor units to the largest fractional remainders. Equal remainders are resolved
by original input order. The original sign is applied at the end.

This guarantees that the shares sum to the input exactly, including for
negative amounts. Work grows with the recipient count, not the monetary amount.
