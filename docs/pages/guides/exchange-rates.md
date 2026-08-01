---
title: Exchange rates
description: Convert with exact directed rates and keep source and freshness evidence explicit.
---

# Exchange rates

An exchange rate is target major units per one source major unit.

```mermaid
flowchart LR
  A["Money&lt;EUR&gt;<br/>source minor units"] --> B["Multiply by exact<br/>EUR to USD rate"]
  B --> C["Scale by target subdivision<br/>over source subdivision"]
  C --> D["MoneyFraction&lt;USD&gt;<br/>exact target minor units"]
  D -->|explicit rounding policy| E["Money&lt;USD&gt;<br/>settled target amount"]
```

```ts
const eurToUsd = ExchangeRate.makeUnsafe({
  from: EUR,
  to: USD,
  rate: Rational.makeUnsafe(11n, 10n),
})

const exactUsd = ExchangeRate.convertExact(eurToUsd, euros)
```

The conversion accounts for both currencies' subdivisions and returns
`MoneyFraction<typeof USD>`. Use `MoneyFraction.quantize` or `convert` with an
explicit policy when settlement is required.

## Quotes are evidence

`ExchangeRateQuote` adds:

- a UTC observation time;
- a source name;
- a kind: mid, bid, ask, or settlement.

`FxRates` is an Effect service for obtaining that evidence. Its table layers are
for tests and deterministic applications. They do exact pair lookup, use the
Effect clock for freshness, do not triangulate, and invert only when asked.

## Network providers stay outside the core

The core package has no network access and no global provider. The runnable ECB
example reads the European Central Bank's public data API without a key. It
keeps the published decimal exact and records ECB provenance. ECB reference
rates are informational averages, not transaction prices.

A maintained ECB integration belongs in a separate optional companion package,
so browser-only and offline users do not acquire HTTP dependencies.
