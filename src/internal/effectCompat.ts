/**
 * `effect@4.0.0-beta.102` accidentally omitted this internal exported type from
 * its published `SchemaAST.d.ts` while `Schema.d.ts` references it. Keeping the
 * exact beta cohort and `skipLibCheck: false` requires this narrow declaration
 * merge. Remove it when upgrading to a cohort whose declarations are complete.
 */
import "effect/SchemaAST"

declare module "effect/SchemaAST" {
  export type Sentinel = {
    readonly key: PropertyKey
    readonly literal: LiteralValue | symbol
  }
}
