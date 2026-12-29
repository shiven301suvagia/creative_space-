# Security

Rule zero: **the browser decides what to show; the server decides what is allowed.** Every permission is checked again on the server.

## Pre-launch checklist
- [ ] Rate limiting on login, sign-up, password change, upload, comment, report, search
- [ ] API keys and secrets only on the server, in environment variables, never in git
- [ ] Row-level security enabled on every table (`RLS-policies.md`)
- [ ] `.env` is in `.gitignore`; a `.env.example` with fake values is committed
- [ ] All input validated and sanitised on the server
- [ ] No table is readable by the public role by default
- [ ] Every protected endpoint checks the session
- [ ] Admin endpoints check `is_admin` on the server, and are logged
- [ ] No stack traces or SQL errors in responses (log them privately)
- [ ] No debug mode, debug routes, or test accounts in production
- [ ] HTTPS everywhere, HSTS on
- [ ] Security headers deployed (`_headers`) and a Content-Security-Policy that matches the real API origin
- [ ] Dependencies scanned and pinned
- [ ] Backups tested

## Threats and defences
| Threat | Defence |
|---|---|
| Password guessing | Rate limit (5 failures in 15 minutes per account and per IP gives 429); generic "email or password is wrong" message; Argon2id hashing |
| Stolen session token | Today the token sits in `localStorage` (fine for the demo). **Before launch** move to an `HttpOnly; Secure; SameSite=Lax` cookie plus a CSRF token. Short idle timeout (30 min) and server-side revocation |
| Cross-site scripting | Pages write user text with `textContent`, never `innerHTML`. Content-Security-Policy blocks inline scripts and styles. Keep it that way: do not add `style="..."` attributes or inline `<script>` |
| SQL injection | Parameterised queries only (SQLAlchemy / bound parameters). Never build SQL by joining strings |
| Malicious uploads | Server checks type by content (not file name or the browser's claim), size (25 MB), and dimensions; re-encodes images (strips metadata and any hidden payload); random file names; stored outside the web server's code; served from a separate domain or bucket |
| Access to other people's data (IDOR) | Check ownership on every `PUT`/`DELETE`; RLS as a second layer |
| Admin takeover | Admin routes require `is_admin`; consider a second factor for admins; log all admin actions |
| Spam and abuse | Rate limits, reports, bans, an email-verification step |
| Account enumeration | Same response for "unknown email" and "wrong password"; sign-up and password-reset messages that do not reveal if an email exists |
| Clickjacking | `X-Frame-Options: DENY` and `frame-ancestors 'none'` |
| Open redirects | Only redirect to known paths. The login page's `next` value must be checked against a list |
| Dependency risk | Pin versions, scan in CI, update monthly. Third-party scripts only from the CSP list |

## Privacy and law (India)
- Sign-up stores proof of consent: `consented_at` and `consent_version`.
- Upload stores `rights_confirmed_at`.
- Collect only what is needed: name, email, password hash, optional bio and photo.
- Provide: access, correction, deletion (Settings), grievance contact, and a way to nominate.
- Breaches: have a written plan to inform users and the Data Protection Board of India as required.
- The Google Fonts request shares visitors' IP addresses with Google. Self-host the fonts.
- If analytics are ever added, add a consent banner first.
- Copyright: `copyright.html` explains the takedown route. Someone must own that inbox.

## Secrets
- `SECRET_KEY`, database URL, storage keys, email keys: environment variables set in the host's dashboard.
- Different values for development, staging, production.
- If a secret is ever committed, treat it as leaked: rotate it, do not just delete the file.

## Errors and logs
- To the browser: a short friendly message and a code.
- To the log: the full error, the request id, the user id. Never log passwords, tokens, or full email addresses.

## Security tools
Your checklist names three tools: **"strixs"** (security check), **"cloudflare_security audit"**, and **"mirofish"** (testing). I could not verify what these are or where they come from. Before running anything on the project, find the source, read what it does, and run it in a copy first. Well-known options for the same jobs: OWASP ZAP (baseline scan), `pip-audit` and `npm audit` (dependencies), `bandit` (Python), Cloudflare's WAF and rate-limiting rules, and `securityheaders.com` for headers.
