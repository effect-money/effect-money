---
title: effect-money
description: Exact money, explicit rounding, conservative allocation, and directed exchange rates for Effect.
---

# effect-money

`effect-money` is a small exact monetary kernel for Effect and TypeScript.

It prevents five common mistakes:

- mixing currencies;
- using floating-point arithmetic for money;
- hiding fractions of a minor unit;
- rounding without naming the rule;
- allocating or converting without preserving the evidence needed to check the result.

> A fractional monetary result is not money until an explicit rounding policy settles it.

## The short model

`Money<EUR>` is an integer count of EUR minor units. EUR 12.34 is stored as
`1234n`, not as the JavaScript number `12.34`.

`MoneyFraction<EUR>` is an exact rational count of EUR minor units. It holds
results such as one third of ten cents without pretending that the result can
already be settled.

`Rounding.Policy` is the explicit decision that turns a fraction into money.

`ExchangeRate<EUR, USD>` is directed. Reversing it requires `invert`, and exact
conversion returns `MoneyFraction<USD>`.

## Start reading

- [Getting started](./getting-started) builds and settles a small calculation.
- [Choosing a value type](./choosing-a-type) explains when to use each type.
- [API reference](./reference) lists every exported symbol and its exact signature.
- [Design](./project/design) explains the laws behind the library.
- [Security](./project/security) lists input limits and trust boundaries.

The site is generated locally with open-source Tome and the repository's
Effect-aware `effect-docs` tool. No hosted documentation service is required.
