# Ciphraix Global Security — website

Static HTML/CSS/JS site + Netlify Functions + Supabase (Postgres).

## Structure
- `*.html` — pages (index, services, process, about, pricing, contact, privacy, terms, 404)
- `css/style.css`, `js/script.js` (nav), `assets/` — design + images
- `js/contact.js` — contact form -> `/.netlify/functions/contact`
- `js/chat.js` — AI chat widget -> `/.netlify/functions/chat`
- `netlify/functions/contact.js` — validates, saves to Supabase, emails you via Resend
- `netlify/functions/chat.js` — Claude API assistant, logs chats to Supabase, rate limited
- `supabase/schema.sql`, `supabase/schema-2-chat.sql` — run once in Supabase SQL Editor
- `netlify.toml` — build + security headers

## Netlify environment variables
SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, IP_SALT, ANTHROPIC_API_KEY,
RESEND_API_KEY, NOTIFY_EMAIL, FROM_EMAIL

Never commit keys. Never put the service_role key in front-end code.

## Before going live
Replace YOURDOMAIN.tech in robots.txt and sitemap.xml.
