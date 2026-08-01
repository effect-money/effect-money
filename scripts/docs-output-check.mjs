import { readFileSync, readdirSync } from "node:fs"
import { extname, join, resolve } from "node:path"

const output = resolve(import.meta.dirname, "../docs/out")
const files = readdirSync(output, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name))

const textFiles = files.filter((file) => [".html", ".js"].includes(extname(file)))
const text = textFiles.map((file) => readFileSync(file, "utf8"))

if (text.some((contents) => contents.includes("cdn.jsdelivr.net/npm/mermaid"))) {
  throw new Error("the generated documentation imports Mermaid from jsDelivr")
}

const diagramPages = text.filter((contents) => contents.includes("```mermaid")).length
if (diagramPages < 3) {
  throw new Error(`expected at least 3 pages with Mermaid diagrams, found ${diagramPages}`)
}

if (!files.some((file) => /^mermaid\.core-[\w-]+\.js$/.test(file.split("/").at(-1) ?? ""))) {
  throw new Error("the locally bundled Mermaid runtime is missing")
}

console.log(`docs output passed: ${diagramPages} diagram pages use bundled Mermaid`)
