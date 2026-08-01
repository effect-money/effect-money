---
title: Choosing a value type
description: A practical guide to Money, MoneyFraction, Rational, Currency, and ExchangeRate.
---

# Choosing a value type

Use the narrowest type that tells the truth about the value you have.

| You have                               | Use                           | Why                                                    |
| -------------------------------------- | ----------------------------- | ------------------------------------------------------ |
| A settleable amount                    | `Money<C>`                    | It is an integer number of the currency's minor units. |
| An exact but possibly unsettled amount | `MoneyFraction<C>`            | It can represent a fraction of a minor unit.           |
| A dimensionless ratio                  | `Rational`                    | It has no currency and stays exact.                    |
| A monetary unit definition             | `Currency`                    | It validates subdivision and display rules.            |
| A directed conversion ratio            | `ExchangeRate<From, To>`      | Its direction and both currencies stay in the type.    |
| Timestamped FX evidence                | `ExchangeRateQuote<From, To>` | It adds source, kind, and observation time.            |

```mermaid
flowchart LR
  M["Money&lt;C&gt;<br/>integer minor units"] -->|percentage, division, or FX| F["MoneyFraction&lt;C&gt;<br/>exact rational minor units"]
  F -->|explicit rounding policy| S["Money&lt;C&gt;<br/>settled integer minor units"]
```

## Do not use Money too early

Ten cents multiplied by one third is exactly ten thirds of a cent. That is not
settleable money. Keep it as `MoneyFraction` until your business boundary names
a rounding policy.

## Do not use Rational for currency identity

A rational can describe a percentage or rate, but it says nothing about EUR or
USD. `MoneyFraction<C>` and `ExchangeRate<From, To>` add the monetary meaning.

## Do not use formatted text as data

Canonical strings are stable data. Locale output is for people. The library
does not parse locale-formatted input because separators and symbols are
ambiguous without a separate input policy.
