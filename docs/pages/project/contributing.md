---
title: Contributing
description: How to change the monetary kernel and its documentation safely.
---

# Contributing

Install dependencies and run the complete quality gate:

```sh
bun install
bun run check
```

When a public API changes, update its simple-English entry in
`effect-docs.config.mjs`, then run:

```sh
bun run docs:generate
```

The generator fails if an exported symbol lacks documentation or if the config
names a symbol that does not exist. CI uses `docs:check` to fail on stale output.

For arithmetic changes:

- do not introduce floating-point money arithmetic;
- do not add implicit rounding;
- preserve invariant currency generics;
- add or extend property laws;
- add boundary and negative-value tests;
- run type tests and the strict external consumer test.

The repository root `CONTRIBUTING.md` and `AGENTS.md` contain the full workflow.
