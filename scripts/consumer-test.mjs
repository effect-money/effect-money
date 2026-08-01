import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"

const project = resolve(import.meta.dirname, "..")
const temporary = mkdtempSync(join(tmpdir(), "effect-money-consumer-"))
const modules = join(temporary, "node_modules")
const packageDirectory = join(modules, "effect-money")
const commandEnvironment = {
  ...process.env,
  TMPDIR: join(temporary, "tmp"),
  npm_config_cache: join(temporary, "npm-cache"),
}

try {
  execFileSync("bun", ["pm", "pack", "--ignore-scripts", "--quiet", "--destination", temporary], {
    cwd: project,
    stdio: "pipe",
  })
  const tarball = join(temporary, "effect-money-0.1.0.tgz")
  mkdirSync(commandEnvironment.TMPDIR)
  writeFileSync(
    join(temporary, "package.json"),
    JSON.stringify({ name: "effect-money-strict-consumer", private: true, type: "module" }),
  )
  execFileSync(
    "npm",
    [
      "install",
      "--offline",
      "--ignore-scripts",
      "--legacy-peer-deps",
      "--no-package-lock",
      "--no-save",
      tarball,
    ],
    { cwd: temporary, env: commandEnvironment, stdio: "pipe" },
  )
  symlinkSync(join(project, "node_modules/effect"), join(modules, "effect"), "dir")
  writeFileSync(
    join(temporary, "package.json"),
    JSON.stringify(
      {
        name: "effect-money-strict-consumer",
        private: true,
        type: "module",
        dependencies: {
          "effect-money": "0.1.0",
          effect: "4.0.0-beta.102",
        },
      },
      null,
      2,
    ),
  )
  writeFileSync(
    join(temporary, "tsconfig.json"),
    JSON.stringify(
      {
        compilerOptions: {
          target: "ES2022",
          module: "NodeNext",
          moduleResolution: "NodeNext",
          strict: true,
          skipLibCheck: false,
          exactOptionalPropertyTypes: true,
          noUncheckedIndexedAccess: true,
          noEmit: true,
          lib: ["ES2022", "ES2020.Intl", "ESNext.Disposable", "DOM"],
        },
        include: ["index.ts"],
      },
      null,
      2,
    ),
  )
  writeFileSync(
    join(temporary, "index.ts"),
    `import { Result, Schema } from "effect"
import { Currency, ExchangeRate, Format, Money, MoneyFraction, Rational, Rounding } from "effect-money"
import * as DirectMoney from "effect-money/Money"

const EUR = Currency.makeUnsafe({ code: "EUR", minorPerMajor: 100n, displayDigits: 2 } as const)
const USD = Currency.makeUnsafe({ code: "USD", minorPerMajor: 100n, displayDigits: 2 } as const)
const euros = Money.make(EUR, 1234n)
const rate = ExchangeRate.makeUnsafe({ from: EUR, to: USD, rate: Rational.makeUnsafe(11n, 10n) })
const exact: MoneyFraction.MoneyFraction<typeof USD> = ExchangeRate.convertExact(rate, euros)
const settled: Money.Money<typeof USD> = MoneyFraction.quantize(exact, Rounding.currencyMinorUnit(Rounding.halfEven))
const decoded = Schema.decodeUnknownSync(DirectMoney.MoneyFromStruct(EUR))({ currency: "EUR", amount: "1234" })
const display = Result.getOrThrow(Format.intl(settled, "en-US"))
void decoded
void display
`,
  )
  execFileSync(join(project, "node_modules/.bin/tsc"), ["-p", "tsconfig.json"], {
    cwd: temporary,
    stdio: "inherit",
  })
  const publicModules = [
    "effect-money",
    "effect-money/Currency",
    "effect-money/CurrencyRegistry",
    "effect-money/Rational",
    "effect-money/Money",
    "effect-money/MoneyFraction",
    "effect-money/Rounding",
    "effect-money/Allocation",
    "effect-money/ExchangeRate",
    "effect-money/FxRates",
    "effect-money/Format",
    "effect-money/Errors",
    "effect-money/testing",
  ]
  execFileSync(
    "node",
    [
      "--input-type=module",
      "--eval",
      `await Promise.all(${JSON.stringify(publicModules)}.map((name) => import(name)))`,
    ],
    { cwd: temporary, stdio: "inherit" },
  )
  if (
    realpathSync(join(modules, "effect")) !== realpathSync(join(project, "node_modules/effect"))
  ) {
    throw new Error("consumer did not resolve the pinned Effect runtime")
  }
  console.log(`strict consumer passed (${packageDirectory.replace(temporary, "<temporary>")})`)
} finally {
  rmSync(temporary, { recursive: true, force: true })
}
