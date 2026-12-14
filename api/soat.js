export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, x-api-key");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  const placaRaw = (req.query && req.query.placa) || "";
  const placa = String(placaRaw).toUpperCase().replace(/[^A-Z0-9]/g, "").trim();

  if (!placa) {
    return res.status(400).json({ ok: false, error: "Placa requerida" });
  }

  // Opcional: si configuras una API externa en Vercel -> Environment Variables:
  // SOAT_PROVIDER_URL (ej. https://tu-proveedor.com/soat?placa={placa})
  // SOAT_PROVIDER_KEY (opcional)
  const providerUrl = process.env.SOAT_PROVIDER_URL || "";
  const providerKey = process.env.SOAT_PROVIDER_KEY || "";

  if (!providerUrl) {
    return res.status(200).json({
      ok: true,
      placa,
      vencimiento_soat: null,
      mensaje: "Endpoint /api/soat listo. Configura SOAT_PROVIDER_URL en Vercel para consultar una fuente externa."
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

    let fechaIso = null;
    const textoBusqueda = typeof rawBody === "string" ? rawBody : JSON.stringify(rawBody);
    const isoMatch = /(\d{4}-\d{2}-\d{2})/.exec(textoBusqueda);
    const latMatch = /(\d{2}[\/\-]\d{2}[\/\-]\d{4})/.exec(textoBusqueda);

    if (isoMatch) {
      fechaIso = isoMatch[1];
    } else if (latMatch) {
      const partes = latMatch[1].split(/[\/\-]/);
      fechaIso = `${partes[2]}-${partes[1].padStart(2, "0")}-${partes[0].padStart(2, "0")}`;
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
      error: "Error al consultar proveedor SOAT",
      detalle: err && err.message ? err.message : String(err)
    });
  }
}
Analizando
