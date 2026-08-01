/**
 * Effect-aware documentation generation for TypeScript declaration files.
 *
 * TypeScript 7 is the repository compiler. It intentionally has no compatible
 * JavaScript compiler API yet, so this tool reads declarations with the pinned
 * `typescript-classic` 6.0.3 API. The declarations themselves are emitted and
 * checked by TypeScript 7 before this generator runs.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, resolve } from "node:path"

import * as Effect from "effect/Effect"
import * as Schema from "effect/Schema"
import * as ts from "typescript-classic"

export interface SymbolDocumentation {
  readonly description: string
  readonly category?: string
  readonly notes?: ReadonlyArray<string>
}

export interface ModuleDocumentation {
  readonly id: string
  readonly title: string
  readonly importPath: string
  readonly declarationFile: string
  readonly outputFile: string
  readonly description: string
  readonly expandNamespaces?: boolean
  readonly symbols: Readonly<Record<string, string | SymbolDocumentation>>
}

export interface EffectDocsConfig {
  readonly name: string
  readonly outputDirectory: string
  readonly manifestFile: string
  readonly modules: ReadonlyArray<ModuleDocumentation>
}

export interface GenerationSummary {
  readonly modules: number
  readonly symbols: number
  readonly files: ReadonlyArray<string>
}

export type GenerationMode = "generate" | "check"

export class EffectDocsError extends Schema.TaggedErrorClass<EffectDocsError>()("EffectDocsError", {
  operation: Schema.String,
  path: Schema.String,
  reason: Schema.String,
}) {}

interface ApiSymbol {
  readonly name: string
  readonly category: string
  readonly description: string
  readonly notes: ReadonlyArray<string>
  readonly signature: string
  readonly effectShapes: ReadonlyArray<EffectShape>
}

interface ApiModule {
  readonly id: string
  readonly title: string
  readonly importPath: string
  readonly description: string
  readonly outputFile: string
  readonly symbols: ReadonlyArray<ApiSymbol>
}

interface EffectShape {
  readonly label: string
  readonly lines: ReadonlyArray<string>
}

const formatFlags =
  ts.TypeFormatFlags.NoTruncation |
  ts.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope |
  ts.TypeFormatFlags.WriteArrowStyleSignature

const normalizeSpace = (value: string): string => value.replace(/\s+/g, " ").trim()

const escapeInline = (value: string): string => value.replaceAll("`", "\\`")

const asDocumentation = (value: string | SymbolDocumentation): SymbolDocumentation =>
  typeof value === "string" ? { description: value } : value

const documentationText = (checker: ts.TypeChecker, symbol: ts.Symbol): string =>
  ts.displayPartsToString(symbol.getDocumentationComment(checker)).trim()

const declarationSignature = (checker: ts.TypeChecker, symbol: ts.Symbol): string => {
  const lines: Array<string> = []

  for (const declaration of symbol.declarations ?? []) {
    if (ts.isTypeAliasDeclaration(declaration) || ts.isInterfaceDeclaration(declaration)) {
      lines.push(declaration.getText(declaration.getSourceFile()).trim())
      continue
    }
    if (ts.isClassDeclaration(declaration)) {
      const heritage = declaration.heritageClauses
        ?.map((clause) => clause.getText(declaration.getSourceFile()))
        .join(" ")
      lines.push(`export declare class ${symbol.name}${heritage ? ` ${heritage}` : ""} {}`)
      continue
    }
    if (ts.isVariableDeclaration(declaration)) {
      const type = checker.typeToString(
        checker.getTypeOfSymbolAtLocation(symbol, declaration),
        declaration,
        formatFlags,
      )
      lines.push(`export declare const ${symbol.name}: ${type}`)
      continue
    }
    if (ts.isExportSpecifier(declaration)) {
      const type = checker.typeToString(
        checker.getTypeOfSymbolAtLocation(symbol, declaration),
        declaration,
        formatFlags,
      )
      lines.push(`export declare const ${symbol.name}: ${type}`)
    }
  }

  if (lines.length === 0) {
    const declaration = symbol.valueDeclaration ?? symbol.declarations?.[0]
    const type = declaration
      ? checker.typeToString(
          checker.getTypeOfSymbolAtLocation(symbol, declaration),
          declaration,
          formatFlags,
        )
      : "unknown"
    lines.push(`export declare const ${symbol.name}: ${type}`)
  }

  return [...new Set(lines)].join("\n")
}

const splitTypeArguments = (input: string): ReadonlyArray<string> => {
  const output: Array<string> = []
  let start = 0
  let angle = 0
  let round = 0
  let square = 0
  let curly = 0

  for (let index = 0; index < input.length; index++) {
    switch (input[index]) {
      case "<":
        angle++
        break
      case ">":
        angle--
        break
      case "(":
        round++
        break
      case ")":
        round--
        break
      case "[":
        square++
        break
      case "]":
        square--
        break
      case "{":
        curly++
        break
      case "}":
        curly--
        break
      case ",":
        if (angle === 0 && round === 0 && square === 0 && curly === 0) {
          output.push(input.slice(start, index).trim())
          start = index + 1
        }
        break
    }
  }
  output.push(input.slice(start).trim())
  return output
}

const findTypeApplication = (
  signature: string,
  name: string,
): ReadonlyArray<string> | undefined => {
  const start = signature.indexOf(`${name}<`)
  if (start < 0) return undefined
  const argumentsStart = start + name.length + 1
  let depth = 1
  for (let index = argumentsStart; index < signature.length; index++) {
    if (signature[index] === "<") depth++
    if (signature[index] === ">") depth--
    if (depth === 0) return splitTypeArguments(signature.slice(argumentsStart, index))
  }
  return undefined
}

const compactType = (value: string | undefined): string => {
  if (value === undefined) return "not exposed"
  const normalized = normalizeSpace(value)
  return normalized.length <= 180 ? normalized : `${normalized.slice(0, 177)}…`
}

export const detectEffectShapes = (signature: string): ReadonlyArray<EffectShape> => {
  const shapes: Array<EffectShape> = []
  const result = findTypeApplication(signature, "Result.Result")
  if (result) {
    shapes.push({
      label: "Result",
      lines: [
        `Success: \`${escapeInline(compactType(result[0]))}\``,
        `Expected failure: \`${escapeInline(compactType(result[1]))}\``,
        "This operation is synchronous. Expected failures are values, not thrown errors.",
      ],
    })
  }

  const option = findTypeApplication(signature, "Option.Option")
  if (option) {
    shapes.push({
      label: "Option",
      lines: [
        `Present value: \`${escapeInline(compactType(option[0]))}\``,
        "`None` is normal absence, not a failure.",
      ],
    })
  }

  const effect = findTypeApplication(signature, "Effect.Effect")
  if (effect) {
    shapes.push({
      label: "Effect",
      lines: [
        `Success: \`${escapeInline(compactType(effect[0]))}\``,
        `Expected error: \`${escapeInline(compactType(effect[1]))}\``,
        `Requirements: \`${escapeInline(compactType(effect[2] ?? "never"))}\``,
        "The effect is lazy. The library does not run it for you.",
      ],
    })
  }

  const layer = findTypeApplication(signature, "Layer.Layer")
  if (layer) {
    shapes.push({
      label: "Layer",
      lines: [
        `Provides: \`${escapeInline(compactType(layer[0]))}\``,
        `Expected error: \`${escapeInline(compactType(layer[1] ?? "never"))}\``,
        `Requirements: \`${escapeInline(compactType(layer[2] ?? "never"))}\``,
      ],
    })
  }

  if (signature.includes("Schema.") || signature.includes("Schema<")) {
    shapes.push({
      label: "Schema",
      lines: [
        "This value participates in Effect Schema decoding and encoding.",
        "Decode unknown boundary data before it enters the monetary kernel.",
      ],
    })
  }

  if (signature.includes("NoInfer<")) {
    shapes.push({
      label: "Type safety",
      lines: [
        "`NoInfer` stops TypeScript from widening currencies to a union to bypass compatibility checks.",
      ],
    })
  }

  return shapes
}

const inferCategory = (name: string, signature: string): string => {
  if (/^export (interface|type|declare class)/m.test(signature)) return "Models and types"
  if (signature.includes("Schema.")) return "Schemas"
  if (/^(is|has)[A-Z]/.test(name)) return "Guards and predicates"
  if (/^(make|from|zero$|one$|empty$|identity$|quote$|policy|cash$|layer)/.test(name)) {
    return "Constructors and adapters"
  }
  if (
    /^(to|code$|currency$|minorUnits$|minorPerMajor$|displayDigits$|cashIncrement$|value$|values$|fingerprint$)/.test(
      name,
    )
  ) {
    return "Accessors and encoding"
  }
  if (
    /^[A-Z_]+$/.test(name) ||
    (/^[a-z]+(?:[A-Z][a-z]+)*$/.test(name) && signature.includes('"'))
  ) {
    return "Constants"
  }
  return "Operations"
}

const loadModule = (
  checker: ts.TypeChecker,
  program: ts.Program,
  config: ModuleDocumentation,
): ApiModule => {
  const file = resolve(config.declarationFile)
  const sourceFile = program.getSourceFile(file)
  if (!sourceFile) throw new Error(`Declaration file was not loaded: ${file}`)
  const moduleSymbol = checker.getSymbolAtLocation(sourceFile)
  if (!moduleSymbol) throw new Error(`Declaration file has no module symbol: ${file}`)

  const exports = checker
    .getExportsOfModule(moduleSymbol)
    .sort((left, right) => left.name.localeCompare(right.name))
  const configured = new Set(Object.keys(config.symbols))
  const symbols: Array<ApiSymbol> = []

  const addSymbol = (symbol: ts.Symbol, publicName: string): void => {
    const configuredDoc = config.symbols[publicName]
    const sourceDescription = documentationText(checker, symbol)
    if (configuredDoc === undefined && sourceDescription.length === 0) {
      throw new Error(`${config.id}.${publicName} has no human-readable description`)
    }
    const documentation =
      configuredDoc === undefined
        ? { description: sourceDescription }
        : asDocumentation(configuredDoc)
    configured.delete(publicName)

    const signature = declarationSignature(checker, symbol)
    symbols.push({
      name: publicName,
      category: documentation.category ?? inferCategory(publicName, signature),
      description: documentation.description,
      notes: documentation.notes ?? [],
      signature,
      effectShapes: detectEffectShapes(signature),
    })
  }

  for (const symbol of exports) {
    addSymbol(symbol, symbol.name)
    if (config.expandNamespaces === true && (symbol.flags & ts.SymbolFlags.Alias) !== 0) {
      const target = checker.getAliasedSymbol(symbol)
      if ((target.flags & ts.SymbolFlags.Module) !== 0) {
        for (const child of checker
          .getExportsOfModule(target)
          .sort((left, right) => left.name.localeCompare(right.name))) {
          addSymbol(child, `${symbol.name}.${child.name}`)
        }
      }
    }
  }

  if (configured.size > 0) {
    throw new Error(
      `${config.id} documents exports that do not exist: ${[...configured].sort().join(", ")}`,
    )
  }

  return {
    id: config.id,
    title: config.title,
    importPath: config.importPath,
    description: config.description,
    outputFile: config.outputFile,
    symbols,
  }
}

const categoryOrder = [
  "Models and types",
  "Constants",
  "Constructors and adapters",
  "Guards and predicates",
  "Operations",
  "Accessors and encoding",
  "Schemas",
]

const renderModule = (module: ApiModule): string => {
  const lines = [
    "---",
    `title: ${module.title}`,
    `description: ${module.description}`,
    "---",
    "",
    `# ${module.title}`,
    "",
    module.description,
    "",
    "> This page is generated by `effect-docs`. Change source signatures or `effect-docs.config.mjs`; do not edit this page by hand.",
    "",
    "## Import",
    "",
    "```ts",
    `import * as ${module.id.replace(/[^A-Za-z0-9_$]/g, "")} from "${module.importPath}"`,
    "```",
    "",
  ]

  const grouped = new Map<string, Array<ApiSymbol>>()
  for (const symbol of module.symbols) {
    const group = grouped.get(symbol.category)
    if (group === undefined) grouped.set(symbol.category, [symbol])
    else group.push(symbol)
  }
  const categories = [...grouped.keys()].sort((left, right) => {
    const leftIndex = categoryOrder.indexOf(left)
    const rightIndex = categoryOrder.indexOf(right)
    return (
      (leftIndex < 0 ? 999 : leftIndex) - (rightIndex < 0 ? 999 : rightIndex) ||
      left.localeCompare(right)
    )
  })

  for (const category of categories) {
    lines.push(`## ${category}`, "")
    for (const symbol of grouped.get(category) ?? []) {
      lines.push(`### \`${symbol.name}\``, "", symbol.description, "")
      for (const note of symbol.notes) lines.push(`- ${note}`)
      if (symbol.notes.length > 0) lines.push("")
      lines.push("```ts", symbol.signature, "```", "")
      for (const shape of symbol.effectShapes) {
        lines.push(`**${shape.label} shape**`, "")
        for (const item of shape.lines) lines.push(`- ${item}`)
        lines.push("")
      }
    }
  }

  return `${lines.join("\n").trim()}\n`
}

const renderIndex = (name: string, modules: ReadonlyArray<ApiModule>): string => {
  const lines = [
    "---",
    "title: API reference",
    `description: Complete generated public API reference for ${name}.`,
    "---",
    "",
    "# API reference",
    "",
    "Every public package entry point is listed here. Signatures come from TypeScript 7 declaration output. Explanations are checked for coverage by the Effect-aware generator.",
    "",
    "| Module | Import | Purpose |",
    "| --- | --- | --- |",
  ]
  for (const module of modules) {
    const link = module.outputFile.replace(/\.md$/, "")
    lines.push(
      `| [${module.title}](/reference/${link}) | \`${module.importPath}\` | ${module.description} |`,
    )
  }
  return `${lines.join("\n")}\n`
}

const renderManifest = (name: string, modules: ReadonlyArray<ApiModule>): string =>
  `${JSON.stringify(
    {
      generator: "@effect-money/effect-docs",
      name,
      modules: modules.map((module) => ({
        id: module.id,
        importPath: module.importPath,
        description: module.description,
        symbols: module.symbols.map((symbol) => ({
          name: symbol.name,
          category: symbol.category,
          description: symbol.description,
          signature: symbol.signature,
          effectShapes: symbol.effectShapes,
        })),
      })),
    },
    null,
    2,
  )}\n`

const compareOrWrite = (mode: GenerationMode, path: string, content: string): void => {
  if (mode === "generate") {
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, content)
    return
  }
  let current: string
  try {
    current = readFileSync(path, "utf8")
  } catch {
    throw new Error(`Generated file is missing: ${path}`)
  }
  if (current !== content) {
    throw new Error(`Generated file is stale: ${path}. Run \`bun run docs:generate\`.`)
  }
}

export const run = (
  config: EffectDocsConfig,
  mode: GenerationMode,
): Effect.Effect<GenerationSummary, EffectDocsError> =>
  Effect.try({
    try: () => {
      const declarationFiles = config.modules.map((module) => resolve(module.declarationFile))
      const program = ts.createProgram(declarationFiles, {
        target: ts.ScriptTarget.ESNext,
        module: ts.ModuleKind.ESNext,
        moduleResolution: ts.ModuleResolutionKind.Bundler,
        skipLibCheck: false,
      })
      const diagnostics = ts.getPreEmitDiagnostics(program)
      if (diagnostics.length > 0) {
        const formatted = ts.formatDiagnosticsWithColorAndContext(diagnostics, {
          getCanonicalFileName: (fileName) => fileName,
          getCurrentDirectory: () => process.cwd(),
          getNewLine: () => "\n",
        })
        throw new Error(`Declaration program is invalid:\n${formatted}`)
      }

      const checker = program.getTypeChecker()
      const modules = config.modules.map((module) => loadModule(checker, program, module))
      const outputDirectory = resolve(config.outputDirectory)
      const files: Array<string> = []

      for (const module of modules) {
        const path = resolve(outputDirectory, module.outputFile)
        compareOrWrite(mode, path, renderModule(module))
        files.push(path)
      }
      const indexPath = resolve(outputDirectory, "index.md")
      compareOrWrite(mode, indexPath, renderIndex(config.name, modules))
      files.push(indexPath)

      const manifestPath = resolve(config.manifestFile)
      compareOrWrite(mode, manifestPath, renderManifest(config.name, modules))
      files.push(manifestPath)

      return {
        modules: modules.length,
        symbols: modules.reduce((count, module) => count + module.symbols.length, 0),
        files,
      }
    },
    catch: (cause) =>
      new EffectDocsError({
        operation: mode,
        path: config.outputDirectory,
        reason: cause instanceof Error ? cause.message : String(cause),
      }),
  })
