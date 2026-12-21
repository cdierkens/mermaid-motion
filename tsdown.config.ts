import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/index.ts", "src/render.ts", "src/remark.ts"],
  format: ["esm"],
  dts: true,
  clean: true,
  platform: "node",
  target: "node20",
  fixedExtension: false,
});
