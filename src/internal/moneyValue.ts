import * as Equal from "effect/Equal"
import * as Hash from "effect/Hash"
import type * as Inspectable from "effect/Inspectable"
import type * as Pipeable from "effect/Pipeable"
import * as Predicate from "effect/Predicate"

import * as Currency from "../Currency.ts"
import { MoneyTypeId } from "./typeIds.ts"
import { ValueObjectProto } from "./valueObject.ts"

export interface Money<C extends Currency.AnyCurrency = Currency.AnyCurrency>
  extends Equal.Equal, Inspectable.Inspectable, Pipeable.Pipeable {
  readonly [MoneyTypeId]: typeof MoneyTypeId
  readonly currency: C
  readonly minorUnits: bigint
  readonly _invariant: (currency: C) => C
}

export const isMoney = (value: unknown): value is Money => Predicate.hasProperty(value, MoneyTypeId)

const Proto = {
  ...ValueObjectProto,
  [MoneyTypeId]: MoneyTypeId,
  [Equal.symbol](this: Money, that: unknown): boolean {
    return (
      isMoney(that) &&
      Currency.equals(this.currency, that.currency) &&
      this.minorUnits === that.minorUnits
    )
  },
  [Hash.symbol](this: Money): number {
    return Hash.combine(Currency.hash(this.currency))(Hash.hash(this.minorUnits))
  },
  toJSON(this: Money) {
    return { _id: "Money", currency: this.currency.code, amount: String(this.minorUnits) }
  },
} as const

export const makeMoney = <C extends Currency.AnyCurrency>(
  currency: C,
  minorUnits: bigint,
): Money<C> =>
  // The cast is isolated to the invariant carrier; all runtime fields are exact.
  Object.freeze(
    Object.assign(Object.create(Proto), {
      currency,
      minorUnits,
      _invariant: (value: unknown) => value,
    }),
  ) as Money<C>
