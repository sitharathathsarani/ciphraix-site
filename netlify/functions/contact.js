// POST /.netlify/functions/contact
const crypto = require("crypto");

// --- Supabase REST helpers (no supabase-js, so no WebSocket/Node-version issues) ---
const sbUrl = () => (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
function sbHeaders(extra) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  const h = { apikey: key, "Content-Type": "application/json", ...(extra || {}) };
  if (key.startsWith("eyJ")) h.Authorization = "Bearer " + key; // legacy JWT keys only
  return h;
}
async function sbCount(table, filters) {
  const res = await fetch(`${sbUrl()}/rest/v1/${table}?select=id&${filters}`, {
    method: "HEAD",
    headers: sbHeaders({ Prefer: "count=exact" }),
  });
  if (!res.ok) { console.error("Supabase count error:", res.status); return 0; }
  const total = parseInt((res.headers.get("content-range") || "").split("/")[1], 10);
  return Number.isNaN(total) ? 0 : total;
}
async function sbInsert(table, rows) {
  const res = await fetch(`${sbUrl()}/rest/v1/${table}`, {
    method: "POST",
    headers: sbHeaders({ Prefer: "return=minimal" }),
    body: JSON.stringify(rows),
  });
  if (!res.ok) return { ok: false, status: res.status, text: await res.text() };
  return { ok: true };
}

const json = (statusCode, body) => ({
  statusCode,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});


const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Email notification via Resend. Never throws: a failed email must not fail the form.
async function notifyOwner({ name, email, message }) {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.NOTIFY_EMAIL;
  const from = process.env.FROM_EMAIL;
  if (!key || !to || !from) return; // notifications not configured yet
  const safeName = name.replace(/[\r\n\t]+/g, " ").slice(0, 60);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 5000);
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: ctrl.signal,
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: email, // hit Reply in your inbox and it goes to the lead
        subject: "New enquiry from " + safeName,
        text: "Name: " + name + "\nEmail: " + email + "\n\n" + message,
        html: "<p><b>Name:</b> " + esc(name) + "<br><b>Email:</b> " + esc(email) +
              "</p><p style=\"white-space:pre-wrap\">" + esc(message) + "</p>",
      }),
    });
    if (!res.ok) console.error("Resend error:", res.status, await res.text());
  } catch (err) {
    console.error("Resend request failed:", err.message);
  } finally {
    clearTimeout(timer);
  }
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return json(405, { error: "Method not allowed" });

  let data;
  try { data = JSON.parse(event.body || "{}"); }
  catch { return json(400, { error: "Invalid request" }); }

  // Honeypot: bots fill this hidden field, humans don't. Pretend success.
  if (data.website) return json(200, { ok: true });

  const name = String(data.name || "").trim();
  const email = String(data.email || "").trim().toLowerCase();
  const message = String(data.message || "").trim();

  if (!name || name.length > 100) return json(400, { error: "Please enter your name." });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 200)
    return json(400, { error: "Please enter a valid email." });
  if (message.length < 5 || message.length > 5000)
    return json(400, { error: "Message must be 5 to 5000 characters." });

  // Simple rate limit: max 3 messages per IP per 10 minutes
  const ip = (event.headers["x-nf-client-connection-ip"] ||
              event.headers["x-forwarded-for"] || "unknown").split(",")[0].trim();
  const ip_hash = crypto.createHash("sha256")
    .update(ip + (process.env.IP_SALT || "ciphraix")).digest("hex");

  const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const count = await sbCount("contact_messages", `ip_hash=eq.${ip_hash}&created_at=gte.${encodeURIComponent(since)}`);
  if (count >= 3) return json(429, { error: "Too many messages. Please try again later." });

  const ins = await sbInsert("contact_messages", { name, email, message, ip_hash });

  if (!ins.ok) {
    console.error("Supabase insert error:", ins.status, ins.text);
    return json(500, { error: "Something went wrong. Please email ciphraix@gmail.com." });
  }
  await notifyOwner({ name, email, message });
  return json(200, { ok: true });
};
