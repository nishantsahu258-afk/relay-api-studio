const express = require("express");
const rateLimit = require("express-rate-limit");

const router = express.Router();

const ALLOWED_METHODS = new Set([
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "HEAD",
  "OPTIONS",
]);

const MAX_RESPONSE_BYTES = 5 * 1024 * 1024;
const TIMEOUT_MS = Math.min(
  60_000,
  Math.max(1_000, Number(process.env.PROXY_TIMEOUT_MS) || 30_000)
);

const allowPrivateTargets = process.env.PROXY_ALLOW_PRIVATE
  ? process.env.PROXY_ALLOW_PRIVATE === "true"
  : process.env.NODE_ENV !== "production";

const proxyLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
});

const HOP_BY_HOP = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "host",
  "content-length",
]);

function isPrivateHost(hostname) {
  const host = String(hostname || "").toLowerCase().replace(/^\[|\]$/g, "");

  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return true;
  }

  const v4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const a = Number(v4[1]);
    const b = Number(v4[2]);
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }

  if (host.includes(":")) {
    if (host === "::1" || host === "::") return true;
    if (/^f[cd]/i.test(host)) return true;
    if (/^fe80/i.test(host)) return true;
  }

  return false;
}

function validateTarget(rawUrl) {
  let url;
  try {
    url = new URL(String(rawUrl));
  } catch {
    return { error: "Enter a valid absolute URL" };
  }
  if (!/^https?:$/.test(url.protocol)) {
    return { error: "Only http:// and https:// targets are allowed" };
  }
  if (!allowPrivateTargets && isPrivateHost(url.hostname)) {
    return { error: "Private and loopback targets are blocked" };
  }
  return { url };
}

function isTextual(contentType) {
  const type = String(contentType || "").toLowerCase();
  return (
    type.startsWith("text/") ||
    type.includes("json") ||
    type.includes("xml") ||
    type.includes("javascript") ||
    type.includes("x-www-form-urlencoded") ||
    type.includes("svg")
  );
}

router.post("/", proxyLimiter, async (req, res) => {
  const start = Date.now();
  const { method, url, headers, body } = req.body || {};

  const verb = String(method || "GET").toUpperCase();
  if (!ALLOWED_METHODS.has(verb)) {
    return res.status(400).json({
      status: 400,
      time: Date.now() - start,
      data: { error: `Method ${verb} is not allowed` },
    });
  }

  const validation = validateTarget(url);
  if (validation.error) {
    return res.status(400).json({
      status: 400,
      time: Date.now() - start,
      data: { error: validation.error },
    });
  }

  const forwardHeaders = {};
  if (headers && typeof headers === "object") {
    Object.entries(headers).forEach(([key, value]) => {
      if (!key || HOP_BY_HOP.has(key.toLowerCase())) return;
      forwardHeaders[key] = String(value);
    });
  }

  const init = {
    method: verb,
    headers: forwardHeaders,
    redirect: "follow",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  };
  if (!["GET", "HEAD"].includes(verb) && body !== undefined && body !== null) {
    init.body = typeof body === "string" ? body : JSON.stringify(body);
  }

  try {
    const upstream = await fetch(validation.url, init);

    // Redirects can land on a private address; re-check the final URL.
    if (!allowPrivateTargets) {
      try {
        const finalUrl = new URL(upstream.url);
        if (isPrivateHost(finalUrl.hostname)) {
          return res.status(400).json({
            status: 400,
            time: Date.now() - start,
            data: { error: "Redirected to a blocked private target" },
          });
        }
      } catch {
        // Ignore unparseable final URL.
      }
    }

    const buffer = Buffer.from(await upstream.arrayBuffer());
    if (buffer.length > MAX_RESPONSE_BYTES) {
      return res.status(502).json({
        status: 502,
        time: Date.now() - start,
        data: {
          error: `Response exceeded the ${Math.round(
            MAX_RESPONSE_BYTES / (1024 * 1024)
          )} MB proxy limit`,
        },
      });
    }

    const contentType = upstream.headers.get("content-type") || "";
    const textual = isTextual(contentType);
    const text = textual ? buffer.toString("utf8") : "";

    let data = text;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    } else if (!textual) {
      data = `[Binary response: ${contentType || "unknown type"}, ${buffer.length} bytes]`;
    }

    res.json({
      status: upstream.status,
      time: Date.now() - start,
      data,
      headers: Object.fromEntries(upstream.headers.entries()),
      contentType,
      size: buffer.length,
      binary: !textual,
      base64: textual ? undefined : buffer.toString("base64"),
    });
  } catch (error) {
    const timedOut =
      error?.name === "TimeoutError" || error?.name === "AbortError";
    res.status(timedOut ? 504 : 502).json({
      status: timedOut ? 504 : 502,
      time: Date.now() - start,
      data: {
        error: timedOut
          ? `Upstream did not respond within ${TIMEOUT_MS}ms`
          : error.message,
      },
    });
  }
});

module.exports = router;
