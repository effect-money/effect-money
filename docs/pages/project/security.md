---
title: Security
description: Input limits, complexity guarantees, and trusted versus untrusted APIs.
---

# Security

Treat every numeric string from outside your program as untrusted.

## Limits

- Integer and decimal components default to at most 1,024 digits.
- Currency codes are at most 32 ASCII characters.
- Display precision is at most 100 decimal digits.
- Denominator zero is rejected before normalization.
- Amounts are decoded from strings, never unsafe JSON numbers.

Limits are checked before `BigInt` construction. Applications may choose a
different numeric-string limit through decoder options.

## Complexity

Bigint arithmetic costs depend on operand digit length. Rational normalization
uses Euclid's algorithm. Allocation depends on recipient count and sorting; it
never loops once per minor unit. Locale formatting depends on output digit
length.

## Trust boundary

Safe constructors return `Result`. Schema decoders validate unknown data.
Constructors ending in `Unsafe` may throw and are only for trusted source-code
literals.

The core reads no environment variables, uses no Node-only APIs, performs no
network access, and has no mutable global registry.

See the repository root `SECURITY.md` for reporting instructions and the full
security contract.
