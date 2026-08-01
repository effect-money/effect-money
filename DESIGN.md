# effect-money design

`effect-money` is derived from two facts: settleable money is discrete, while
many financially meaningful calculations are fractional. For a currency `C`,
the settleable domain is the additive group `Money<C> ≅ ℤ`; the exact
intermediate domain is `MoneyFraction<C> ≅ ℚ`. Currency is part of both the
runtime value and its invariant type index.

This document was written before the arithmetic kernel. It is the design record
for 0.1.0, not a description retrofitted to an implementation.

## Decisions

### Money is an integer count of minor units

A monetary unit has a smallest settleable quantum. A `Money<C>` stores one
validated currency definition and a `bigint` count of that quantum. This makes
addition, subtraction, comparison, negation, and conservation exact. There is no
`number` amount constructor and no floating-point operation in the arithmetic
path.

An empty sum has no currency identity, so `Money.sum` requires a currency even
for an empty iterable. `Money.sumNonEmpty` infers the currency from a non-empty
tuple. Static arithmetic is invariant in `C`; checked `*Any` functions cover
dynamically typed values.

### Fractions are values, not premature money

Percentage, division, proration, and FX frequently produce fractions of a minor
unit. Returning `Money` would force hidden information loss. `MoneyFraction<C>`
therefore stores an exact rational number of minor units. It becomes `Money<C>`
only through `toMoneyExact`, when integral, or `quantize`, with a caller-supplied
rounding policy.

> A fractional monetary result is not money until an explicit rounding policy
> settles it.

### Rational kernel

`Rational` is a normalized pair of arbitrary-precision integers. Its denominator
is positive, its numerator and denominator are coprime, and zero is always
`0/1`. Euclid's algorithm and every arithmetic loop are bounded by input digit
length, never numeric magnitude. Division and reciprocal report typed
`DivisionByZero` failures. Decimal input uses the canonical ASCII grammar
`-?(0|[1-9][0-9]*)(\.[0-9]+)?` and is converted exactly.

Safe parsers check the digit count before calling `BigInt`. The default is 1,024
digits per integer component; schema factories accept a lower or higher limit.
Trusted static declarations may use explicitly unsafe constructors.

### Currency identity

A currency is a deeply immutable definition, not a string label. Equality and
hashing cover the defining monetary fields: `code`, `minorPerMajor`,
`displayDigits`, and `cashIncrement`. Descriptive `numericCode` and `name` are
metadata and do not change monetary identity. The stable fingerprint encodes the
four identity fields.

`minorPerMajor > 0`; `displayDigits` is a safe integer from 0 through 100; and
`10^displayDigits` must be divisible by `minorPerMajor`. A cash increment, when
present, is a positive integer. Codes use deterministic ASCII
`[A-Z][A-Z0-9_-]{0,31}`. `makeIso` additionally requires exactly three ASCII
letters but does not claim membership in ISO 4217. Literal code, subdivision,
precision, and cash-increment types are preserved. A hidden invariant carrier
prevents conflicting definitions from widening into a usable union.

There is no global registry. `CurrencyRegistry` is a persistent immutable map by
code. Equivalent duplicate additions are idempotent; conflicting definitions
return `CurrencyDefinitionConflict`.

### Decimal representation

Canonical persistence is JSON-compatible and string-based. Money is
`{ currency, amount }`, where `amount` is a signed minor-unit integer string.
Fractions and rates use reduced numerator and denominator strings. Currency
definitions encode all monetary fields and never only a code. JSON numbers are
never accepted for arbitrary-precision monetary data.

Exact major formatting is possible because currency validation requires
`minorPerMajor` to divide a power of ten. `displayDigits` fixes the canonical
number of fractional digits. Major parsing accepts extra trailing zeros but
rejects every non-zero fraction below the minor quantum.

### Rounding

Rounding maps an exact rational number of minor units to an integer multiple of
a positive increment. All eight modes are named by their mathematical behavior:
toward/away from zero, floor/ceiling, and four exact-half policies. The
implementation uses quotient and remainder arithmetic, including for negative
values; it never goes through `number`. Currency and cash policies are explicit
constructors, and cash rounding fails when no increment is defined.

### Allocation

Allocation applies a largest-remainder method to the absolute amount. Each
recipient first receives the floor of its exact absolute weighted share. The
remaining units go to descending fractional remainder, with original input order
as the stable tie-breaker; the input sign is then restored. Zero weights receive
zero. Complexity is `O(n log n)` time and `O(n)` memory, independent of amount
magnitude. The algorithm distributes at most `n - 1` residual units in one pass,
which proves conservation and sign symmetry.

### FX semantics and evidence

`ExchangeRate<From, To>` is a positive exact rational of **To major units per one
From major unit**. Conversion computes

```
sourceMinor × rate × to.minorPerMajor ÷ from.minorPerMajor
```

and returns `MoneyFraction<To>`. Direction is invariant in both type indices;
inversion swaps them and composition requires a matching intermediate currency.
Settlement always receives a rounding policy.

A quote pairs a rate with `DateTime.Utc`, source, and a mid/bid/ask/settlement
kind. `FxRates` is a capability, not global state. Table and constant layers are
deterministic, may invert an exact pair when explicitly configured, never
triangulate, and enforce requested maximum age against Effect's `Clock`.

### Formatting

`toMajorString` is canonical data formatting. Locale formatting is display-only
and never parsed. The focused `intl` API supports locale, `useGrouping`,
`currencyDisplay`, `signDisplay`, and `currencySign`. It asks
`Intl.NumberFormat` to group an exact `bigint` major-unit probe and provide
locale affixes and separators. The canonical fractional digits then replace the
probe fraction. No full amount is converted to `number`.
Unsupported or inconsistent host-Intl output is a typed `FormattingError`.

### Effect integration and errors

Values use immutable Effect-style prototypes implementing `Equal`, `Hash`,
`Pipeable`, and `Inspectable`. `Order` values are exported where a single-domain
order is lawful. Public expected failures are schema-backed tagged error values
and safe constructors return `Result`; absence-only lookups use `Option`.
`Effect` appears only at the `FxRates` capability boundary. Library modules never
run effects.

Schemas have two forms: an identity schema for an existing value and an explicit
wire schema. The identity schema advertises its JSON codec. Fixed-currency money
schemas decode to the precise indexed type; dynamic schemas close over an
immutable registry. Limits are checked before integer construction.

## Representation decision table

| Representation       | Exact addition        | Exact division          | Settleable by construction | Arbitrary size | Decision                         |
| -------------------- | --------------------- | ----------------------- | -------------------------- | -------------- | -------------------------------- |
| `number`             | No                    | No                      | No                         | No             | Rejected for monetary arithmetic |
| `BigDecimal`         | Yes at a chosen scale | Requires scale/rounding | No                         | Yes            | Useful elsewhere, not the kernel |
| `bigint` minor units | Yes                   | No                      | Yes                        | Yes            | `Money<C>` representation        |
| exact rational       | Yes                   | Yes                     | No                         | Yes            | `MoneyFraction<C>` and rates     |

The library uses both final rows because neither alone expresses the crucial
boundary between an exact calculation and an amount that can actually settle.

## Public API inventory

- `Currency`: validated definitions, literal-preserving constructors, identity,
  fingerprints, and definition schemas.
- `CurrencyRegistry`: immutable add/get/has/remove/values/merge.
- `Rational`: exact parsing, arithmetic, comparison, integer and finite-decimal
  projections, and bounded schemas.
- `Money`: exact construction, additive arithmetic, comparison, rational
  multiplication/division/ratio, allocation, and fixed/dynamic schemas.
- `MoneyFraction`: exact fractional arithmetic and explicit settlement.
- `Rounding`: eight modes and positive-increment policies.
- `Allocation`: deterministic, conserving weighted distribution.
- `ExchangeRate`: directed positive rates, composition, conversion, quotes, and
  schemas.
- `FxRates`: Effect service plus deterministic table/constant layers.
- `Format`: exact canonical and focused locale-aware output.
- `testing`: arbitraries and reusable law assertions.

Each module is an independent package export. The root only re-exports module
namespaces and important structural types.

## Security limits

- Numeric input defaults to at most 1,024 digits per component.
- Currency codes are at most 32 ASCII characters.
- Display precision is at most 100 digits, bounding powers of ten and strings.
- Struct decoders name expected fields explicitly and ignore no numeric-number
  fallback.
- Allocation work depends on recipient count, not amount magnitude.
- There is no networking, environment lookup, mutable singleton registry, or
  recursive parser proportional to a parsed numeric value.

## Rejected alternatives

- Major-unit floats: binary approximation makes ordinary decimal sums unsafe.
- One decimal value type for both settled and unsettled amounts: erases the
  rounding boundary.
- Per-value scale: allows equivalent currencies to drift into multiple quantum
  definitions and complicates conservation.
- Code-only currency identity: permits conflicting subdivisions.
- Implicit banker rounding: hides a business decision even when statistically
  defensible.
- Exception-based safe APIs: loses expected failures from the type signature.
- A built-in ISO table or rate provider: creates data licensing, freshness,
  network, and global-state obligations outside this kernel.
- Amount-proportional allocation: a denial-of-service risk and unnecessary.

## Future extension points

Documented ISO-data companion packages, rational-weight allocation, explicit FX
triangulation policies, and additional locale-display options may be added as
separate layers. Ledgers, tax rules, payments, and financial instruments remain
downstream domains.

The runnable ECB example confirms the provider boundary: an adapter chooses an
HTTP client, series coverage, retries, timestamp interpretation, and freshness
rules. These are operational policies, so a supported provider belongs in a
separately versioned companion such as `@effect-money/fx-ecb`, not in the
network-free arithmetic package.

## Cohort and research record

Development targets exactly `effect@4.0.0-beta.102` and
`@effect/vitest@4.0.0-beta.102`, the current Effect v4 cohort inspected on
2026-08-01. It is used as both peer and development dependency so package
managers cannot install a second runtime cohort. Current Effect source was
inspected for `Schema`, `Result`, `DateTime`, `Context.Service`, testing, value
objects, and package exports. `effect-units@0.3.0` was inspected for its current
module layout, value-object/schema patterns, neutral build, Changesets, CI, and
consumer-facing packaging. Dinero.js 2.0.2 documentation was reviewed only as a
domain-coverage checklist after deriving the model above; no implementation code
or API shape was copied.

## Known beta risks

Effect v4 is still beta and may change its schema or service APIs. The exact peer
pin intentionally makes incompatibility fail at installation rather than produce
two Effect identities. `Intl` output varies by host ICU data; tests compare the
supported option set with the executing host rather than promise identical text
across different ICU versions. The published beta.102 declarations also refer
to an internal `SchemaAST.Sentinel` without exporting it. A narrow declaration
merge in `src/internal/effectCompat.ts` supplies only that missing marker so the
consumer gate can keep `skipLibCheck: false`; it can be removed when the Effect
package exports the type.

TypeScript 7.0.2 is the authoritative compiler. TSTyche 7.2.2 expects the old
JavaScript compiler API, which TypeScript 7 no longer ships. The repository
therefore carries a reproducible package-manager patch that lets TSTyche use an
aliased TypeScript 6.0.3 compiler for matcher-style assertions. A second
negative-test compilation always runs with TypeScript 7.0.2, so the compatibility
fallback cannot hide public API failures in the supported compiler.
