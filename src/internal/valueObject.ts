import * as Inspectable from "effect/Inspectable"
import * as Pipeable from "effect/Pipeable"

/** Shared immutable value-object behavior. Hosts provide `toJSON`. */
export const ValueObjectProto: Inspectable.Inspectable & Pipeable.Pipeable = {
  ...Inspectable.BaseProto,
  ...Pipeable.Prototype,
}

export const freeze = <A extends object>(value: A): Readonly<A> => Object.freeze(value)
