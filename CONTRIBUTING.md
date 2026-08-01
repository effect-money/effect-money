# Contributing

Thank you for helping improve `effect-money`.

## Set up

Install Bun, then run:

```sh
bun install
bun run check
```

The repository pins Effect and the toolchain. Do not update only one Effect
package. Keep `effect`, `@effect/vitest`, the peer dependency, and the documented
cohort aligned.

## Rules for monetary code

- Never use floating-point arithmetic for an amount, rate, share, or rounding
  decision.
- Never turn a `MoneyFraction` into `Money` without an explicit rounding policy
  or a proof that it is already integral.
- Never compare currencies by code alone.
- Never weaken the invariant currency type parameters to make a type error go
  away.
- Never encode an arbitrary-size amount as a JSON number.
- Keep allocation work proportional to recipient count, not amount magnitude.
- Use a schema-backed tagged error for an expected public failure.

## Tests

Add small boundary tests and a property law for new arithmetic. Include negative
values, zero, exact ties, and very large integers where they matter. Negative
type tests are required for any operation whose safety depends on a currency or
rate direction.

The main commands are:

```sh
bun run test:unit
bun run test:property
bun run test:types
bun run typecheck
bun run check
```

Property tests use deterministic seeds so CI failures can be replayed. When a
failure reveals a real edge case, add a direct regression test too.

## Documentation and changes

Write public documentation in short, direct sentences. Explain what a value
means, which unit it uses, and what can fail. For a public API change, update
`effect-docs.config.mjs` and run `bun run docs:generate`. The generator checks
that every export has a description. `bun run docs:check` verifies the generated
Markdown and builds the self-hosted Tome site.

Add a Changeset for every public behavior or API change:

```sh
bun run changeset
```

Do not change canonical encodings casually. A field name or numeric meaning can
affect databases and signed messages even when TypeScript still compiles.
