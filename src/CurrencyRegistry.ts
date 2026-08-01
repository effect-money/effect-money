import * as Equal from "effect/Equal"
import * as Hash from "effect/Hash"
import type * as Inspectable from "effect/Inspectable"
import * as Option from "effect/Option"
import type * as Pipeable from "effect/Pipeable"
import * as Predicate from "effect/Predicate"
import * as Result from "effect/Result"

import * as Currency from "./Currency.ts"
import { CurrencyDefinitionConflict } from "./Errors.ts"
import { RegistryTypeId } from "./internal/typeIds.ts"
import { ValueObjectProto } from "./internal/valueObject.ts"

export { RegistryTypeId as TypeId }
export type TypeId = typeof RegistryTypeId

const currenciesSymbol: unique symbol = Symbol.for("effect-money/CurrencyRegistry/currencies")

export interface CurrencyRegistry<C extends Currency.AnyCurrency = Currency.AnyCurrency>
  extends Equal.Equal, Inspectable.Inspectable, Pipeable.Pipeable {
  readonly [RegistryTypeId]: TypeId
  readonly [currenciesSymbol]: ReadonlyArray<C>
}

export const isCurrencyRegistry = (value: unknown): value is CurrencyRegistry =>
  Predicate.hasProperty(value, RegistryTypeId)

const orderedValues = (registry: CurrencyRegistry): ReadonlyArray<Currency.AnyCurrency> =>
  registry[currenciesSymbol]

const Proto = {
  ...ValueObjectProto,
  [RegistryTypeId]: RegistryTypeId,
  [Equal.symbol](this: CurrencyRegistry, that: unknown): boolean {
    if (
      !isCurrencyRegistry(that) ||
      this[currenciesSymbol].length !== that[currenciesSymbol].length
    ) {
      return false
    }
    for (const currency of this[currenciesSymbol]) {
      const other = that[currenciesSymbol].find((candidate) => candidate.code === currency.code)
      if (other === undefined || !Currency.equals(currency, other)) return false
    }
    return true
  },
  [Hash.symbol](this: CurrencyRegistry): number {
    let output = Hash.string("effect-money/CurrencyRegistry")
    for (const currency of orderedValues(this)) {
      output = Hash.combine(output)(Currency.hash(currency))
    }
    return output
  },
  toJSON(this: CurrencyRegistry) {
    return { _id: "CurrencyRegistry", currencies: orderedValues(this).map(Currency.toStruct) }
  },
} as const

const fromCurrencies = <C extends Currency.AnyCurrency>(
  currencies: ReadonlyArray<C>,
): CurrencyRegistry<C> =>
  Object.freeze(
    Object.assign(Object.create(Proto), { [currenciesSymbol]: Object.freeze([...currencies]) }),
  )

export const empty: CurrencyRegistry<never> = fromCurrencies<never>([])

export const add = <C extends Currency.AnyCurrency, D extends Currency.AnyCurrency>(
  registry: CurrencyRegistry<C>,
  currency: D,
): Result.Result<CurrencyRegistry<C | D>, CurrencyDefinitionConflict> => {
  const current = registry[currenciesSymbol].find((candidate) => candidate.code === currency.code)
  if (current !== undefined) {
    return Currency.equals(current, currency)
      ? Result.succeed(registry as CurrencyRegistry<C | D>)
      : Result.fail(
          new CurrencyDefinitionConflict({
            code: currency.code,
            existingFingerprint: Currency.fingerprint(current),
            incomingFingerprint: Currency.fingerprint(currency),
          }),
        )
  }
  return Result.succeed(
    fromCurrencies(
      [...registry[currenciesSymbol], currency].sort((left, right) =>
        left.code.localeCompare(right.code),
      ),
    ),
  )
}

export const make = <const C extends ReadonlyArray<Currency.AnyCurrency>>(
  currencies: C,
): Result.Result<CurrencyRegistry<C[number]>, CurrencyDefinitionConflict> => {
  let registry: CurrencyRegistry<Currency.AnyCurrency> = empty
  for (const currency of currencies) {
    const added = add(registry, currency)
    if (Result.isFailure(added)) return Result.fail(added.failure)
    registry = added.success
  }
  return Result.succeed(registry as CurrencyRegistry<C[number]>)
}

export const get = <C extends Currency.AnyCurrency>(
  registry: CurrencyRegistry<C>,
  code: string,
): Option.Option<C> =>
  Option.fromUndefinedOr(registry[currenciesSymbol].find((currency) => currency.code === code))

export const has = (registry: CurrencyRegistry, code: string): boolean =>
  registry[currenciesSymbol].some((currency) => currency.code === code)

export const remove = <C extends Currency.AnyCurrency>(
  registry: CurrencyRegistry<C>,
  code: string,
): CurrencyRegistry<C> => {
  if (!has(registry, code)) return registry
  return fromCurrencies(registry[currenciesSymbol].filter((currency) => currency.code !== code))
}

export const values = <C extends Currency.AnyCurrency>(
  registry: CurrencyRegistry<C>,
): ReadonlyArray<C> => registry[currenciesSymbol]

export const merge = <A extends Currency.AnyCurrency, B extends Currency.AnyCurrency>(
  left: CurrencyRegistry<A>,
  right: CurrencyRegistry<B>,
): Result.Result<CurrencyRegistry<A | B>, CurrencyDefinitionConflict> => {
  let output: CurrencyRegistry<Currency.AnyCurrency> = left
  for (const currency of right[currenciesSymbol]) {
    const added = add(output, currency)
    if (Result.isFailure(added)) return Result.fail(added.failure)
    output = added.success
  }
  return Result.succeed(output as CurrencyRegistry<A | B>)
}
