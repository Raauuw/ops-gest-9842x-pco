export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, x-api-key");

  if (req.method === "OPTIONS") return res.status(200).end();

  const placa = String((req.query && req.query.placa) || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .trim();

  if (!placa) return res.status(400).json({ ok: false, error: "Placa requerida" });

  const urlBase = process.env.SOAT_PROVIDER_URL || "";
  const apiKey = process.env.SOAT_PROVIDER_KEY || "";

  if (!urlBase) {
    return res.status(200).json({ ok: true, placa, vencimiento_soat: null });
  }

  try {
    const target = urlBase.includes("{placa}")
      ? urlBase.replace(/\{placa\}/gi, encodeURIComponent(placa))
      : `${urlBase}${urlBase.includes("?") ? "&" : "?"}placa=${encodeURIComponent(placa)}`;

    const headers = { Accept: "application/json, text/plain, */*" };
    if (apiKey) {
      headers["Authorization"] = apiKey.toLowerCase().startsWith("bearer ") ? apiKey : `Bearer ${apiKey}`;
      headers["x-api-key"] = apiKey;
    }

    const r = await fetch(target, { method: "GET", headers });
    const ct = r.headers.get("content-type") || "";
    const body = ct.includes("application/json") ? await r.json() : await r.text();
    const txt = typeof body === "string" ? body : JSON.stringify(body);

    let fechaIso = null;
    const mIso = /(\d{4}-\d{2}-\d{2})/.exec(txt);
    const mLat = /(\d{2}[\/\-]\d{2}[\/\-]\d{4})/.exec(txt);
    if (mIso) fechaIso = mIso[1];
    else if (mLat) {
      const p = mLat[1].split(/[\/\-]/);
      fechaIso = `${p[2]}-${p[1].padStart(2, "0")}-${p[0].padStart(2, "0")}`;
    }

    return res.status(200).json({ ok: true, placa, vencimiento_soat: fechaIso });
  } catch (err) {
    return res.status(502).json({ ok: false, placa, error: "Fallo al consultar el proveedor" });
  }
}
