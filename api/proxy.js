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
    // Model bisa diganti lewat env tanpa menyentuh kode
    if (process.env.AI_MODEL) payload.model = process.env.AI_MODEL;
    // Batas token keluaran; naikkan untuk soal banyak
    if (process.env.AI_MAX_TOKENS) payload.max_tokens = Number(process.env.AI_MAX_TOKENS);
    const body = JSON.stringify(payload);
    const r = await fetch(TARGET, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "authorization": "Bearer " + KEY,
        "user-agent": UA,
        "accept": "application/json",
      },
      body,
    });
    const text = await r.text();
    res.status(r.status);
    res.setHeader("content-type", "application/json");
    return res.send(text);
  } catch (e) {
    return res.status(502).json({ error: String(e) });
  }
}
