# Security

Money values often cross database and network boundaries. Treat every decoded
string and currency definition as untrusted unless it was declared directly in
your source code.

## Supported release

Security fixes are made on the latest `0.x` release. While Effect v4 is in beta,
each `effect-money` release supports one exact Effect version. This prevents two
different Effect runtimes from being installed by accident.

## Report a problem

Please report a suspected vulnerability with a private GitHub security advisory
for the `effect-money` repository. Include the affected version, a small way to
reproduce the problem, its likely impact, and any suggested fix. Do not publish
an exploit before maintainers have had a reasonable chance to respond.

## Input limits

- Integer and decimal components are limited to 1,024 digits by default.
- The limit is checked before calling `BigInt`.
- Currency codes are limited to 32 ASCII characters.
- Display precision is limited to 100 decimal digits.
- Currency subdivisions must be positive and must divide
  `10^displayDigits`.
- Rational denominators cannot be zero.
- Cash and rounding increments must be positive.
- Allocation must have at least one weight, no negative weights, and a positive
  total weight.

Schema and parser factories let a trusted application choose a different digit
limit. Lower the limit when your domain has smaller, known bounds. Raising it
increases CPU and memory cost for hostile input.

## Arithmetic cost

The library uses arbitrary-size integers. Cost grows with the number of input
digits. Rational normalization uses Euclid's algorithm. Addition,
multiplication, and conversion use a bounded number of integer operations.

Allocation costs `O(n log n)` time and `O(n)` memory for `n` recipients. It does
not loop once per cent or once per remaining unit. Even a very large amount only
causes one quotient/remainder pass and a recipient sort.

No parser recurses according to the numeric value. No module reads environment
variables, starts a network request, or runs an Effect runtime.

## Trusted and untrusted constructors

Use safe constructors such as `Currency.make`, `Rational.make`, and the schema
decoders for external data. They return typed failures.

Constructors whose names end in `Unsafe` are only for literals and definitions
that the programmer controls. They may throw when their invariant is broken.
They must not be used directly on network, database, form, or JSON input.

## Floating-point input is not supported

Do not convert a monetary `number` into this library. A decimal such as `0.1`
may already be inexact before the library sees it. Use a canonical decimal
string, a minor-unit `bigint`, or an exact `Rational` instead.

The locale formatter is output-only. Locale-formatted text is not canonical
data and is never accepted as money input.

## Data boundaries

Canonical money JSON stores the amount as a decimal string. A JSON number is
rejected even when it happens to be small. Dynamic money decoding also requires
an explicit immutable currency registry, so a code cannot silently invent its
own subdivision.

Exchange rates carry a direction. Quotes also carry their observation time,
source, and kind. Applications should request a suitable maximum age when stale
rate evidence would be unsafe.
