/** @type {import('@tomehq/core').TomeConfig} */
export default {
  name: "effect-money",
  theme: {
    preset: "editorial",
    mode: "auto",
    accent: "#16a34a",
    fonts: {
      heading: "ui-serif, Georgia, serif",
      body: "ui-sans-serif, system-ui, sans-serif",
      code: "ui-monospace, SFMono-Regular, Menlo, monospace",
    },
  },
  search: {
    provider: "local",
  },
  mcp: {
    enabled: true,
    server: false,
    includeContent: true,
  },
  navigation: [
    {
      group: "Start here",
      pages: ["index", "getting-started", "choosing-a-type"],
    },
    {
      group: "How-to guides",
      pages: [
        "guides/results-and-errors",
        "guides/schemas",
        "guides/rounding-and-allocation",
        "guides/exchange-rates",
        "guides/formatting",
      ],
    },
    {
      group: "API reference",
      pages: [
        "reference",
        "reference/root",
        "reference/currency",
        "reference/currency-registry",
        "reference/rational",
        "reference/money",
        "reference/money-fraction",
        "reference/rounding",
        "reference/allocation",
        "reference/exchange-rate",
        "reference/fx-rates",
        "reference/format",
        "reference/errors",
        "reference/testing",
      ],
    },
    {
      group: "Project",
      pages: ["project/design", "project/security", "project/contributing", "project/self-hosting"],
    },
  ],
}
