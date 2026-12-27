// Print Batch Check API: anonymous event summaries, contact messages, and
// the read-only payment status/plan endpoints. Paid checkout is not enabled
// on this free-first launch: /api/pay/checkout and /api/pay/portal answer
// with the site's own 404 page.

const RESERVED_EVENT_NAMES = new Set([
  "purchase",
  "refund",
  "paid_task",
  "checkout_started",
  "checkout_completed",
  "checkout_expired",
  "payment_failed",
]);
const EVENT_NAME_RE = /^[a-z][a-z0-9_]{1,39}$/;
const ID_RE = /^[A-Za-z0-9_-]{6,80}$/;
const MAX_BODY_BYTES = 32 * 1024;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 120;

const hitBuckets = new Map();

function hex16() {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let out = "";
  for (const b of bytes) out += b.toString(16).padStart(2, "0");
  return out;
}

function baseHeaders(env, contentType) {
  const headers = new Headers();
  if (contentType) headers.set("Content-Type", contentType);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
  headers.set("Referrer-Policy", "same-origin");
  headers.set("Cache-Control", "no-store");
  headers.set("Permissions-Policy", "camera=(), microphone=(self), geolocation=()");
  if (env.SHIPSITE_ENVIRONMENT === "preview") headers.set("X-Robots-Tag", "noindex, nofollow");
  return headers;
}

function json(status, body, env) {
  return new Response(JSON.stringify(body), {
    status,
    headers: baseHeaders(env, "application/json; charset=utf-8"),
  });
}

function visitorKey(request) {
  const ip = request.headers.get("CF-Connecting-IP") || request.headers.get("X-Forwarded-For") || "unknown";
  return ip.split(",")[0].trim();
}

function rateLimited(request, max = RATE_MAX) {
  const key = visitorKey(request);
  const now = Date.now();
  const bucket = hitBuckets.get(key);
  if (!bucket || now - bucket.start > RATE_WINDOW_MS) {
    hitBuckets.set(key, { start: now, count: 1 });
    if (hitBuckets.size > 5000) hitBuckets.clear();
    return false;
  }
  bucket.count += 1;
  return bucket.count > max;
}

async function readJson(request) {
  const len = Number(request.headers.get("Content-Length") || 0);
  if (len && len > MAX_BODY_BYTES) return { error: "too_large" };
  let text;
  try {
    text = await request.text();
  } catch {
    return { error: "unreadable" };
  }
  if (text.length > MAX_BODY_BYTES) return { error: "too_large" };
  if (!text.trim()) return { error: "empty" };
  try {
    const value = JSON.parse(text);
    if (!value || typeof value !== "object" || Array.isArray(value)) return { error: "not_object" };
    return { value };
  } catch {
    return { error: "invalid_json" };
  }
}

function cleanProps(raw) {
  const out = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  let n = 0;
  for (const [key, value] of Object.entries(raw)) {
    if (n >= 24) break;
    if (!/^[a-zA-Z0-9_.-]{1,40}$/.test(key)) continue;
    // Never keep a checkout reference or an identifier beyond the consented session id.
    if (/attempt|checkout|order|session|token|email|secret/i.test(key)) continue;
    if (typeof value === "string") {
      out[key] = value.slice(0, 200);
    } else if (typeof value === "number" && Number.isFinite(value)) {
      out[key] = value;
    } else if (typeof value === "boolean") {
      out[key] = value;
    } else {
      continue;
    }
    n += 1;
  }
  return out;
}

async function handleEvents(request, env) {
  if (request.method !== "POST") return json(405, { error: "method_not_allowed" }, env);
  if (rateLimited(request)) return json(429, { error: "rate_limited" }, env);
  const body = await readJson(request);
  if (body.error) return json(400, { error: body.error }, env);
  const data = body.value;
  const name = typeof data.name === "string" ? data.name.trim() : "";
  if (!EVENT_NAME_RE.test(name)) return json(400, { error: "invalid_name" }, env);
  if (RESERVED_EVENT_NAMES.has(name)) return json(400, { error: "reserved_name" }, env);
  let path = typeof data.path === "string" ? data.path : "/";
  path = path.split("?")[0].split("#")[0].slice(0, 512) || "/";
  if (!path.startsWith("/")) path = "/" + path;
  const props = cleanProps(data.props);
  const sid = typeof data.sid === "string" && ID_RE.test(data.sid) ? data.sid : "";
  // The event table lives in the D1 database bound as DB. Without that binding
  // the writer has nowhere to store the event and says so in the response.
  if (!env.DB) return json(503, { error: "storage_unavailable" }, env);
  const id = "evt_" + hex16();
  const occurredAt = new Date().toISOString();
  try {
    await env.DB.prepare(
      "INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)",
    )
      .bind(id, name, path, JSON.stringify(props), occurredAt, sid)
      .run();
  } catch (error) {
    console.error("events_insert_failed", error?.message ?? error);
    return json(503, { error: "storage_unavailable" }, env);
  }
  return json(200, { ok: true, id }, env);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function handleContact(request, env) {
  if (request.method !== "POST") return json(405, { error: "method_not_allowed" }, env);
  if (rateLimited(request, 20)) return json(429, { error: "rate_limited" }, env);
  const body = await readJson(request);
  if (body.error) return json(400, { error: body.error }, env);
  const data = body.value;
  const email = typeof data.email === "string" ? data.email.trim().slice(0, 254) : "";
  const message = typeof data.message === "string" ? data.message.trim().slice(0, 8000) : "";
  const name = typeof data.name === "string" ? data.name.trim().slice(0, 200) : "";
  if (!email || !EMAIL_RE.test(email)) return json(400, { error: "invalid_email" }, env);
  if (message.length < 2) return json(400, { error: "invalid_message" }, env);
  const payload = { name, email, message };
  for (const [key, value] of Object.entries(data)) {
    if (key === "name" || key === "email" || key === "message" || key === "path") continue;
    if (typeof value === "string") payload[key] = value.slice(0, 500);
    else if (typeof value === "number" || typeof value === "boolean") payload[key] = value;
  }
  let path = typeof data.path === "string" && data.path.startsWith("/") ? data.path.split("?")[0].slice(0, 256) : "";
  if (!path) {
    try {
      const ref = request.headers.get("Referer");
      path = ref ? new URL(ref).pathname.slice(0, 256) : "/contact/";
    } catch {
      path = "/contact/";
    }
  }
  // Contact messages share the same D1 binding; report missing storage plainly.
  if (!env.DB) return json(503, { error: "storage_unavailable" }, env);
  const id = "msg_" + hex16();
  const createdAt = new Date().toISOString();
  try {
    await env.DB.prepare(
      "INSERT INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?, ?, ?, ?)",
    )
      .bind(id, path, JSON.stringify(payload), createdAt)
      .run();
  } catch (error) {
    console.error("contact_insert_failed", error?.message ?? error);
    return json(503, { error: "storage_unavailable" }, env);
  }
  return json(200, { ok: true, id }, env);
}

function paymentKeyState(env) {
  const live = env.STRIPE_SECRET_KEY || env.PAYMENT_LIVE_KEY || env.PAYMENT_SECRET_KEY || "";
  const test = env.STRIPE_TEST_SECRET_KEY || env.PAYMENT_TEST_KEY || "";
  const key = live || test;
  const keysBound = Boolean(key);
  const mode = /^(sk|rk)_live_/.test(String(key)) || (live && !test) ? "live" : "test";
  return { keysBound, mode };
}

function handlePayStatus(request, env) {
  if (request.method !== "GET" && request.method !== "HEAD") return json(405, { error: "method_not_allowed" }, env);
  const { keysBound, mode } = paymentKeyState(env);
  return json(
    200,
    {
      ready: keysBound,
      keysBound,
      mode: keysBound ? mode : "test",
      project: String(env.SHIPSITE_PROJECT_ID || ""),
      products: [],
      salesPaused: true,
    },
    env,
  );
}

// The free tier's real limits and the paid plans' limits from the pricing contract.
// Sales are paused on this free-first launch; this read-only endpoint still answers
// with the site's plan limits so a visitor's tier is never null.
function handlePayPlan(request, env) {
  if (request.method !== "GET" && request.method !== "HEAD") return json(405, { error: "method_not_allowed" }, env);
  return json(
    200,
    {
      signedIn: false,
      tier: "free",
      limits: { filesPerBatch: 50, maxFileMb: 50, batchesPerDay: 5, historyDays: 0 },
      plans: [
        { id: "pro", name: "Pro", limits: { filesPerBatch: 200, maxFileMb: 200, batchesPerDay: 100, historyDays: 90 } },
        { id: "studio", name: "Studio", limits: { filesPerBatch: 1000, maxFileMb: 500, batchesPerDay: 0, historyDays: 365 } },
      ],
    },
    env,
  );
}

async function notFoundHtml(request, env) {
  const headers = baseHeaders(env, "text/html; charset=utf-8");
  try {
    const assetUrl = new URL("/404.html", request.url);
    const asset = await env.ASSETS.fetch(new Request(assetUrl.toString(), { method: "GET" }));
    if (asset.ok) {
      const body = await asset.text();
      return new Response(body, { status: 404, headers });
    }
  } catch {
    /* fall through to the plain page */
  }
  const body =
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Page not found | Print Batch Check</title></head>' +
    '<body style="font-family:system-ui,sans-serif;background:#F0F1EE;color:#15171A;margin:0;padding:48px 24px"><main style="max-width:560px;margin:0 auto">' +
    '<h1 style="font-size:32px;margin:0 0 12px">Page not found</h1><p style="font-size:17px;line-height:1.6;margin:0 0 20px">This address is not part of Print Batch Check.</p>' +
    '<p><a href="/" style="color:#C4146B;font-weight:600">Back to the PDF checker</a></p></main></body></html>';
  return new Response(body, { status: 404, headers });
}

export async function handleApi(request, env, ctx) {
  let pathname;
  try {
    pathname = new URL(request.url).pathname;
  } catch {
    return null;
  }
  if (!pathname.startsWith("/api/")) return null;

  if (pathname === "/api/_site/events") return handleEvents(request, env);
  if (pathname === "/api/_site/contact" || pathname === "/api/contact") return handleContact(request, env);
  if (pathname === "/api/pay/status") return handlePayStatus(request, env);
  if (pathname === "/api/pay/plan") return handlePayPlan(request, env);

  // Checkout, portal and webhook are not served on a free-first launch that sells nothing.
  return notFoundHtml(request, env);
}
