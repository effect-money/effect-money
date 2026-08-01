# effect-docs

`effect-docs` turns checked TypeScript declaration files into Markdown for a
Tome documentation site. It is a private workspace tool today, but it is kept
separate so it can become a small reusable package later.

It exists because a normal TypeScript reference generator does not explain the
parts of an Effect API that matter most:

- the success and failure sides of `Result`;
- the success, error, and requirement channels of `Effect`;
- what a `Layer` provides and requires;
- when `Option.none` is ordinary absence;
- which values are Effect schemas;
- why `NoInfer` appears in a type-safe API.

The generator reads declarations emitted by the repository's TypeScript 7
compiler. TypeScript 7 does not expose the old JavaScript compiler API, so the
reader uses the pinned `typescript-classic@6.0.3` compatibility package. This is
the same split already used by the patched TSTyche setup: TypeScript 7 remains
the authoritative compiler.

Run:

```sh
bun run docs:generate
bun run docs:check
bun run docs:dev
```

`docs:check` fails when an export has no plain-English description, when a
description refers to an export that no longer exists, or when checked-in
Markdown differs from fresh output. This makes public API coverage explicit.

The tool and the Tome site are fully local and open source. They do not call a
hosted documentation, search, analytics, or AI service.
