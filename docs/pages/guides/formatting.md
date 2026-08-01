---
title: Formatting
description: Choose canonical output for data and exact locale-aware output for people.
---

# Formatting

Use canonical output for files, logs that must be parsed, signatures, and test
snapshots.

```ts
Format.toMinorString(value)
Format.toMajorString(value)
Format.toParts(value)
```

These functions are exact and locale independent.

Use `Format.intl` only for display:

```ts
const displayed = Format.intl(value, "de-DE", {
  currencyDisplay: "code",
  currencySign: "accounting",
})
```

The full amount is never converted to `number`. The implementation asks
`Intl.NumberFormat` for locale grouping, separators, signs, and currency
placement, then inserts the exact bigint integer and fractional digits.

The supported options are intentionally small: `useGrouping`,
`currencyDisplay`, `currencySign`, and `signDisplay`. Unsupported or broken host
behavior returns `FormattingError`. Locale-aware parsing is not provided.
