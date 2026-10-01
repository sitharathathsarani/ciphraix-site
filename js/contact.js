(function () {
  const form = document.getElementById("contact-form");
  if (!form) return;
  const status = document.getElementById("form-status");
  const btn = form.querySelector("button[type=submit]");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    status.textContent = "Sending…";
    btn.disabled = true;
    const payload = Object.fromEntries(new FormData(form).entries());
    try {
      const res = await fetch("/.netlify/functions/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const out = await res.json().catch(() => ({}));
      if (res.ok) {
        status.textContent = "Thanks — we'll reply within 1–2 business days.";
        form.reset();
      } else {
        status.textContent = out.error || "Could not send. Please email ciphraix@gmail.com.";
      }
    } catch {
      status.textContent = "Network error. Please email ciphraix@gmail.com.";
    }
    btn.disabled = false;
  });
})();
