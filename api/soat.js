export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, x-api-key");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  const placa = String((req.query && req.query.placa) || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .trim();

  if (!placa) {
    return res.status(400).json({ ok: false, error: "Placa requerida" });
  }

  const providerUrl = process.env.SOAT_PROVIDER_URL || "";
  const providerKey = process.env.SOAT_PROVIDER_KEY || "";

  if (!providerUrl) {
    return res.status(200).json({
      ok: true,
      placa,
      vencimiento_soat: null,
      fuente: "sin_proveedor_configurado"
    });
  }

  try {
    const targetUrl = providerUrl.includes("{placa}")
      ? providerUrl.replace(/\{placa\}/gi, encodeURIComponent(placa))
      : `${providerUrl}${providerUrl.includes("?") ? "&" : "?"}placa=${encodeURIComponent(placa)}`;

    const headers = { Accept: "application/json, text/plain, */*" };
    if (providerKey) {
      headers["Authorization"] = providerKey.toLowerCase().startsWith("bearer ")
        ? providerKey
        : `Bearer ${providerKey}`;
      headers["x-api-key"] = providerKey;
    }

    const upstream = await fetch(targetUrl, { method: "GET", headers });
    const ct = upstream.headers.get("content-type") || "";
    const rawBody = ct.includes("application/json") ? await upstream.json() : await upstream.text();
    const texto = typeof rawBody === "string" ? rawBody : JSON.stringify(rawBody);

    let fechaIso = null;
    const isoMatch = /(\d{4}-\d{2}-\d{2})/.exec(texto);
    const latMatch = /(\d{2}[\/\-]\d{2}[\/\-]\d{4})/.exec(texto);

    if (isoMatch) {
      fechaIso = isoMatch[1];
    } else if (latMatch) {
      const p = latMatch[1].split(/[\/\-]/);
      fechaIso = `${p[2]}-${p[1].padStart(2, "0")}-${p[0].padStart(2, "0")}`;
    }

    return res.status(200).json({
      ok: true,
      placa,
      vencimiento_soat: fechaIso,
      raw: rawBody
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      placa,
      error: "Error consultando proveedor SOAT",
      detalle: err && err.message ? err.message : String(err)
    });
  }
}
