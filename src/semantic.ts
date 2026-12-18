import { createColbertRetriever } from "defuss-search/colbert";
import type { Retriever } from "defuss-search";
import type { ColbertEncoder, StrategyDocument } from "defuss-search/strategies";
import { createColbertReranker } from "defuss-vectorsearch/browser.js";

// VERIFIED: encoding all projects takes about 0.1 s, so the page does it once per visit.
// Shipping token vectors instead would tie every text edit to a model run in the build.
export async function createMeaning(
  colbert: ColbertEncoder,
  documents: readonly StrategyDocument[],
): Promise<Retriever> {
  const matrices = await colbert.encodeDocuments(
    documents.map((doc) => doc.text),
    { truncate: true },
  );
  return createColbertRetriever({
    ids: documents.map((doc) => doc.id),
    matrices,
    encodeQuery: async (text) => (await colbert.encodeQueries([text], { truncate: true }))[0],
  });
}

// The model, its decoder and ONNX Runtime come from this site, next to this module.
export function loadMeaning(documents: readonly StrategyDocument[]) {
  const asset = (path: string) => new URL("assets/" + path, import.meta.url).href;
  const colbert = createColbertReranker({
    model: "1.5m",
    modelBaseUrl: asset("model/"),
    brotliWasm: asset("runtime/decompressor.wasm"),
    wasmPaths: asset("runtime/"),
  });
  return createMeaning(colbert, documents);
}
