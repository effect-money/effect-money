// Tome 0.8.1 bundles a CommonJS dependency into ESM and checks for a global
// `require` before loading Node built-ins. Node ESM does not define one. Keep
// this narrow compatibility shim beside the docs package until Tome fixes the
// bundle; it does not affect the generated site or the effect-money package.
import { createRequire } from "node:module"
import { dirname } from "node:path"
import { fileURLToPath } from "node:url"

globalThis.require = createRequire(import.meta.url)
globalThis.__filename = fileURLToPath(import.meta.url)
globalThis.__dirname = dirname(globalThis.__filename)
