import { execFileSync } from "node:child_process"
import { existsSync, mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"

const project = resolve(import.meta.dirname, "..")
const temporary = mkdtempSync(join(tmpdir(), "effect-money-browser-"))

try {
  execFileSync(
    "bun",
    ["build", "src/index.ts", "--target=browser", "--minify", `--outdir=${temporary}`],
    { cwd: project, stdio: "pipe" },
  )
  if (!existsSync(join(temporary, "index.js"))) {
    throw new Error("browser bundle was not produced")
  }
  console.log("browser bundle passed")
} finally {
  rmSync(temporary, { recursive: true, force: true })
}
