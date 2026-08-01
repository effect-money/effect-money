---
title: Self-hosting the docs
description: Build and serve this Tome site without Tome Cloud or another documentation SaaS.
---

# Self-hosting the docs

The documentation stack is fully open source and local:

- `effect-docs` reads checked declarations and writes Markdown;
- Tome renders Markdown and builds local Pagefind search;
- the final output is static HTML, JavaScript, CSS, and machine-readable text.

Build it from the repository root:

```sh
bun install
bun run docs:generate
bun run docs:check
```

The static site is written to `docs/out/`. Serve that directory with any static
HTTP server. No login, API key, cloud project, hosted search, analytics, or AI
provider is configured.

For local writing:

```sh
bun run docs:dev
```

The Tome configuration enables only the local search provider and static MCP
metadata. The MCP server itself is disabled. The HTML shell uses system fonts,
so it does not fetch a font service.

Generated API reference pages are checked into the repository. Readers can use
them as ordinary Markdown even without Tome.
