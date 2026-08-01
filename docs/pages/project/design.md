---
title: Design
description: The small algebra and explicit decisions behind effect-money.
---

# Design

The library starts from two facts.

First, settleable money is discrete. For one currency, it is an integer count
of the smallest settleable unit.

Second, monetary calculations often produce exact fractions of that unit.
Those fractions are useful information, but they are not settleable money yet.

This gives two value types:

```text
Money<C>         is an integer number of minor units
MoneyFraction<C> is a rational number of minor units
```

## Why bigint and Rational

JavaScript `number` cannot represent every large integer and cannot represent
ordinary decimal fractions such as 0.1 exactly. A general decimal type solves
part of the problem but still needs a scale and rounding policy.

`bigint` minor units make settleable values exact. The small normalized
`Rational` kernel makes percentages, division, proration, and exchange exact.
The boundary between them is explicit quantization.

## Currency identity

A code is a label, not a complete monetary definition. Equality and hashing
also include subdivision, display precision, and cash increment. A registry
rejects two definitions that reuse one code with conflicting fields.

## Allocation

Allocation works on the absolute integer amount. It computes exact rational
shares, floors each one, and distributes at most one remaining unit per chosen
recipient by largest remainder. Stable input order resolves ties. The sign is
reapplied last.

The result always conserves the original amount and the loop count never grows
with the amount's magnitude.

## Exchange rates

A rate from A to B means B major units per one A major unit. Conversion also
multiplies by B's minor-per-major value and divides by A's. The result stays a
MoneyFraction until settlement.

Quotes add time, source, and kind because a bare number is not enough evidence
for real FX decisions.

The repository root `DESIGN.md` contains the full decision record, rejected
alternatives, laws, and extension points.
