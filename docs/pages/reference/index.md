---
title: API reference
description: Complete generated public API reference for effect-money.
---

# API reference

Every public package entry point is listed here. Signatures come from TypeScript 7 declaration output. Explanations are checked for coverage by the Effect-aware generator.

| Module | Import | Purpose |
| --- | --- | --- |
| [Root module](/reference/root) | `effect-money` | Convenient namespace exports and short type aliases for the complete library. |
| [Currency](/reference/currency) | `effect-money/Currency` | Validated immutable definitions of a monetary unit and its smallest settleable quantum. |
| [CurrencyRegistry](/reference/currency-registry) | `effect-money/CurrencyRegistry` | An immutable local mapping from currency codes to complete validated definitions. |
| [Rational](/reference/rational) | `effect-money/Rational` | Canonical arbitrary-precision rational arithmetic used by percentages, division, rounding, and FX. |
| [Money](/reference/money) | `effect-money/Money` | Discrete settleable money represented as an exact bigint count of a validated currency's minor units. |
| [MoneyFraction](/reference/money-fraction) | `effect-money/MoneyFraction` | Exact rational minor units used for percentages, proration, division, and pre-settlement FX results. |
| [Rounding](/reference/rounding) | `effect-money/Rounding` | Explicit, sign-correct rational rounding and quantization to a positive minor-unit increment. |
| [Allocation](/reference/allocation) | `effect-money/Allocation` | Deterministic largest-remainder allocation that exactly conserves a discrete amount. |
| [ExchangeRate](/reference/exchange-rate) | `effect-money/ExchangeRate` | Positive exact directed rates, subdivision-aware conversion, and timestamped quote evidence. |
| [FxRates](/reference/fx-rates) | `effect-money/FxRates` | An Effect capability for obtaining explicit, timestamped, provenance-carrying rate evidence. |
| [Format](/reference/format) | `effect-money/Format` | Exact canonical strings and carefully bounded locale-aware display without full-amount number conversion. |
| [Errors](/reference/errors) | `effect-money/Errors` | Schema-backed tagged errors for every expected construction, arithmetic, allocation, FX, and formatting failure. |
| [Testing](/reference/testing) | `effect-money/testing` | Reusable Effect FastCheck arbitraries and replayable monetary law suites for downstream libraries. |
