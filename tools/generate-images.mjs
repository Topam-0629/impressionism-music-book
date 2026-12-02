// 종이 공예(종이접기·찢은 종이) 스타일 그림 생성기
// 사용법: OPENAI_API_KEY=... (또는 GEMINI_API_KEY=...) node tools/generate-images.mjs [id ...]
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

// OPENAI_API_KEY가 있으면 OpenAI, 없으면 GEMINI_API_KEY로 Gemini를 쓴다.
const openaiKey = process.env.OPENAI_API_KEY;
const key = process.env.GEMINI_API_KEY;
if (!openaiKey && !key) { console.error("OPENAI_API_KEY 또는 GEMINI_API_KEY 환경변수가 필요합니다."); process.exit(1); }

const MODEL = process.env.IMAGE_MODEL || (openaiKey ? "gpt-image-2" : "gemini-3.1-flash-image");
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const outDir = path.join(root, "images", "raw");
await mkdir(outDir, { recursive: true });

const STYLE = "Handmade papercraft art: the whole scene is built from torn and folded paper — origami-style faceted folds with crisp creases, layered cut and hand-torn paper edges with visible fibres, kraft paper and coloured craft paper, subtle paper grain, soft warm studio light casting gentle shadows between layers, shallow depth like a paper diorama. Colour palette inspired by French Impressionist paintings (soft blues, lilac, rose, gold). Photographed, realistic paper texture. Absolutely no text, letters, signatures, watermarks or frames.";

const all = JSON.parse(await readFile(path.join(root, "tools", "prompts.json"), "utf8"));
const only = process.argv.slice(2);
const jobs = all.filter((p) => (only.length ? only.includes(p.id) : !existsSync(path.join(outDir, `${p.id}.png`))));

async function generateOpenAI(item) {
  const size = item.ratio === "3:4" ? "1024x1536" : "1536x1024";
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${openaiKey}` },
      body: JSON.stringify({ model: MODEL, prompt: `${item.prompt}. ${STYLE}`, size, quality: process.env.IMAGE_QUALITY || "medium", n: 1 }),
    });
    const json = await res.json();
    const b64 = json?.data?.[0]?.b64_json;
    if (res.ok && b64) {
      await writeFile(path.join(outDir, `${item.id}.png`), Buffer.from(b64, "base64"));
      console.log(`완료 ${item.id}`);
      return;
    }
    console.error(`실패 ${item.id} (시도 ${attempt}): ${res.status} ${json?.error?.message ?? ""}`);
    if (res.status === 401 || res.status === 429 && /quota|billing/i.test(json?.error?.message ?? "")) return;
    await new Promise((r) => setTimeout(r, 3000 * attempt));
  }
}

async function generate(item) {
  if (openaiKey) return generateOpenAI(item);
  const body = {
    contents: [{ parts: [{ text: `${item.prompt}. ${STYLE}` }] }],
    generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: item.ratio } },
  };
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    const part = json?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
    if (res.ok && part) {
      await writeFile(path.join(outDir, `${item.id}.png`), Buffer.from(part.inlineData.data, "base64"));
      console.log(`완료 ${item.id}`);
      return;
    }
    console.error(`실패 ${item.id} (시도 ${attempt}): ${res.status} ${json?.error?.message ?? JSON.stringify(json).slice(0, 200)}`);
    await new Promise((r) => setTimeout(r, 3000 * attempt));
  }
}

// 동시에 3개씩
for (let i = 0; i < jobs.length; i += 3) await Promise.all(jobs.slice(i, i + 3).map(generate));
console.log("끝");
