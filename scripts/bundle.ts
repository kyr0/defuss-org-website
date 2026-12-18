import { readFileSync } from "node:fs";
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

export function notices() {
  return Object.entries(manifest.dependencies)
    .map(
      ([name, version]) =>
        name +
        " " +
        version +
        "\n\n" +
        readFileSync("node_modules/" + name + "/LICENSE", "utf8").trim() +
        "\n",
    )
    .join("\n");
}

export async function bundle(entry: string) {
  const result = await Bun.build({
    entrypoints: [entry],
    format: "iife",
    target: "browser",
    minify: true,
    throw: true,
  });
  if (result.outputs.length !== 1)
    throw new Error("Expected one self-contained script for " + entry);
  const code = await result.outputs[0].text();
  if (/\bimport\s*\(|<\/script/i.test(code))
    throw new Error("Unexpected dynamic dependency or end tag in " + entry);
  return code;
}
