import { build } from "esbuild";
import { mkdirSync } from "node:fs";

mkdirSync("public/worklets", { recursive: true });
for (const name of ["pitch-processor", "meter-processor", "pitch-correction-processor"]) {
  await build({
    entryPoints: [`src/audio/worklets/${name}.ts`],
    outfile: `public/worklets/${name}.js`,
    bundle: true,
    format: "esm",
    target: "es2022",
    platform: "browser",
    logLevel: "warning",
  });
}
console.log("worklets bundled to public/worklets");
