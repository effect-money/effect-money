import { Clock, DateTime, Duration, Effect, Layer, Option, Result } from "effect"
import { HttpClient, HttpClientResponse } from "effect/unstable/http"
import { Currency, Errors, ExchangeRate, FxRates, Rational } from "effect-money"

const providerName = "European Central Bank EXR"
const maximumResponseCharacters = 65_536

export interface EcbObservation {
  readonly currency: string
  readonly currencyDenominator: "EUR"
  readonly date: string
  readonly value: string
}

/** Small RFC 4180 parser used only for the bounded ECB response. */
const parseCsv = (input: string): ReadonlyArray<ReadonlyArray<string>> => {
  const rows: Array<Array<string>> = []
  let row: Array<string> = []
  let field = ""
  let quoted = false

  for (let index = 0; index < input.length; index += 1) {
    const character = input[index]!
    if (quoted) {
      if (character === '"' && input[index + 1] === '"') {
        field += '"'
        index += 1
      } else if (character === '"') {
        quoted = false
      } else {
        field += character
      }
    } else if (character === '"') {
      quoted = true
    } else if (character === ",") {
      row.push(field)
      field = ""
    } else if (character === "\n") {
      row.push(field.endsWith("\r") ? field.slice(0, -1) : field)
      rows.push(row)
      row = []
      field = ""
    } else {
      field += character
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.endsWith("\r") ? field.slice(0, -1) : field)
    rows.push(row)
  }
  return quoted ? [] : rows
}

const invalidProviderResponse = (reason: string): Errors.InvalidProviderRate =>
  new Errors.InvalidProviderRate({
    provider: providerName,
    from: "EUR",
    to: "unknown",
    reason,
  })

/** Decodes the one-row `csvdata` response without turning its decimal into a number. */
export const parseEcbObservation = (
  input: string,
): Result.Result<EcbObservation, Errors.InvalidProviderRate> => {
  if (input.length > maximumResponseCharacters) {
    return Result.fail(invalidProviderResponse("response exceeds 65,536 characters"))
  }
  const rows = parseCsv(input)
  const header = rows[0]
  const data = rows[1]
  if (header === undefined || data === undefined) {
    return Result.fail(invalidProviderResponse("response has no observation row"))
  }

  const field = (name: string): string | undefined => {
    const index = header.indexOf(name)
    return index === -1 ? undefined : data[index]
  }
  const currency = field("CURRENCY")
  const currencyDenominator = field("CURRENCY_DENOM")
  const date = field("TIME_PERIOD")
  const value = field("OBS_VALUE")
  if (
    currency === undefined ||
    currencyDenominator !== "EUR" ||
    date === undefined ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    value === undefined
  ) {
    return Result.fail(invalidProviderResponse("response fields do not match the EXR daily schema"))
  }
  if (Result.isFailure(Rational.fromDecimalString(value))) {
    return Result.fail(invalidProviderResponse("OBS_VALUE is not a canonical decimal"))
  }
  return Result.succeed({ currency, currencyDenominator: "EUR", date, value })
}

/**
 * A focused ECB adapter for one EUR-to-target pair. It belongs outside the
 * arithmetic package because it performs HTTP and depends on provider policy.
 */
export const layerEcbPair = <Eur extends Currency.AnyCurrency, Target extends Currency.AnyCurrency>(
  eur: Eur,
  target: Target,
): Layer.Layer<FxRates.FxRates, never, HttpClient.HttpClient> =>
  Layer.effect(
    FxRates.FxRates,
    Effect.gen(function* () {
      const baseClient = yield* HttpClient.HttpClient
      const client = baseClient.pipe(
        HttpClient.retryTransient({ retryOn: "errors-and-responses", times: 2 }),
      )

      const service: FxRates.FxRatesShape = {
        quote: (from, to, options = {}) =>
          Effect.gen(function* () {
            const kind = options.kind ?? "mid"
            if (!Currency.equals(from, eur) || !Currency.equals(to, target)) {
              return yield* new Errors.UnsupportedCurrencyPair({
                from: from.code,
                to: to.code,
              })
            }
            if (kind !== "mid") {
              return yield* new Errors.RateNotFound({ from: from.code, to: to.code, kind })
            }

            const url = new URL(
              `https://data-api.ecb.europa.eu/service/data/EXR/D.${encodeURIComponent(target.code)}.EUR.SP00.A`,
            )
            url.searchParams.set("format", "csvdata")
            url.searchParams.set("lastNObservations", "1")
            if (options.at !== undefined) {
              url.searchParams.set("endPeriod", DateTime.formatIsoDateUtc(options.at))
            }

            const body = yield* client.get(url, { accept: "text/csv" }).pipe(
              Effect.flatMap(HttpClientResponse.filterStatusOk),
              Effect.flatMap((response) => response.text),
              Effect.timeout("10 seconds"),
              Effect.mapError(
                (error) =>
                  new Errors.ProviderFailure({ provider: providerName, reason: String(error) }),
              ),
            )
            const parsed = parseEcbObservation(body)
            if (Result.isFailure(parsed)) return yield* parsed.failure
            if (parsed.success.currency !== target.code) {
              return yield* new Errors.InvalidProviderRate({
                provider: providerName,
                from: eur.code,
                to: target.code,
                reason: `response currency was ${parsed.success.currency}`,
              })
            }

            const exactRate = Rational.fromDecimalString(parsed.success.value)
            if (Result.isFailure(exactRate) || exactRate.success.numerator <= 0n) {
              return yield* new Errors.InvalidProviderRate({
                provider: providerName,
                from: eur.code,
                to: target.code,
                reason: "reference rate was not a positive exact decimal",
              })
            }
            // EXR supplies an observation day, not a publication timestamp.
            // Midnight UTC is a documented conservative freshness boundary.
            const observedAt = Option.getOrUndefined(
              DateTime.make(`${parsed.success.date}T00:00:00Z`),
            )
            if (observedAt === undefined) {
              return yield* new Errors.InvalidProviderRate({
                provider: providerName,
                from: eur.code,
                to: target.code,
                reason: `invalid observation date ${parsed.success.date}`,
              })
            }
            const evidence = ExchangeRate.quote({
              rate: ExchangeRate.makeUnsafe({ from, to, rate: exactRate.success }),
              observedAt,
              source: `ECB Data Portal EXR/D.${target.code}.EUR.SP00.A`,
              kind: "mid",
            })

            if (options.maximumAge !== undefined) {
              const reference =
                options.at === undefined
                  ? yield* Clock.currentTimeMillis
                  : DateTime.toEpochMillis(options.at)
              if (
                reference - DateTime.toEpochMillis(evidence.observedAt) >
                Duration.toMillis(options.maximumAge)
              ) {
                return yield* new Errors.StaleRate({
                  from: eur.code,
                  to: target.code,
                  observedAt: DateTime.formatIso(evidence.observedAt),
                  maximumAgeMillis: Duration.toMillis(options.maximumAge),
                })
              }
            }

            return evidence
          }),
      }
      return service
    }),
  )
