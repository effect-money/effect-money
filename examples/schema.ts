import { Result, Schema } from "effect"
import { Currency, CurrencyRegistry, Money } from "effect-money"

const EUR = Currency.makeUnsafe({ code: "EUR", minorPerMajor: 100n, displayDigits: 2 } as const)
const USD = Currency.makeUnsafe({ code: "USD", minorPerMajor: 100n, displayDigits: 2 } as const)

const Fare = Schema.Struct({
  base: Money.MoneyFromStruct(EUR),
  taxes: Money.MoneyFromStruct(EUR),
  total: Money.MoneyFromStruct(EUR),
})

const base = Money.make(EUR, 129_995n)
const taxes = Money.make(EUR, 18_432n)
const encoded = Schema.encodeSync(Fare)({
  base,
  taxes,
  total: Money.add(base, taxes),
})

const registry = Result.getOrThrow(CurrencyRegistry.make([EUR, USD] as const))
const DynamicMoney = Money.MoneyFromDynamicStruct(registry)
const decoded = Schema.decodeUnknownSync(DynamicMoney)({ currency: "USD", amount: "4200" })

void encoded
void decoded
