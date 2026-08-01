import * as Result from "effect/Result"

import { EmptyAllocation, NegativeAllocationWeight, ZeroAllocationWeightTotal } from "../Errors.ts"

export type AllocationError = EmptyAllocation | NegativeAllocationWeight | ZeroAllocationWeightTotal

interface Share {
  readonly index: number
  readonly base: bigint
  readonly remainder: bigint
}

/**
 * Largest-remainder allocation over the absolute amount. The residual is less
 * than recipient count, so distribution is one bounded pass, never amount-sized.
 */
export const allocateMinorUnits = (
  amount: bigint,
  weights: ReadonlyArray<bigint>,
): Result.Result<readonly [bigint, ...Array<bigint>], AllocationError> => {
  if (weights.length === 0) return Result.fail(new EmptyAllocation())

  let totalWeight = 0n
  for (let index = 0; index < weights.length; index += 1) {
    const weight = weights[index]!
    if (weight < 0n) {
      return Result.fail(new NegativeAllocationWeight({ index, weight: String(weight) }))
    }
    totalWeight += weight
  }
  if (totalWeight === 0n) return Result.fail(new ZeroAllocationWeightTotal())

  const magnitude = amount < 0n ? -amount : amount
  const shares: Array<Share> = weights.map((weight, index) => {
    const product = magnitude * weight
    return { index, base: product / totalWeight, remainder: product % totalWeight }
  })
  const baseTotal = shares.reduce((sum, share) => sum + share.base, 0n)
  // Largest-remainder floors leave fewer than `weights.length` units, so this
  // conversion is bounded by the maximum JavaScript array length, not amount.
  const remaining = Number(magnitude - baseTotal)

  const priority = [...shares].sort((left, right) => {
    if (left.remainder === right.remainder) return left.index - right.index
    return left.remainder > right.remainder ? -1 : 1
  })
  const output = shares.map((share) => share.base)
  for (let index = 0; index < remaining; index += 1) {
    const recipient = priority[index]!
    output[recipient.index] = output[recipient.index]! + 1n
  }
  if (amount < 0n) {
    for (let index = 0; index < output.length; index += 1) output[index] = -output[index]!
  }
  return Result.succeed(output as [bigint, ...Array<bigint>])
}
