import * as Alchemy from "alchemy"
import * as Cloudflare from "alchemy/Cloudflare"
import * as Effect from "effect/Effect"

/**
 * Persistent Cloudflare deployment for the generated Tome documentation.
 *
 * The site is assets-only: Cloudflare serves the generated files directly and
 * does not run application code for documentation requests. Alchemy keeps the
 * infrastructure definition in TypeScript and stores deployment state locally
 * in the ignored `.alchemy/` directory.
 */
export default Alchemy.Stack(
  "EffectMoneyDocs",
  {
    providers: Cloudflare.providers(),
    state: Alchemy.localState(),
  },
  Effect.gen(function* () {
    const site = yield* Cloudflare.Website.StaticSite("Documentation", {
      command: "bun run docs:check",
      outdir: "docs/out",
      memo: false,
      compatibility: {
        date: "2026-08-01",
      },
      assets: {
        htmlHandling: "auto-trailing-slash",
      },
    })

    return {
      url: site.url,
    }
  }),
)
