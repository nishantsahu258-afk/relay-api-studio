const express = require("express");

const router = express.Router();

router.post("/", async (req, res) => {
  const { method, url, headers, body } = req.body;
  const start = Date.now();
  try {
    const fetchOpts = {
      method: method || "GET",
      headers: headers || {},
    };
    if (method && method !== "GET" && body) {
      fetchOpts.body = typeof body === "string" ? body : JSON.stringify(body);
    }
    const upstream = await fetch(url, fetchOpts);
    const text = await upstream.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
    res.json({
      status: upstream.status,
      time: Date.now() - start,
      data: parsed,
      headers: Object.fromEntries(upstream.headers.entries()),
      contentType: upstream.headers.get("content-type") || "",
      size: Buffer.byteLength(text, "utf8"),
    });
  } catch (err) {
    res.status(502).json({
      status: 502,
      time: Date.now() - start,
      data: { error: err.message },
    });
  }
});

module.exports = router;
