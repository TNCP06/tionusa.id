import assert from "node:assert/strict";
import {
  isGroundingRedirectUrl,
  markdownToLexical,
  publisherLabelFromUrl,
  readingTimeMinutes,
  resolveLexicalGroundingUrls,
} from "../src/lib/ingest";

async function main() {
  const md = "# Judul\n\nParagraf **tebal** dengan [tautan](https://x.id).\n\n- satu\n- dua";
  const lex = await markdownToLexical(md);
  if (!lex || typeof lex !== "object" || !("root" in lex)) throw new Error("lexical output invalid");
  if (readingTimeMinutes("kata ".repeat(400)) !== 2) throw new Error("reading time wrong");

  assert.equal(
    isGroundingRedirectUrl("https://vertexaisearch.cloud.google.com/grounding-api-redirect/ABC"),
    true,
  );
  assert.equal(isGroundingRedirectUrl("https://www.theverge.com/tech"), false);
  assert.equal(
    publisherLabelFromUrl("https://www.theverge.com/2026/12/test", "vertexaisearch.cloud.google.com"),
    "theverge.com",
  );

  const cache = new Map<string, string>([
    [
      "https://vertexaisearch.cloud.google.com/grounding-api-redirect/ABC",
      "https://freenet.org/news/release-1-0",
    ],
  ]);
  const sampleLex = await markdownToLexical(
    "Info resmi di [situs proyek](https://vertexaisearch.cloud.google.com/grounding-api-redirect/ABC).",
  );
  const resolvedLex = await resolveLexicalGroundingUrls(sampleLex, cache);
  assert.equal(resolvedLex.replacements.length, 1);
  assert.equal(resolvedLex.replacements[0].to, "https://freenet.org/news/release-1-0");

  console.log("check-ingest OK");
}
main().catch((e) => { console.error(e); process.exit(1); });
