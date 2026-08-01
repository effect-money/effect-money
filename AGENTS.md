# Instructions for coding agents

This repository implements monetary invariants. A change that looks convenient
can silently change amounts, so follow these rules on every task.

- Never use floating-point money arithmetic.
- Never add implicit rounding or a default rounding policy.
- Never weaken currency generics, invariant carriers, or rate direction.
- Never cast around a negative type test.
- Never change a canonical encoding without documenting compatibility impact.
- Always add algebraic laws for new arithmetic.
- Always verify current Effect APIs against the exact installed version.
- Always keep Effect peer and development versions in one cohort.
- Always run `bun run check` before reporting completion.
- Every public export needs a simple-English entry in `effect-docs.config.mjs`.
- Run `bun run docs:generate` after changing public signatures or descriptions.
- Never edit generated files under `docs/pages/reference/` by hand.
- Keep the Tome site self-hosted. Do not add Cloud deploys, hosted search,
  analytics, AI providers, or another documentation SaaS dependency.

Use `apply_patch` for hand edits. Keep source runtime-portable and do not add
Node built-ins to `src`. Safe public APIs return typed failures. An unsafe
constructor may throw only when its name clearly says `Unsafe` and its intended
input is trusted static data.

Write README and reference documentation in simple English. State the unit of
every numeric field and say when an operation can fail. Keep mathematical edge
case comments near negative rounding, exact ties, rational normalization,
allocation remainders, and currency subdivision conversion.
