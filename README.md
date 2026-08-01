# effect-money

Exact money for Effect and TypeScript.

`effect-money` keeps currency definitions, whole minor units, exact fractions,
rounding rules, allocation, and exchange-rate direction visible in both your
types and your runtime data.

> A fractional monetary result is not money until an explicit rounding policy
> settles it.

The package uses `bigint` and exact rational numbers. It never uses a
floating-point number for money arithmetic, never rounds unless you ask it to,
and never stores a large monetary amount as a JSON number.

## Install

```sh
bun add effect-money effect@4.0.0-beta.102
```

This release supports exactly `effect@4.0.0-beta.102`. Effect v4 is still in
beta, so keeping one exact version avoids loading two incompatible Effect
runtimes. Development and public type checks use TypeScript 7.0.2.

## Start with a currency

```ts
import { Currency } from "effect-money"

const EUR = Currency.makeUnsafe({
  code: "EUR",
  minorPerMajor: 100n,
  displayDigits: 2,
} as const)
```

`makeUnsafe` is for trusted definitions written in source code. Use
`Currency.make` for dynamic data; it returns an Effect `Result` instead of
throwing.

A currency definition says how many minor units make one major unit. The code
alone is not its identity. Two `EUR` definitions with different subdivisions
are treated as a conflict.

## Create and add money

```ts
import { Result } from "effect"
import { Money } from "effect-money"

const fare = Result.getOrThrow(Money.fromMajorString(EUR, "1299.95"))
const fees = Money.fromMinorUnits(EUR, 18_432n)
const subtotal = Money.add(fare, fees)

Money.toMinorString(subtotal) // "148427"
Money.toMajorString(subtotal) // "1484.27"
```

Major strings are parsed exactly. `"12.345"` is rejected for EUR because it
cannot be stored as a whole cent. Passing a JavaScript `number` as an amount is
not supported.

Currency mismatch is caught by TypeScript:

```ts
const USD = Currency.makeUnsafe({
  code: "USD",
  minorPerMajor: 100n,
  displayDigits: 2,
} as const)

const dollars = Money.make(USD, 100n)

// Type error: EUR and USD cannot be added.
// Money.add(subtotal, dollars)
```

When values come from dynamic code and their precise currency types are no
longer known, use `Money.addAny`, `subtractAny`, or `compareAny`. They check the
full definitions and return a typed `CurrencyMismatch` failure.

## Percentages and explicit rounding

A percentage may create a fraction of a cent. The library keeps that fraction
instead of losing it.

```ts
import { Money, MoneyFraction, Rational, Rounding } from "effect-money"

const commissionRate = Rational.makeUnsafe(175n, 10_000n) // 1.75%
const exactCommission = Money.multiply(subtotal, commissionRate)
// MoneyFraction<typeof EUR>, not Money<typeof EUR>

const commission = MoneyFraction.quantize(
  exactCommission,
  Rounding.currencyMinorUnit(Rounding.halfEven),
)
```

For a dynamic increment, use the safe `Rounding.policy` constructor. There is
no default rounding policy.

## Allocate without losing money

```ts
import { Allocation } from "effect-money"

const shares = Result.getOrThrow(Allocation.allocate(subtotal, [1n, 1n, 1n]))

shares.map(Money.toMajorString)
```

Allocation always conserves the original amount. It uses the largest
remainders, then gives equal-remainder ties to earlier inputs. Negative amounts
use the exact sign-reversed allocation. Zero weights receive zero.

## Convert currencies

A rate says how many target major units equal one source major unit. Its
direction is part of its type.

```ts
import { ExchangeRate } from "effect-money"

const eurToUsd = ExchangeRate.makeUnsafe({
  from: EUR,
  to: USD,
  rate: Rational.makeUnsafe(11n, 10n),
})

const exactDollars = ExchangeRate.convertExact(eurToUsd, subtotal)
// MoneyFraction<typeof USD>

const dollarsToSettle = MoneyFraction.quantize(
  exactDollars,
  Rounding.currencyMinorUnit(Rounding.halfEven),
)
```

Conversion accounts for both currencies' subdivisions. `convertExact` never
rounds. `ExchangeRate.invert` reverses the direction, and `compose` only accepts
rates whose middle currencies match.

## Encode safe JSON

```ts
import { Schema } from "effect"

const Fare = Schema.Struct({
  base: Money.MoneyFromStruct(EUR),
  taxes: Money.MoneyFromStruct(EUR),
  total: Money.MoneyFromStruct(EUR),
})

const encoded = Schema.encodeSync(Fare)({
  base: fare,
  taxes: fees,
  total: subtotal,
})
```

The encoded data uses minor-unit strings:

```json
{
  "base": { "currency": "EUR", "amount": "129995" },
  "taxes": { "currency": "EUR", "amount": "18432" },
  "total": { "currency": "EUR", "amount": "148427" }
}
```

Schemas reject JSON numbers for amounts. Numeric strings are limited to 1,024
digits by default, before `BigInt` is called. Schema factories let you choose a
different limit.

## Decode a currency chosen at runtime

```ts
import { CurrencyRegistry } from "effect-money"

const registry = Result.getOrThrow(CurrencyRegistry.make([EUR, USD] as const))
const DynamicMoney = Money.MoneyFromDynamicStruct(registry)

const decoded = Schema.decodeUnknownSync(DynamicMoney)({
  currency: "USD",
  amount: "4200",
})
```

The registry is immutable and local to your application. There is no mutable
global currency list. Unknown codes and conflicting definitions fail.

## Look up rate evidence with Effect

```ts
import { DateTime, Effect } from "effect"
import { ExchangeRate, FxRates } from "effect-money"

const quote = ExchangeRate.quote({
  rate: eurToUsd,
  observedAt: DateTime.makeUnsafe("2026-08-01T12:00:00Z"),
  source: "example-table",
  kind: "mid",
})

const program = Effect.gen(function* () {
  const rates = yield* FxRates.FxRates
  const evidence = yield* rates.quote(EUR, USD)
  const exact = ExchangeRate.convertExact(evidence.rate, subtotal)
  return MoneyFraction.quantize(exact, Rounding.currencyMinorUnit(Rounding.halfEven))
}).pipe(Effect.provide(FxRates.layerConstant(quote)))
```

The core package contains no network provider. The testing layers perform exact
pair lookup. Inversion is opt-in and triangulation is not performed.

For a runnable no-key integration, see
[`examples/ecb-fx-rates.ts`](./examples/ecb-fx-rates.ts). It reads official ECB
daily EUR reference rates with Effect's fetch client and preserves the published
decimal exactly. ECB says these rates are informational reference rates, not
transaction prices. The example maps that reference average to the closest
available quote kind, `"mid"`, while retaining clear ECB provenance. Provider
code remains outside the core; a maintained ECB adapter would be released as a
separate companion package.

## Exact formatting

```ts
import { Format } from "effect-money"

Format.toMajorString(Money.make(EUR, -5n)) // "-0.05"

const display = Result.getOrThrow(
  Format.intl(Money.make(EUR, 12_345n), "de-DE", {
    currencyDisplay: "code",
  }),
)
```

Canonical output is for data. `Format.intl` is display-only. It keeps the full
amount as `bigint` and supports only `useGrouping`, `currencyDisplay`,
`currencySign`, and `signDisplay`. It does not parse locale-formatted input.

## Package modules

Each module can be imported on its own:

- `effect-money`
- `effect-money/Currency`
- `effect-money/CurrencyRegistry`
- `effect-money/Rational`
- `effect-money/Money`
- `effect-money/MoneyFraction`
- `effect-money/Rounding`
- `effect-money/Allocation`
- `effect-money/ExchangeRate`
- `effect-money/FxRates`
- `effect-money/Format`
- `effect-money/Errors`
- `effect-money/testing`

Expected failures are schema-backed tagged errors. Safe constructors return
`Result`; `Option` is used for absence; `Effect` is used only where a capability
or clock is needed.

Read [DESIGN.md](./DESIGN.md) for the model and laws, [SECURITY.md](./SECURITY.md)
for input limits, and [CONTRIBUTING.md](./CONTRIBUTING.md) before changing the
arithmetic kernel.

The complete public API is documented in the self-hosted Tome project under
[`docs/`](./docs/README.md). `effect-docs` generates the reference from checked
declarations and fails when any exported symbol lacks a plain-English
description. No documentation SaaS is required.

## Development

```sh
bun install
bun run check
bun run bench
bun run docs:dev
```

Property tests use fixed seeds. Vitest prints a replay path if a property fails;
pass that seed to FastCheck while investigating, then keep a regression test.

## License

MIT
