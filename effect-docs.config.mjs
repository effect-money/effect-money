const model = (description) => ({ description, category: "Models and types" })
const constant = (description) => ({ description, category: "Constants" })
const constructor = (description) => ({ description, category: "Constructors and adapters" })
const guard = (description) => ({ description, category: "Guards and predicates" })
const operation = (description) => ({ description, category: "Operations" })
const accessor = (description) => ({ description, category: "Accessors and encoding" })
const schema = (description) => ({ description, category: "Schemas" })

/** @type {import('./tools/effect-docs/src/index.ts').EffectDocsConfig} */
export default {
  name: "effect-money",
  outputDirectory: "docs/pages/reference",
  manifestFile: "docs/public/effect-money-api.json",
  modules: [
    {
      id: "EffectMoney",
      title: "Root module",
      importPath: "effect-money",
      declarationFile: "dist/index.d.ts",
      outputFile: "root.md",
      description: "Convenient namespace exports and short type aliases for the complete library.",
      symbols: {
        Allocation: model("Namespace containing conservation-preserving allocation operations."),
        AnyCurrency: model(
          "Constraint type accepted by APIs that can work with any validated currency definition.",
        ),
        Currency: model(
          "Namespace containing currency constructors, accessors, equality, and schemas.",
        ),
        CurrencyRegistry: model("Namespace containing the immutable currency registry."),
        CurrencyValue: model("Short root-level alias for the generic Currency value type."),
        Errors: model("Namespace containing every public schema-backed tagged error."),
        ExchangeRate: model(
          "Namespace containing directed exchange rates, quotes, conversion, and schemas.",
        ),
        ExchangeRateQuote: model(
          "Root-level type for a directed rate together with observation time, source, and kind.",
        ),
        ExchangeRateValue: model("Short root-level alias for the generic ExchangeRate value type."),
        Format: model("Namespace containing exact canonical and locale-aware output."),
        FxRates: model(
          "Namespace containing the Effect FX quote service and deterministic test layers.",
        ),
        Money: model(
          "Namespace containing settleable integer-minor-unit money operations and schemas.",
        ),
        MoneyFraction: model(
          "Namespace containing exact rational monetary intermediates and settlement operations.",
        ),
        MoneyFractionValue: model(
          "Short root-level alias for the generic MoneyFraction value type.",
        ),
        MoneyValue: model("Short root-level alias for the generic Money value type."),
        Rational: model("Namespace containing the exact arbitrary-precision rational kernel."),
        RationalValue: model("Short root-level alias for the Rational value type."),
        Rounding: model(
          "Namespace containing explicit rounding modes and validated quantization policies.",
        ),
      },
    },
    {
      id: "Currency",
      title: "Currency",
      importPath: "effect-money/Currency",
      declarationFile: "dist/Currency.d.ts",
      outputFile: "currency.md",
      description:
        "Validated immutable definitions of a monetary unit and its smallest settleable quantum.",
      symbols: {
        AnyCurrency: model(
          "Constraint type for APIs that accept any Currency while preserving each value's literal definition.",
        ),
        Currency: model(
          "Immutable currency value. Its code, subdivision, display precision, and cash increment remain part of its type.",
        ),
        CurrencyDefinition: model(
          "Input fields used to define a currency. `minorPerMajor` and `cashIncrement` are counts of minor units.",
        ),
        CurrencyFromStruct: schema(
          "Schema that decodes the complete canonical currency struct into a validated Currency.",
        ),
        CurrencyStruct: model(
          "JSON-safe currency definition. Bigint fields are decimal strings, never JSON numbers.",
        ),
        Equivalence: constant(
          "Effect Equivalence instance using the full defining monetary fields.",
        ),
        FromDefinition: model(
          "Maps a literal CurrencyDefinition type to the corresponding invariant Currency type.",
        ),
        MAX_CURRENCY_CODE_LENGTH: constant(
          "Maximum accepted currency-code length: 32 ASCII characters.",
        ),
        MAX_DISPLAY_DIGITS: constant(
          "Maximum accepted exact decimal display precision: 100 digits.",
        ),
        TypeId: constant("Unique runtime symbol and type used to identify Currency values."),
        cashIncrement: accessor("Returns the optional cash-settlement increment in minor units."),
        code: accessor("Returns the literal currency code."),
        definitionSchema: schema(
          "Schema for the JSON-safe currency definition before it becomes a Currency value.",
        ),
        displayDigits: accessor("Returns the number of decimal digits used for exact display."),
        equals: operation("Tests equality using all defining monetary fields, not the code alone."),
        fingerprint: accessor(
          "Returns the canonical identity string used to detect conflicting definitions.",
        ),
        hash: operation("Computes an Effect-compatible hash from the full currency fingerprint."),
        isCurrency: guard(
          "Checks whether an unknown value carries the Currency runtime type identifier.",
        ),
        make: constructor(
          "Safely validates a currency definition and returns either the precise Currency or a structured definition error.",
        ),
        makeCustom: constructor("Readable alias of `make` for custom monetary units."),
        makeIso: constructor(
          "Validates an ISO-shaped three-uppercase-letter code and the full monetary definition. It does not claim the code exists in ISO 4217.",
        ),
        makeUnsafe: constructor(
          "Creates a Currency from a trusted static definition and throws when that source-code definition is invalid.",
        ),
        minorPerMajor: accessor("Returns the positive number of minor units in one major unit."),
        toStruct: accessor(
          "Encodes the complete currency definition as a deterministic JSON-safe struct.",
        ),
      },
    },
    {
      id: "CurrencyRegistry",
      title: "CurrencyRegistry",
      importPath: "effect-money/CurrencyRegistry",
      declarationFile: "dist/CurrencyRegistry.d.ts",
      outputFile: "currency-registry.md",
      description:
        "An immutable local mapping from currency codes to complete validated definitions.",
      symbols: {
        CurrencyRegistry: model(
          "Immutable registry whose type tracks the union of currency definitions it may return.",
        ),
        TypeId: constant(
          "Unique runtime symbol and type used to identify CurrencyRegistry values.",
        ),
        add: operation(
          "Returns a registry containing one more currency. An equivalent duplicate is idempotent; a conflicting definition fails.",
        ),
        empty: constant("The immutable empty registry. Its currency type is `never`."),
        get: accessor(
          "Looks up a code and returns `Some(currency)` or `None` when the code is absent.",
        ),
        has: guard("Reports whether the registry contains a currency code."),
        isCurrencyRegistry: guard(
          "Checks whether an unknown value carries the registry runtime type identifier.",
        ),
        make: constructor(
          "Builds an immutable registry from currency definitions and rejects conflicting definitions with the same code.",
        ),
        merge: operation(
          "Combines two registries without mutation and fails on a definition conflict.",
        ),
        remove: operation(
          "Returns a new registry without the named code. The original registry is unchanged.",
        ),
        values: accessor("Returns the registry's currency definitions in stable insertion order."),
      },
    },
    {
      id: "Rational",
      title: "Rational",
      importPath: "effect-money/Rational",
      declarationFile: "dist/Rational.d.ts",
      outputFile: "rational.md",
      description:
        "Canonical arbitrary-precision rational arithmetic used by percentages, division, rounding, and FX.",
      symbols: {
        DEFAULT_MAX_INTEGER_DIGITS: constant(
          "Default untrusted integer-string limit: 1,024 digits before BigInt construction.",
        ),
        DecodeLimits: model("Optional input-size limit used by rational string decoders."),
        Equivalence: constant("Effect Equivalence instance for normalized rational equality."),
        Order: constant("Effect total Order instance for Rational values."),
        Rational: model(
          "Normalized rational value with a positive denominator and coprime bigint numerator and denominator. The same export name also provides the identity Schema.",
        ),
        RationalFromDecimalString: schema(
          "Default schema that decodes the strict canonical decimal-string grammar into an exact Rational.",
        ),
        RationalFromDecimalStringWith: schema(
          "Builds the decimal-string schema with a caller-selected maximum digit count.",
        ),
        RationalFromStruct: schema(
          "Default schema for the canonical numerator and denominator string struct.",
        ),
        RationalFromStructWith: schema(
          "Builds the canonical struct schema with a caller-selected maximum digit count.",
        ),
        RationalStruct: model(
          "JSON-safe exact rational encoding with decimal-string numerator and denominator.",
        ),
        TypeId: constant("Unique runtime symbol and type used to identify Rational values."),
        abs: operation("Returns the non-negative magnitude of a Rational."),
        add: operation("Adds two rationals exactly. Supports direct and data-last calls."),
        ceiling: operation("Returns the least integer greater than or equal to the Rational."),
        compare: operation(
          "Totally compares two rationals without floating point. Supports direct and data-last calls.",
        ),
        divide: operation(
          "Divides exactly and returns DivisionByZero when the divisor is zero. Supports direct and data-last calls.",
        ),
        equals: operation("Tests exact normalized equality. Supports direct and data-last calls."),
        floor: operation("Returns the greatest integer less than or equal to the Rational."),
        fromBigInt: constructor("Creates an integer Rational with denominator one."),
        fromDecimalString: constructor(
          "Parses the strict decimal grammar exactly and applies an early input-size limit.",
        ),
        fromSafeInteger: constructor(
          "Creates a Rational from a JavaScript number only after proving it is a safe integer.",
        ),
        isInteger: guard("Reports whether the normalized denominator is one."),
        isRational: guard(
          "Checks whether an unknown value carries the Rational runtime type identifier.",
        ),
        isZero: guard("Reports whether the numerator is zero."),
        make: constructor(
          "Safely normalizes a bigint numerator and denominator and rejects denominator zero.",
        ),
        makeUnsafe: constructor(
          "Normalizes trusted bigint inputs and throws only when the denominator is zero.",
        ),
        multiply: operation(
          "Multiplies two rationals exactly. Supports direct and data-last calls.",
        ),
        negate: operation("Returns the additive inverse."),
        one: constant("Canonical Rational value `1/1`."),
        reciprocal: operation(
          "Swaps numerator and denominator and returns DivisionByZero for zero.",
        ),
        sign: accessor("Returns `-1`, `0`, or `1` according to the Rational's sign."),
        subtract: operation(
          "Subtracts two rationals exactly. Supports direct and data-last calls.",
        ),
        toBigIntExact: accessor(
          "Returns `Some(bigint)` only when the Rational is an integer; otherwise returns `None`.",
        ),
        toDecimalStringExact: accessor(
          "Returns the exact finite base-10 expansion when it exists; recurring decimals return `None`.",
        ),
        toStruct: accessor("Encodes the normalized numerator and denominator as decimal strings."),
        truncate: operation("Removes the fractional part toward zero."),
        zero: constant("Canonical Rational value `0/1`."),
      },
    },
    {
      id: "Money",
      title: "Money",
      importPath: "effect-money/Money",
      declarationFile: "dist/Money.d.ts",
      outputFile: "money.md",
      description:
        "Discrete settleable money represented as an exact bigint count of a validated currency's minor units.",
      symbols: {
        DecodeOptions: model(
          "Optional maximum digit count applied before monetary string decoders construct a BigInt.",
        ),
        Money: model(
          "Immutable currency-indexed money value. The same export name also provides the fixed-currency identity Schema.",
        ),
        MoneyFromDynamicStruct: schema(
          "Builds a schema that resolves the encoded currency code through an explicit immutable registry.",
        ),
        MoneyFromMajorString: schema(
          "Builds a fixed-currency schema that decodes an exact major-unit decimal string with no rounding.",
        ),
        MoneyFromStruct: schema(
          "Builds the canonical fixed-currency struct schema and rejects a mismatched encoded code.",
        ),
        MoneyStruct: model(
          "Canonical JSON-safe encoding: currency code plus a decimal string containing minor units.",
        ),
        Order: constant(
          "Builds an Effect total Order for money of one precise currency definition.",
        ),
        TypeId: constant("Unique runtime symbol and type used to identify Money values."),
        abs: operation("Returns the non-negative monetary magnitude in the same currency."),
        add: operation(
          "Adds money of the same precise currency. Invariant generics prevent currency-union widening.",
        ),
        addAny: operation(
          "Runtime-checked addition for dynamically typed Money values. It compares complete currency definitions.",
        ),
        allocate: operation(
          "Allocates the amount by non-negative bigint weights while conserving every minor unit.",
        ),
        compare: operation("Compares two amounts of the same precise currency."),
        compareAny: operation("Runtime-checked comparison for dynamically typed Money values."),
        currency: accessor("Returns the precise Currency carried by the Money value."),
        divide: operation(
          "Divides by an exact Rational and returns a MoneyFraction, or DivisionByZero.",
        ),
        equals: operation(
          "Tests amount equality for two Money values of the same precise currency.",
        ),
        fromDynamicStruct: constructor(
          "Directly decodes a canonical dynamic struct through a registry and preserves structured failures before Schema wrapping.",
        ),
        fromMajorString: constructor(
          "Parses exact major units and fails when the value is not a whole number of minor units. It never rounds.",
        ),
        fromMinorString: constructor(
          "Parses a strict signed integer string as minor units with an early digit limit.",
        ),
        fromMinorUnits: constructor("Creates Money from an exact bigint count of minor units."),
        isMoney: guard(
          "Checks whether an unknown value carries the Money runtime type identifier.",
        ),
        isNegative: guard("Reports whether the minor-unit amount is below zero."),
        isPositive: guard("Reports whether the minor-unit amount is above zero."),
        isZero: guard("Reports whether the minor-unit amount is zero."),
        make: constructor(
          "Creates Money from a validated Currency and an exact bigint minor-unit count.",
        ),
        max: operation("Returns the greater of two same-currency Money values."),
        min: operation("Returns the lesser of two same-currency Money values."),
        minorUnits: accessor("Returns the exact bigint minor-unit count."),
        multiply: operation(
          "Multiplies Money by an exact Rational and returns MoneyFraction because the result may not be settleable.",
        ),
        negate: operation("Returns the additive inverse in the same currency."),
        ratio: operation(
          "Returns the exact dimensionless ratio of two same-currency amounts, or DivisionByZero.",
        ),
        subtract: operation("Subtracts money of the same precise currency."),
        subtractAny: operation("Runtime-checked subtraction for dynamically typed Money values."),
        sum: operation(
          "Sums any iterable using an explicit currency as the monetary identity, so an empty input is well typed.",
        ),
        sumNonEmpty: operation(
          "Sums a non-empty same-currency collection and infers the currency from its first value.",
        ),
        toMajorString: accessor(
          "Formats exact canonical major units using the currency's display digits and no locale rules.",
        ),
        toMinorString: accessor(
          "Formats the bigint minor-unit amount as a canonical signed integer string.",
        ),
        toStruct: accessor("Encodes Money as the canonical currency-and-minor-unit-string struct."),
        zero: constructor("Creates zero Money in an explicit currency."),
      },
    },
    {
      id: "MoneyFraction",
      title: "MoneyFraction",
      importPath: "effect-money/MoneyFraction",
      declarationFile: "dist/MoneyFraction.d.ts",
      outputFile: "money-fraction.md",
      description:
        "Exact rational minor units used for percentages, proration, division, and pre-settlement FX results.",
      symbols: {
        DecodeOptions: model(
          "Optional maximum digit count applied before fractional monetary string decoding.",
        ),
        MoneyFraction: model(
          "Immutable currency-indexed rational minor-unit amount. The same export name also provides the fixed-currency identity Schema.",
        ),
        MoneyFractionFromDynamicStruct: schema(
          "Builds a schema that resolves the encoded currency through an immutable registry before decoding the fraction.",
        ),
        MoneyFractionFromStruct: schema(
          "Builds the canonical fixed-currency fraction schema and rejects a mismatched code.",
        ),
        MoneyFractionStruct: model(
          "Canonical JSON-safe encoding with currency code and rational minor-unit numerator and denominator strings.",
        ),
        TypeId: constant("Unique runtime symbol and type used to identify MoneyFraction values."),
        abs: operation("Returns the non-negative exact magnitude in the same currency."),
        add: operation("Adds two exact fractions of the same precise currency."),
        compare: operation("Compares two exact fractions of the same precise currency."),
        compareAny: operation("Runtime-checked comparison for dynamically typed fractions."),
        currency: accessor("Returns the precise Currency carried by the fraction."),
        divide: operation("Divides by an exact Rational and returns DivisionByZero for zero."),
        fromDynamicStruct: constructor(
          "Directly decodes a canonical fraction struct through an immutable currency registry.",
        ),
        fromMajorString: constructor(
          "Parses a strict exact major-unit decimal into rational minor units without requiring immediate settlement.",
        ),
        fromMoney: constructor(
          "Lifts discrete Money to a MoneyFraction with an integer rational value.",
        ),
        isMoneyFraction: guard(
          "Checks whether an unknown value carries the MoneyFraction runtime type identifier.",
        ),
        isSettleable: guard("Reports whether the rational minor-unit value is already an integer."),
        make: constructor(
          "Creates a MoneyFraction from a validated Currency and exact Rational minor-unit value.",
        ),
        multiply: operation("Multiplies the exact fractional amount by a Rational."),
        negate: operation("Returns the additive inverse in the same currency."),
        quantize: operation(
          "Settles the exact fraction using the supplied validated rounding policy. There is no default policy.",
        ),
        subtract: operation("Subtracts two exact fractions of the same precise currency."),
        toMoneyExact: operation(
          "Returns Money only when the fraction is an integer number of minor units; otherwise returns InexactMoneyFraction.",
        ),
        toStruct: accessor(
          "Encodes the currency and normalized rational minor-unit value as decimal strings.",
        ),
        value: accessor("Returns the exact Rational count of minor units."),
      },
    },
    {
      id: "Rounding",
      title: "Rounding",
      importPath: "effect-money/Rounding",
      declarationFile: "dist/Rounding.d.ts",
      outputFile: "rounding.md",
      description:
        "Explicit, sign-correct rational rounding and quantization to a positive minor-unit increment.",
      symbols: {
        Policy: model(
          "Validated immutable pairing of a rounding mode and positive minor-unit increment.",
        ),
        PolicyInput: model(
          "Input fields accepted by the safe and trusted rounding-policy constructors.",
        ),
        RoundingMode: model("Union of the eight mathematically named rounding modes."),
        TypeId: constant("Unique runtime symbol and type used to identify rounding policies."),
        awayFromZero: constant("Rounds every non-integer away from zero."),
        cash: constructor(
          "Builds a policy from a currency's declared cash increment and fails when none is defined.",
        ),
        ceiling: constant("Rounds to the least integer not below the exact value."),
        currencyMinorUnit: constructor(
          "Builds a policy with increment one for ordinary minor-unit settlement.",
        ),
        floor: constant("Rounds to the greatest integer not above the exact value."),
        halfAwayFromZero: constant(
          "Rounds to the nearest integer; exact halves go away from zero.",
        ),
        halfEven: constant("Rounds to the nearest integer; exact halves choose an even quotient."),
        halfOdd: constant("Rounds to the nearest integer; exact halves choose an odd quotient."),
        halfTowardZero: constant("Rounds to the nearest integer; exact halves go toward zero."),
        isPolicy: guard(
          "Checks whether an unknown value carries the rounding-policy runtime type identifier.",
        ),
        policy: constructor(
          "Safely validates that an increment is positive and returns a rounding policy or InvalidRoundingIncrement.",
        ),
        policyUnsafe: constructor(
          "Builds a policy from trusted static input and throws when the increment is not positive.",
        ),
        round: operation(
          "Quantizes exact rational minor units to an integer multiple of the policy increment without using number.",
        ),
        toIncrement: constructor(
          "Alias of the safe `policy` constructor, emphasizing increment quantization.",
        ),
        towardZero: constant("Drops fractional magnitude toward zero."),
      },
    },
    {
      id: "Allocation",
      title: "Allocation",
      importPath: "effect-money/Allocation",
      declarationFile: "dist/Allocation.d.ts",
      outputFile: "allocation.md",
      description:
        "Deterministic largest-remainder allocation that exactly conserves a discrete amount.",
      symbols: {
        AllocationError: model(
          "Failure union for empty weights, negative weights, and an all-zero weight total.",
        ),
        allocate: operation(
          "Allocates by non-negative bigint weights, gives largest remainders first, breaks ties by input order, and preserves sign symmetry.",
        ),
        allocateStable: operation(
          "Alias of `allocate` that highlights the stable input-order tie rule.",
        ),
      },
    },
    {
      id: "ExchangeRate",
      title: "ExchangeRate",
      importPath: "effect-money/ExchangeRate",
      declarationFile: "dist/ExchangeRate.d.ts",
      outputFile: "exchange-rate.md",
      description:
        "Positive exact directed rates, subdivision-aware conversion, and timestamped quote evidence.",
      symbols: {
        ExchangeRate: model(
          "Immutable directed rate from one precise Currency to another. The same export name also builds the fixed-pair identity Schema.",
        ),
        ExchangeRateFromStruct: schema(
          "Builds the canonical fixed-pair rate schema with exact numerator and denominator strings.",
        ),
        ExchangeRateInput: model("Input fields for constructing a positive directed exact rate."),
        ExchangeRateQuote: model(
          "A directed rate plus UTC observation time, provenance source, and quote kind. The same export name builds its fixed-pair Schema.",
        ),
        ExchangeRateQuoteFromStruct: schema(
          "Alias of the canonical fixed-pair quote schema factory.",
        ),
        ExchangeRateQuoteStruct: model(
          "JSON-safe quote encoding containing the exact rate struct, UTC string, source, and kind.",
        ),
        ExchangeRateStruct: model(
          "JSON-safe directed rate encoding with currency codes and rational string fields.",
        ),
        QuoteInput: model("Input fields required to attach evidence to a validated ExchangeRate."),
        QuoteTypeId: constant(
          "Unique runtime symbol and type used to identify ExchangeRateQuote values.",
        ),
        RateKind: model("Supported evidence labels: mid, bid, ask, or settlement."),
        TypeId: constant("Unique runtime symbol and type used to identify ExchangeRate values."),
        compose: operation(
          "Composes A-to-B with B-to-C into A-to-C. The middle currency must match at compile time.",
        ),
        composeAny: operation("Runtime-checked composition for dynamically typed rates."),
        convert: operation(
          "Converts and settles Money using an explicit rounding policy, returning target-currency Money.",
        ),
        convertExact: operation(
          "Converts Money with the directed rate and both subdivisions, returning an exact target-currency MoneyFraction without rounding.",
        ),
        identity: constructor("Creates the same-currency rate one."),
        invert: operation("Returns the reciprocal rate and swaps its type direction."),
        isExchangeRate: guard(
          "Checks whether an unknown value carries the ExchangeRate runtime type identifier.",
        ),
        isExchangeRateQuote: guard(
          "Checks whether an unknown value carries the quote runtime type identifier.",
        ),
        make: constructor("Safely creates a rate and rejects zero or negative rational values."),
        makeUnsafe: constructor(
          "Creates a rate from trusted static input and throws when the rate is not positive.",
        ),
        quote: constructor(
          "Attaches observation time, source, and kind to a validated directed rate.",
        ),
        toStruct: accessor(
          "Encodes a directed rate as currency codes and normalized rational strings.",
        ),
      },
    },
    {
      id: "FxRates",
      title: "FxRates",
      importPath: "effect-money/FxRates",
      declarationFile: "dist/FxRates.d.ts",
      outputFile: "fx-rates.md",
      description:
        "An Effect capability for obtaining explicit, timestamped, provenance-carrying rate evidence.",
      symbols: {
        FxRateError: model(
          "Typed service failure union covering missing, unsupported, stale, failed, and invalid provider rates.",
        ),
        FxRates: model(
          "Effect Context service whose `quote` operation obtains a directed ExchangeRateQuote. The core package supplies no network provider.",
        ),
        FxRatesShape: model("Service interface implemented by FX providers."),
        QuoteOptions: model(
          "Optional requested observation cutoff, quote kind, and maximum allowed age.",
        ),
        TableOptions: model(
          "Options for deterministic in-memory layers. Automatic inversion is disabled unless explicitly enabled.",
        ),
        layerConstant: constructor(
          "Provides FxRates from one fixed quote, with the same optional explicit inversion behavior as the table layer.",
        ),
        layerFromTable: constructor(
          "Provides a deterministic table-backed FxRates service using the Effect clock, exact pair lookup, newest eligible evidence, and no triangulation.",
        ),
      },
    },
    {
      id: "Format",
      title: "Format",
      importPath: "effect-money/Format",
      declarationFile: "dist/Format.d.ts",
      outputFile: "format.md",
      description:
        "Exact canonical strings and carefully bounded locale-aware display without full-amount number conversion.",
      symbols: {
        IntlOptions: model(
          "Supported locale output options: grouping, currency display, currency sign, and sign display.",
        ),
        Parts: model(
          "Exact canonical pieces: currency code, sign, integer digits, and fractional digits.",
        ),
        intl: operation(
          "Uses host Intl for locale affixes and grouping while preserving the complete bigint amount and exact fractional digits.",
        ),
        toMajorString: accessor(
          "Returns the exact canonical major-unit string. This is an alias of Money.toMajorString.",
        ),
        toMinorString: accessor(
          "Returns the exact canonical minor-unit integer string. This is an alias of Money.toMinorString.",
        ),
        toParts: accessor(
          "Splits exact canonical output into stable sign, integer, and fraction fields.",
        ),
      },
    },
    {
      id: "Errors",
      title: "Errors",
      importPath: "effect-money/Errors",
      declarationFile: "dist/Errors.d.ts",
      outputFile: "errors.md",
      description:
        "Schema-backed tagged errors for every expected construction, arithmetic, allocation, FX, and formatting failure.",
      symbols: {
        CurrencyDefinitionConflict: model(
          "A registry already holds the code with different defining fields. Fields: code, existingFingerprint, incomingFingerprint.",
        ),
        CurrencyMismatch: model(
          "A dynamic operation received different currency definitions. Fields: operation, left, right.",
        ),
        DivisionByZero: model(
          "An exact division or reciprocal used zero as the divisor. Field: operation.",
        ),
        EmptyAllocation: model("Allocation received no recipients."),
        ExchangeRateCurrencyMismatch: model(
          "Dynamic rate composition has incompatible middle currencies. Fields: leftTo, rightFrom.",
        ),
        FormattingError: model(
          "The host Intl implementation could not produce the requested exact display. Fields: locale, reason.",
        ),
        InexactMinorUnit: model(
          "A major-unit input cannot be represented as an integer number of this currency's minor units. Fields: currency, input, numerator, denominator.",
        ),
        InexactMoneyFraction: model(
          "Exact settlement was requested for a non-integer minor-unit fraction. Fields: currency, numerator, denominator.",
        ),
        InputTooLarge: model(
          "An untrusted numeric component exceeded its configured pre-BigInt limit. Fields: component, limit, actual.",
        ),
        InvalidCurrencyCode: model(
          "A code failed the deterministic ASCII grammar or ISO-shaped helper rule. Fields: code, reason.",
        ),
        InvalidCurrencyDefinition: model(
          "A subdivision, precision, or cash increment violated a currency invariant. Fields: field, value, reason.",
        ),
        InvalidDecimalString: model(
          "An input failed the strict canonical decimal grammar. Fields: input, reason.",
        ),
        InvalidExchangeRate: model(
          "A directed rate was not strictly positive. Fields: from, to, numerator, denominator, reason.",
        ),
        InvalidIntegerString: model(
          "An input failed the strict signed integer grammar. Fields: input, reason.",
        ),
        InvalidProviderRate: model(
          "An FX provider returned evidence that could not become a valid exact rate. Fields: provider, from, to, reason.",
        ),
        InvalidRational: model(
          "A rational could not be constructed, normally because its denominator was zero. Fields: numerator, denominator, reason.",
        ),
        InvalidRoundingIncrement: model(
          "A rounding policy used a non-positive increment. Field: increment.",
        ),
        MoneyError: model("Union of every public typed error in the package."),
        NegativeAllocationWeight: model(
          "An allocation weight was negative. Fields: index, weight.",
        ),
        ProviderFailure: model(
          "An FX provider failed outside the exact monetary kernel. Fields: provider, reason.",
        ),
        QuantizationRequired: model(
          "Structured signal that an exact fraction requires settlement. Fields: currency, numerator, denominator.",
        ),
        RateNotFound: model(
          "No eligible quote matched the requested directed pair and kind. Fields: from, to, kind.",
        ),
        StaleRate: model(
          "The selected evidence was older than the requested maximum age. Fields: from, to, observedAt, maximumAgeMillis.",
        ),
        UnknownCurrency: model(
          "A dynamic decoder could not resolve the encoded code in its supplied registry. Field: code.",
        ),
        UnsupportedCurrencyPair: model(
          "A provider does not support the requested directed pair. Fields: from, to.",
        ),
        ZeroAllocationWeightTotal: model(
          "Every allocation weight was zero, so no share can be defined.",
        ),
        formatError: accessor(
          "Turns any MoneyError into a short human-readable diagnostic while keeping structured fields authoritative.",
        ),
      },
    },
    {
      id: "Testing",
      title: "Testing",
      importPath: "effect-money/testing",
      declarationFile: "dist/testing/index.d.ts",
      outputFile: "testing.md",
      description:
        "Reusable Effect FastCheck arbitraries and replayable monetary law suites for downstream libraries.",
      expandNamespaces: true,
      symbols: {
        Arbitraries: model(
          "Namespace containing generators for exact rationals, money, and valid allocation weights.",
        ),
        "Arbitraries.RationalConstraints": model(
          "Bounds for generated rational numerators and positive denominators.",
        ),
        "Arbitraries.allocationWeights": constructor(
          "Generates non-empty bigint weight lists with at least one positive weight.",
        ),
        "Arbitraries.money": constructor(
          "Generates Money in one supplied precise currency within optional bigint bounds.",
        ),
        "Arbitraries.nonZeroRational": constructor(
          "Generates normalized Rational values excluding zero.",
        ),
        "Arbitraries.rational": constructor(
          "Generates normalized exact Rational values within optional bounds.",
        ),
        Laws: model("Namespace containing deterministic, replayable property-law suites."),
        "Laws.LawOptions": model(
          "Optional FastCheck run count and deterministic seed shared by every law suite.",
        ),
        "Laws.checkAllocationLaws": operation(
          "Checks conservation, length, zero weights, determinism, sign symmetry, and share error bounds.",
        ),
        "Laws.checkExchangeRateLaws": operation(
          "Checks identity, inversion, composition, direction, and exact conversion meaning.",
        ),
        "Laws.checkMoneyFractionLaws": operation(
          "Checks lifting, exact settlement, quantization idempotence, and currency preservation.",
        ),
        "Laws.checkMoneyLaws": operation(
          "Checks the additive group, comparison consistency, currency preservation, and schema round trips.",
        ),
        "Laws.checkRationalLaws": operation(
          "Checks field laws, normalization, distributivity, inverses, and total comparison.",
        ),
        "Laws.checkRoundingLaws": operation(
          "Checks increment multiples, idempotence, bounds, directions, and half-even ties.",
        ),
        "Laws.checkSchemaLaws": operation(
          "Checks generic encode/decode round trips and deterministic canonical encoding.",
        ),
      },
    },
  ],
}
