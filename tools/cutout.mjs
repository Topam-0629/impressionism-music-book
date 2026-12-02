// 누끼(배경 없는) 종이공예 오브젝트 생성기
// 사용법: OPENAI_API_KEY=... node tools/cutout.mjs [id ...]
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
const key = process.env.OPENAI_API_KEY;
if (!key) { console.error("OPENAI_API_KEY가 필요합니다."); process.exit(1); }
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const outDir = path.join(root, "images", "cut-raw");
await mkdir(outDir, { recursive: true });
const STYLE = "A single isolated object handcrafted from paper: origami folds with crisp creases, hand-torn edges with visible paper fibres, layered craft paper, subtle paper grain, high quality studio product shot, soft even light. Soft impressionist colour palette (lilac, powder blue, rose, warm gold, sage). Centered, fully visible with margin, nothing else in the frame. Background: perfectly flat solid pure chroma-key green (#00FF00), completely uniform, no gradient, no floor, no cast shadow, no text.";
const all = JSON.parse(await readFile(path.join(root, "tools", "cutouts.json"), "utf8"));
const only = process.argv.slice(2);
const jobs = all.filter((p) => (only.length ? only.includes(p.id) : !existsSync(path.join(outDir, `${p.id}.png`))));
async function gen(item) {
  for (let a = 1; a <= 3; a++) {
    const res = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      body: JSON.stringify({ model: process.env.IMAGE_MODEL || "gpt-image-2", prompt: `${item.prompt}. ${STYLE}`, size: item.size || "1024x1024", quality: "medium", output_format: "png", n: 1 }),
    });
    const json = await res.json();
    const b64 = json?.data?.[0]?.b64_json;
    if (res.ok && b64) { await writeFile(path.join(outDir, `${item.id}.png`), Buffer.from(b64, "base64")); console.log(`완료 ${item.id}`); return; }
    console.error(`실패 ${item.id} (시도 ${a}): ${res.status} ${json?.error?.message ?? ""}`);
    if (res.status === 400 || res.status === 401) return;
    await new Promise((r) => setTimeout(r, 3000 * a));
  }
}
const pool = Number(process.env.POOL || 6);
let i = 0;
await Promise.all(Array.from({ length: pool }, async () => { while (i < jobs.length) await gen(jobs[i++]); }));
console.log("끝");
