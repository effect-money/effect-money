import { Schema } from "effect"
import { Bench } from "tinybench"

import * as Allocation from "../src/Allocation.ts"
import * as Currency from "../src/Currency.ts"
import * as ExchangeRate from "../src/ExchangeRate.ts"
import * as Format from "../src/Format.ts"
import * as Money from "../src/Money.ts"
import * as Rational from "../src/Rational.ts"

const EUR = Currency.makeUnsafe({ code: "EUR", minorPerMajor: 100n, displayDigits: 2 } as const)
const USD = Currency.makeUnsafe({ code: "USD", minorPerMajor: 100n, displayDigits: 2 } as const)
const hugeA = BigInt("9".repeat(2_000))
const hugeB = BigInt("8".repeat(2_000))
const rationalA = Rational.makeUnsafe(hugeA, hugeB)
const rationalB = Rational.makeUnsafe(hugeB, hugeA)
const moneyA = Money.make(EUR, hugeA)
const moneyB = Money.make(EUR, hugeB)
const rate = ExchangeRate.makeUnsafe({ from: EUR, to: USD, rate: rationalA })
const moneySchema = Money.MoneyFromStruct(EUR)
const schemaMoney = Money.make(EUR, BigInt("9".repeat(1_000)))
const encodedMoney = { currency: "EUR" as const, amount: schemaMoney.minorUnits.toString() }
const weights10 = new Array<bigint>(10).fill(1n)
const weights100 = new Array<bigint>(100).fill(1n)
const weights10_000 = new Array<bigint>(10_000).fill(1n)

const benchmark = new Bench({ time: 250, warmupTime: 100 })

benchmark
  .add("Rational normalization (2,000 digits)", () => Rational.makeUnsafe(hugeA, hugeB))
  .add("Rational addition (2,000 digits)", () => Rational.add(rationalA, rationalB))
  .add("Rational multiplication (2,000 digits)", () => Rational.multiply(rationalA, rationalB))
  .add("Decimal parsing (1,000 digits)", () =>
    Rational.fromDecimalString(`${"9".repeat(500)}.${"1".repeat(500)}`),
  )
  .add("Money addition (2,000 digits)", () => Money.add(moneyA, moneyB))
  .add("Allocation: 2 recipients", () => Allocation.allocate(moneyA, [1n, 1n]))
  .add("Allocation: 10 recipients", () => Allocation.allocate(moneyA, weights10))
  .add("Allocation: 100 recipients", () => Allocation.allocate(moneyA, weights100))
  .add("Allocation: 10,000 recipients", () => Allocation.allocate(moneyA, weights10_000))
  .add("Exchange conversion", () => ExchangeRate.convertExact(rate, moneyA))
  .add("Schema decode", () => Schema.decodeUnknownSync(moneySchema)(encodedMoney))
  .add("Schema encode", () => Schema.encodeSync(moneySchema)(schemaMoney))
  .add("Locale formatting", () => Format.intl(moneyA, "en-US", { currencyDisplay: "code" }))

await benchmark.run()

console.table(
  benchmark.tasks.map((task) => {
    const result = task.result
    return {
      benchmark: task.name,
      "ops/sec": "throughput" in result ? Math.round(result.throughput.mean) : "failed",
      "mean ms": "latency" in result ? Number(result.latency.mean.toFixed(4)) : "failed",
    }
  }),
)
