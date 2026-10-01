// Loads AFTER js/script.js. Replaces the canned-reply shell with the real assistant.
(function () {
  const oldForm = document.querySelector(".chat-panel-foot");
  const body = document.querySelector(".chat-panel-body");
  if (!oldForm || !body) return;

  // cloneNode drops the old canned-reply listeners from script.js
  const form = oldForm.cloneNode(true);
  oldForm.replaceWith(form);
  const input = form.querySelector("input");
  const btn = form.querySelector("button");
  input.maxLength = 1000;

  let sid;
  try {
    sid = sessionStorage.getItem("cx_sid");
    if (!sid) { sid = crypto.randomUUID(); sessionStorage.setItem("cx_sid", sid); }
  } catch { sid = crypto.randomUUID(); }

  const history = [];

  function add(text, who) {
    const p = document.createElement("p");
    p.textContent = text; // textContent = no HTML injection
    if (who === "user") { p.style.textAlign = "right"; p.style.opacity = "0.85"; }
    body.appendChild(p);
    body.scrollTop = body.scrollHeight;
    return p;
  }

  add("AI assistant — please don't share passwords or confidential data here.", "bot").style.fontSize = ".78rem";

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    input.value = "";
    add(text, "user");
    const typing = add("…", "bot");
    btn.disabled = true;
    try {
      const res = await fetch("/.netlify/functions/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, session_id: sid, history: history.slice(-8) }),
      });
      const out = await res.json().catch(() => ({}));
      if (res.ok && out.reply) {
        typing.textContent = out.reply;
        history.push({ role: "user", content: text }, { role: "assistant", content: out.reply });
      } else {
        typing.textContent = out.error || "Something went wrong. Please email ciphraix@gmail.com.";
      }
    } catch {
      typing.textContent = "Network error. Please email ciphraix@gmail.com.";
    }
    btn.disabled = false;
    body.scrollTop = body.scrollHeight;
  });
})();
