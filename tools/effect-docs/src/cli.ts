#!/usr/bin/env bun
import { resolve } from "node:path"

import * as Effect from "effect/Effect"

import type { EffectDocsConfig, GenerationMode } from "./index.ts"
import { run } from "./index.ts"

const mode = process.argv[2] as GenerationMode | undefined
const configPath = process.argv[3]

if ((mode !== "generate" && mode !== "check") || configPath === undefined) {
  console.error("Usage: effect-docs <generate|check> <config.mjs>")
  process.exitCode = 1
} else {
  try {
    const imported = (await import(resolve(configPath))) as { readonly default: EffectDocsConfig }
    const summary = await Effect.runPromise(run(imported.default, mode))
    console.log(
      `${mode === "generate" ? "Generated" : "Checked"} ${summary.symbols} public symbols in ${summary.modules} modules (${summary.files.length} files).`,
    )
  } catch (cause) {
    console.error(cause)
    process.exitCode = 1
  }
}
