import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/serve.ts"],
  format: ["esm"],
  target: "node20",
  clean: true,
  sourcemap: true,
  noExternal: ["@cramflow/shared"],
});
