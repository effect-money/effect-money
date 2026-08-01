# Examples

- `basic.ts` shows exact construction, percentage calculation, allocation,
  conversion, rounding, and formatting.
- `schema.ts` shows fixed and registry-backed persistence schemas.
- `fx-service.ts` shows an in-memory `FxRates` testing layer.
- `ecb-fx-rates.ts` is a runnable network adapter for the official European
  Central Bank Data Portal.

Run the ECB example with:

```sh
bun examples/ecb-fx-rates.ts
```

The [ECB Data Portal API](https://data.ecb.europa.eu/help/api/data-examples)
needs no API key. Its [reference-rate
methodology](https://data.ecb.europa.eu/methodology/exchange-rates) says the
rates are published for information, normally once per working day, and are not
promised transaction prices. The example supports one explicit EUR-to-target
pair. It parses the published decimal exactly, records the EXR series as its
source, uses the observation day as conservative freshness evidence, and maps
HTTP or data errors into the `FxRates` typed error channel. The ECB reference
average is exposed as `kind: "mid"`, the closest available core quote kind; its
source field continues to identify it as an ECB reference rate.

The adapter is intentionally not part of `src`. Network transport, provider
coverage, retry rules, caching, and interpretation of daily observations are
provider policy. If maintained as production functionality, it should move to a
separate companion package such as `@effect-money/fx-ecb` with its own release
and integration-test schedule.
