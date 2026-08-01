import { execFileSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync, statSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"

const project = resolve(import.meta.dirname, "..")
const temporary = mkdtempSync(join(tmpdir(), "effect-money-pack-"))

try {
  execFileSync("bun", ["pm", "pack", "--ignore-scripts", "--quiet", "--destination", temporary], {
    cwd: project,
    stdio: "pipe",
  })
  const tarball = join(temporary, "effect-money-0.1.0.tgz")
  const listing = execFileSync("tar", ["-tzf", tarball], { encoding: "utf8" })
  const required = [
    "package/package.json",
    "package/README.md",
    "package/LICENSE",
    "package/dist/index.js",
    "package/dist/index.d.ts",
    "package/dist/Money.js",
    "package/dist/Money.d.ts",
    "package/dist/testing/index.js",
  ]
  for (const file of required) {
    if (!listing.split("\n").includes(file)) throw new Error(`packed file is missing: ${file}`)
  }
  const manifest = JSON.parse(readFileSync(join(project, "package.json"), "utf8"))
  for (const value of Object.values(manifest.exports)) {
    if (typeof value !== "object" || value === null || !("import" in value)) continue
    const path = `package/${value.import.replace(/^\.\//, "")}`
    if (!listing.split("\n").includes(path)) {
      throw new Error(`declared package export is missing: ${path}`)
    }
  }
  if (listing.includes("references/") || listing.includes("test/")) {
    throw new Error("development-only files leaked into the package")
  }
  const bytes = statSync(tarball).size
  console.log(`packed size: ${bytes} bytes (${(bytes / 1024).toFixed(1)} KiB)`)
} finally {
  rmSync(temporary, { recursive: true, force: true })
}
