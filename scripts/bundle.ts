import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import type { BunPlugin } from "bun";
import manifest from "../package.json";

// Import the native HTML components individually. The shadcn global script
// would register an additional copy of both query and morph on window.
const components = ["button", "card", "badge", "input", "kbd", "dialog"] as const;
export function componentStyles() {
  return components
    .map((name) => {
      const file = "node_modules/defuss-shadcn/dist/components/" + name + "/" + name + ".min.css";
      return "/* defuss-shadcn / " + name + " */\n" + readFileSync(file, "utf8");
    })
    .join("\n");
}

// Packages that reach semantic.js through defuss-vectorsearch.
const transitive = [
  "defuss-db",
  "defuss-brotli",
  "dexie",
  "fake-indexeddb",
  "@huggingface/tokenizers",
] as const;
export function notices() {
  return [...Object.keys(manifest.dependencies), ...transitive]
    .map(
      (name) =>
        name +
        " " +
        JSON.parse(readFileSync("node_modules/" + name + "/package.json", "utf8")).version +
        "\n\n" +
        readFileSync("node_modules/" + name + "/LICENSE", "utf8").trim() +
        "\n",
    )
    .join("\n");
}

// The page imports semantic.js at run time, so the first visit downloads no model code. Bun's
// external option resolves the name to the source file and would inline it.
const lazySemantic: BunPlugin = {
  name: "lazy-semantic",
  setup(build) {
    build.onResolve({ filter: /^\.\/semantic\.js$/ }, ({ path }) => ({ path, external: true }));
  },
};

export async function bundle(entry: string) {
  const result = await Bun.build({
    entrypoints: [entry],
    format: "iife",
    target: "browser",
    minify: true,
    throw: true,
    plugins: [lazySemantic],
  });
  if (result.outputs.length !== 1)
    throw new Error("Expected one self-contained script for " + entry);
  const code = await result.outputs[0].text();
  const rest = code.replace('import("./semantic.js")', "");
  if (/\bimport\s*\(|<\/script/i.test(rest))
    throw new Error("Unexpected dynamic dependency or end tag in " + entry);
  return code;
}

// VERIFIED: defuss-vectorsearch imports the WebGPU build of ONNX Runtime, whose WASM file has
// 26.8 MB. The reranker runs on the CPU only, so the 14.2 MB build without WebGPU suffices.
const runtime = "node_modules/onnxruntime-web/dist/";
export async function bundleSemantic() {
  const result = await Bun.build({
    entrypoints: ["src/semantic.ts"],
    format: "esm",
    target: "browser",
    minify: true,
    throw: true,
    plugins: [
      {
        name: "cpu-runtime",
        setup(build) {
          build.onResolve({ filter: /^onnxruntime-web\/webgpu$/ }, () => ({
            path: resolve(runtime + "ort.wasm.min.mjs"),
          }));
        },
      },
    ],
  });
  if (result.outputs.length !== 1) throw new Error("Expected one module for semantic search");
  return result.outputs[0].text();
}

export function copyRuntime(target: string) {
  mkdirSync(target, { recursive: true });
  for (const file of [
    runtime + "ort-wasm-simd-threaded.mjs",
    runtime + "ort-wasm-simd-threaded.wasm",
    "node_modules/defuss-brotli/dist/decompressor.wasm",
  ])
    copyFileSync(file, join(target, basename(file)));
}
