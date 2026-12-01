// Simpan soal untuk link pendek: POST /api/share -> {id}, GET /api/share?id=xxx -> data.
// Butuh Vercel KV (variabel KV_REST_API_URL + KV_REST_API_TOKEN dibuat otomatis
// saat KV store di-link ke project). Tanpa KV, endpoint balas 503 dan app
// memakai tautan panjang (#d=...) sebagai cadangan.
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const TTL = 60 * 60 * 24 * 30; // 30 hari

async function kv(cmd) {
  const r = await fetch(URL_, {
    method: "POST",
    headers: { authorization: "Bearer " + TOKEN, "content-type": "application/json" },
    body: JSON.stringify(cmd),
  });
  if (!r.ok) throw new Error("kv " + r.status);
  return (await r.json()).result;
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "content-type");
  if (req.method === "OPTIONS") return res.status(204).end();

  if (!URL_ || !TOKEN) return res.status(503).json({ error: "KV belum dikonfigurasi" });

  try {
    if (req.method === "POST") {
      const data = typeof req.body === "string" ? req.body : JSON.stringify(req.body);
      if (!data || data.length < 10) return res.status(400).json({ error: "Isi soal kosong" });
      if (data.length > 200000) return res.status(413).json({ error: "Soal terlalu besar" });
      const id = crypto.randomUUID().replace(/-/g, "").slice(0, 10);
      await kv(["SET", "soal:" + id, data, "EX", String(TTL)]);
      return res.status(200).json({ id });
    }

    if (req.method === "GET") {
      const id = String(req.query?.id || "").replace(/[^a-z0-9]/gi, "").slice(0, 20);
      if (!id) return res.status(400).json({ error: "id kosong" });
      const data = await kv(["GET", "soal:" + id]);
      if (!data) return res.status(404).json({ error: "Soal tidak ditemukan atau sudah kedaluwarsa" });
      res.setHeader("content-type", "text/plain; charset=utf-8");
      res.setHeader("cache-control", "public, max-age=86400");
      return res.send(data);
    }

    return res.status(405).json({ error: "Method not allowed" });
  } catch (e) {
    return res.status(502).json({ error: String(e.message || e) });
  }
}
