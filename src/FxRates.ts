import * as Clock from "effect/Clock"
import * as Context from "effect/Context"
import * as DateTime from "effect/DateTime"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"

import * as Currency from "./Currency.ts"
import {
  InvalidProviderRate,
  ProviderFailure,
  RateNotFound,
  StaleRate,
  UnsupportedCurrencyPair,
} from "./Errors.ts"
import * as ExchangeRate from "./ExchangeRate.ts"

export type FxRateError =
  | RateNotFound
  | UnsupportedCurrencyPair
  | StaleRate
  | ProviderFailure
  | InvalidProviderRate

export interface QuoteOptions {
  readonly at?: DateTime.Utc
  readonly kind?: ExchangeRate.RateKind
  readonly maximumAge?: Duration.Duration
}

export interface FxRatesShape {
  readonly quote: <From extends Currency.AnyCurrency, To extends Currency.AnyCurrency>(
    from: From,
    to: To,
    options?: QuoteOptions,
  ) => Effect.Effect<ExchangeRate.ExchangeRateQuote<From, To>, FxRateError>
}

/** Capability for obtaining evidence-backed, directed exchange-rate quotes. */
export class FxRates extends Context.Service<FxRates, FxRatesShape>()("effect-money/FxRates") {}

export interface TableOptions {
  /** Disabled by default. Inversion is exact but must be requested explicitly. */
  readonly automaticInversion?: boolean
}

type AnyQuote = ExchangeRate.ExchangeRateQuote<any, any>

const latest = (quotes: ReadonlyArray<AnyQuote>): AnyQuote | undefined => {
  let output: AnyQuote | undefined
  for (const candidate of quotes) {
    if (
      output === undefined ||
      DateTime.toEpochMillis(candidate.observedAt) > DateTime.toEpochMillis(output.observedAt)
    ) {
      output = candidate
    }
  }
  return output
}

const invertQuote = (value: AnyQuote): AnyQuote =>
  ExchangeRate.quote({
    rate: ExchangeRate.invert(value.rate),
    observedAt: value.observedAt,
    source: value.source,
    kind: value.kind,
  })

/**
 * Builds a deterministic in-memory provider. It selects the newest matching
 * quote at or before `at` (or the current Effect clock), does no triangulation,
 * and only inverts when enabled.
 */
export const layerFromTable = (
  table: ReadonlyArray<AnyQuote>,
  tableOptions: TableOptions = {},
): Layer.Layer<FxRates> => {
  const entries = Object.freeze([...table])
  const service: FxRatesShape = {
    quote: <From extends Currency.AnyCurrency, To extends Currency.AnyCurrency>(
      from: From,
      to: To,
      options: QuoteOptions = {},
    ) =>
      Effect.gen(function* () {
        const kind = options.kind ?? "mid"
        const atMillis =
          options.at === undefined
            ? yield* Clock.currentTimeMillis
            : DateTime.toEpochMillis(options.at)
        const eligible = (candidate: AnyQuote): boolean =>
          candidate.kind === kind && DateTime.toEpochMillis(candidate.observedAt) <= atMillis

        let selected = latest(
          entries.filter(
            (candidate) =>
              eligible(candidate) &&
              Currency.equals(candidate.rate.from, from) &&
              Currency.equals(candidate.rate.to, to),
          ),
        )

        if (selected === undefined && tableOptions.automaticInversion === true) {
          const reverse = latest(
            entries.filter(
              (candidate) =>
                eligible(candidate) &&
                Currency.equals(candidate.rate.from, to) &&
                Currency.equals(candidate.rate.to, from),
            ),
          )
          if (reverse !== undefined) selected = invertQuote(reverse)
        }

        if (selected === undefined) {
          return yield* new RateNotFound({ from: from.code, to: to.code, kind })
        }

        if (options.maximumAge !== undefined) {
          const age = atMillis - DateTime.toEpochMillis(selected.observedAt)
          const maximumAgeMillis = Duration.toMillis(options.maximumAge)
          if (age > maximumAgeMillis) {
            return yield* new StaleRate({
              from: from.code,
              to: to.code,
              observedAt: DateTime.formatIso(selected.observedAt),
              maximumAgeMillis,
            })
          }
        }

        // Runtime currency checks above prove this invariant pair. The cast is
        // isolated to the provider boundary where generic evidence is recovered.
        return selected as ExchangeRate.ExchangeRateQuote<From, To>
      }),
  }
  return Layer.succeed(FxRates, service)
}

export const layerConstant = <From extends Currency.AnyCurrency, To extends Currency.AnyCurrency>(
  value: ExchangeRate.ExchangeRateQuote<From, To>,
  options: TableOptions = {},
): Layer.Layer<FxRates> => layerFromTable([value], options)
