// Vercel Serverless Function: proxy ke mecutinai dengan API key dari environment variable.
// Key TIDAK pernah dikirim ke browser.
export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "content-type");

  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });

  const KEY = process.env.MECUTI_API_KEY || process.env.API_KEY || "";
  const TARGET = process.env.MECUTI_ENDPOINT || "https://mecutinai.com/api/v1/chat/completions";
  const UA = process.env.MECUTI_UA || "opencode/1.0.0";

  if (!KEY) {
    return res.status(500).json({
      error: "MECUTI_API_KEY belum di-set di Vercel Environment Variables.",
    });
  }

  try {
    const payload = typeof req.body === "string" ? JSON.parse(req.body) : (req.body ?? {});
    // Daftar model cadangan: AI_MODELS="a,b,c" -> coba berurutan saat 429/5xx
    const chain = String(process.env.AI_MODELS || process.env.AI_MODEL || "")
      .split(",").map((s) => s.trim()).filter(Boolean);
    // Batas token keluaran; naikkan untuk soal banyak
    if (process.env.AI_MAX_TOKENS) payload.max_tokens = Number(process.env.AI_MAX_TOKENS);

    // Pilihan dropdown di app; hanya model gratis yang diizinkan
    const PRESETS = {
      particle: "particle-ai/particle-1:free",
      ernie: "baidu/ernie-5.5-flash-preview:free",
      nemotron: "nvidia/nemotron-3-ultra-550b-a55b:free",
    };
    const preset = String(payload.preset || "");
    delete payload.preset;

    // Model dasar: env AI_MODELS, atau ketiga model gratis
    const base = chain.length ? chain : Object.values(PRESETS);
    // Pilihan dropdown jadi model pertama, sisanya tetap cadangan
    const models = PRESETS[preset]
      ? [PRESETS[preset], ...base.filter((x) => x !== PRESETS[preset])]
      : base;
    let last = { status: 502, text: JSON.stringify({ error: "semua model gagal" }) };
    const t0 = Date.now();

    for (const m of models) {
      // sisakan waktu untuk respons; Vercel memutus di maxDuration (75 detik)
      if (Date.now() - t0 > 70000) break;
      let r, text;
      try {
        r = await fetch(TARGET, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "authorization": "Bearer " + KEY,
            "user-agent": UA,
            "accept": "application/json",
          },
          body: JSON.stringify({ ...payload, model: m }),
          signal: AbortSignal.timeout(60000),
        });
        text = await r.text();
      } catch (e) {
        last = { status: 504, text: JSON.stringify({ error: "timeout " + m }) };
        continue;
      }
      if (r.ok) {
        res.status(200);
        res.setHeader("content-type", "application/json");
        return res.send(text);
      }
      last = { status: r.status, text };
      // hanya lanjut ke model berikutnya untuk gangguan sementara
      if (![429, 500, 502, 503, 504].includes(r.status)) break;
    }

    res.status(last.status);
    res.setHeader("content-type", "application/json");
    return res.send(last.text);
  } catch (e) {
    return res.status(502).json({ error: String(e) });
  }
}
