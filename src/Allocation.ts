import * as Result from "effect/Result"

import type * as Currency from "./Currency.ts"
import * as Money from "./Money.ts"
import { allocateMinorUnits, type AllocationError } from "./internal/allocation.ts"
import { makeMoney } from "./internal/moneyValue.ts"

export type { AllocationError }

/**
 * Deterministic largest-remainder allocation. Equal remainders are resolved by
 * original input order. Negative amounts are allocated by sign symmetry.
 */
export const allocate = <C extends Currency.AnyCurrency>(
  amount: Money.Money<C>,
  weights: ReadonlyArray<bigint>,
): Result.Result<readonly [Money.Money<C>, ...Array<Money.Money<C>>], AllocationError> =>
  Result.map(
    allocateMinorUnits(amount.minorUnits, weights),
    (shares) =>
      shares.map((share) => makeMoney(amount.currency, share)) as [
        Money.Money<C>,
        ...Array<Money.Money<C>>,
      ],
  )

/** Alias emphasizing stable input-order tie-breaking. */
export const allocateStable = allocate
