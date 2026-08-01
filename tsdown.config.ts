import { defineConfig } from "tsdown"

export default defineConfig({
  entry: ["src/**/*.ts"],
  platform: "neutral",
  outDir: "dist",
  clean: true,
  dts: false,
  sourcemap: true,
  format: ["esm"],
  target: "es2022",
  unbundle: true,
  deps: { neverBundle: [/^effect(?:\/|$)/] },
})
