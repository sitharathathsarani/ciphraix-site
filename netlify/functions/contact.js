// POST /.netlify/functions/contact
const { createClient } = require("@supabase/supabase-js");
const crypto = require("crypto");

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

  const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false } }
  );

  // Simple rate limit: max 3 messages per IP per 10 minutes
  const ip = (event.headers["x-nf-client-connection-ip"] ||
              event.headers["x-forwarded-for"] || "unknown").split(",")[0].trim();
  const ip_hash = crypto.createHash("sha256")
    .update(ip + (process.env.IP_SALT || "ciphraix")).digest("hex");

  const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { count } = await supabase
    .from("contact_messages")
    .select("id", { count: "exact", head: true })
    .eq("ip_hash", ip_hash)
    .gte("created_at", since);
  if ((count || 0) >= 3) return json(429, { error: "Too many messages. Please try again later." });

  const { error } = await supabase
    .from("contact_messages")
    .insert({ name, email, message, ip_hash });

  if (error) {
    console.error("Supabase insert error:", error.message);
    return json(500, { error: "Something went wrong. Please email ciphraix@gmail.com." });
  }
  await notifyOwner({ name, email, message });
  return json(200, { ok: true });
};
