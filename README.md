# Creative Space (front end)

A friendly studio wall for visual artists. Plain HTML, CSS and JavaScript. No framework, no build step.

## What changed in v4 (stage 1)

Design direction: a gallery. Neutral walls, and the artists' work provides all the colour.

- **Look:** white-cube light theme and a dark-room night theme, both with a quiet plaster texture (pure CSS, see `--plaster` in `css/tokens.css`). Type is Bricolage Grotesque for headlines and Instrument Sans for everything else.
- **Theme switch:** a circular reveal that grows from the toggle button (View Transitions API, instant switch where unsupported or when reduced motion is on). `js/theme-boot.js` sets the theme before first paint, so there is no flash.
- **Page changes:** a short fade and rise between pages, with the header held still. A thin loading line appears only if a page takes longer than about 150 ms.
- **404 page:** redesigned. Artwork and profile pages that fail to load now go to it with the right message (`?reason=artwork|artist|error|missing`). Run `python serve.py` instead of `python -m http.server` to see it for unknown addresses locally. Cloudflare Pages serves `404.html` by itself.
- **Landing page:** rebuilt around one moment, a wall of real artwork you can drag. Removed: marquee, pinned scroll story, cursor ring, print tilt, time-of-day tint, SAGE.
- **Print cards:** every artwork card is now a gallery print (artwork on a mat, title, artist and a heart on the wall beneath). The like button now works on Discover, profiles and My artwork; before, only the home page handled it (`UI.bindLikes` in `js/ui.js`).
- **Discover:** category chips, a result count, filters kept in the address (`?q=ink&category=painting`), a clear-filters action, and a four-column grid.
- **Cursor:** on a mouse, the pointer is replaced by a glossy red ring with a centre dot (`initRing` in `js/motion.js`, styles at the end of `css/motion.css`). It grows over links, shrinks when pressed, says "Drag" over the home page prints, and the normal text cursor returns inside text fields. Touch screens and reduced-motion settings keep the normal pointer, and the real pointer is only hidden once the ring is confirmed running.
- **Confirmations:** deleting or banning now opens an in-page dialog (`UI.confirm` in `js/ui.js`) that starts on Cancel, instead of the browser's pop-up.
- **Forms:** a field's error clears as soon as it is fixed, and invalid fields are marked for screen readers.
- **Fixed on the way:** likes did nothing outside the home page; artist pages never showed their artwork; the dashboard chart was always empty (demo likes had no dates); the pop-up overlay only covered part of the screen; sitemap listed login-only pages.
- **Clean-up:** 7 MB of unused images removed (the site is about 600 KB), the manifest is now `manifest.webmanifest`, and `robots.txt` hides the login-only pages.
- **Also new:** show/hide password buttons, profile picture upload (cropped to a square and shrunk in the browser), and `serve.py`.

All 15 pages are redesigned: landing, 404, Discover, artwork, profile, artist, login, dashboard, upload, My artwork, settings and the four admin pages. 

## What changed in v4.1

**Trust and legal pages** (plain-language drafts, linked from every footer):
`privacy.html`, `terms.html`, `cookies.html`, `guidelines.html`, `copyright.html` (takedown and counter-notice), `accessibility.html`.
Sign-up now has a required consent checkbox (18+, terms, privacy). Upload has a required "I made this or have permission" checkbox.
Public pages have canonical and Open Graph / Twitter tags and a 1200x630 share image (`assets/og-card.png`). Private pages are `noindex`.

**Keeping people looking:**
- **Quick look** (`js/viewer.js`): any print opens large in place, with arrows, keyboard (Left/Right/Esc) and swipe. Like and Save work inside it.
- **Save** (`js/engage.js`): a bookmark on every print, a Saved page, saved artwork kept per user in the browser. Guest saves merge into the account on login.
- **Keep looking**: "More from this artist" and "Similar pieces" under every artwork. Share button (native share sheet, or copies the link).
- **From people you follow**: a feed on the dashboard.
- **First-time moments**: first like, first save, first upload, first follower. Each shows once.
- **The wall** (`js/wall.js`): Discover opens as an endless slanted 3D wall. Prints swirl in on a spiral and settle. It is driven by normal page scroll, and only about ten rows exist in the page at any time. Search and filters, "reduce motion" and the Grid button all give the plain grid. Choice is remembered (`cs.discover.view`).

### Back-end changes this adds (the API is otherwise unchanged)
- `POST /auth/signup` now also receives `consent: true`. Reject the request without it, and store the time of consent (the DPDP Act expects a record).
- `POST /artworks/upload` now also receives `rights: "true"`. Reject without it, and store it.
- Saved artwork is browser-only for now. When ready, add `GET /saved`, `POST /saved/<artwork_id>`, `DELETE /saved/<artwork_id>` and replace `CS.Engage.Saved` in `js/engage.js`.
- The wall's data comes from `GET /artworks?page=&per_page=24`. It loops through what it has once pages run out. The demo has 20 artworks, so some repeat on screen. With real data this goes away.
- Share previews for individual artwork pages (Open Graph) cannot be made by front-end code alone, because link crawlers do not run JavaScript. Have the server return `og:title`, `og:image` for `/artwork.html?id=`.

### Fill these in before launch
- Replace `creative-space.example` (robots.txt, sitemap.xml, canonical/og tags) with the real domain, and `hello@creative-space.example` in the legal pages.
- Placeholders in square brackets in the legal pages: grievance officer name and address, registered address, designated copyright contact, court city in the terms.
- **Have a lawyer read the six legal pages.** They are drafts written for how this site works today, not legal advice. In particular, decide the minimum age (the pages say 18 and over, which avoids parental-consent rules under the DPDP Act).
- Self-host the two Google Fonts (they send visitors' IP addresses to Google) and then remove the Google lines from the privacy and cookies pages, and from the CSP.
- If you add analytics, add a consent banner first and update the cookies page.

## Run it

```
python serve.py
```
Open http://localhost:8000. The project starts in **demo mode** with sample data saved in your browser.

| Demo account | Email | Password |
|---|---|---|
| Admin | admin@creativespace.art | Admin1234 |
| Artist | maya@example.com | Maya1234 |

Reset the demo data with `CS.API.resetDemo()` in the browser console, then reload.

## Connect the real back end

Open `js/api.js` and change two values at the top:

```js
CS.Config = { USE_MOCK: false, API_BASE: 'https://your-api.onrender.com/api' };
```
Then delete the "DEMO BACKEND" section at the bottom of `js/api.js`. If your API is not on `localhost:5000` or `*.onrender.com`, update `connect-src` in the Content-Security-Policy `<meta>` tag of every HTML file.

Responses: `{"success": true, "data": {...}}` or `{"success": false, "error": "Friendly message", "code": 400}`. Lists return `data: {items, total, page, per_page, pages}`. Send `Authorization: Bearer <token>` once logged in.

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/signup`, `POST /auth/login` (401 generic, 403 banned, 429 after 5 failures in 15 min), `POST /auth/logout` |
| Me | `GET /me/dashboard` |
| Users | `GET /users/:id`, `PUT /users/:id`, `PUT /users/:id/password`, `DELETE /users/:id`, `GET /users/:id/artworks`, `/followers`, `/following`, `POST`/`DELETE /users/:id/follow` |
| Artworks | `GET /artworks`, `GET /artworks/search`, `GET /artworks/:id`, `POST /artworks/upload` (JPG/PNG/WebP, 25 MB), `PUT`/`DELETE /artworks/:id` |
| Likes, comments | `POST`/`DELETE /artworks/:id/like`, `GET`/`POST /artworks/:id/comments`, `DELETE /comments/:id` |
| Reports | `POST /reports` (409 if already open) |
| Admin | `GET /admin/analytics`, `GET /admin/users`, `POST /admin/users/:id/ban` and `/unban`, `GET /admin/artworks`, `DELETE /admin/artworks/:id`, `GET /admin/reports`, `POST /admin/reports/:id/resolve` |

Database additions: `users.is_banned BOOLEAN DEFAULT FALSE`, and a `reports` table (`id, reporter_id, target_type, target_id, reason, status, created_at`).

**Always check permissions on the server.** The admin guard in the browser only decides what to show.

## How it feels

- **Page transitions:** cross-document View Transitions (`css/motion.css`). The header stays put while pages cross-fade. Older browsers get a simple fade-in.
- **Scroll:** words rise into the headline, prints reveal as they enter, a pinned three-step story on the landing page, a scroll progress bar.
- **Wall:** prints tilt toward the cursor, a light follows the pointer across the wall, a cursor ring labels art ("View", "Drag").
- **Studio light:** the page tint follows the visitor's local time (`initTimeOfDay` in `js/app.js`).
- **Reduced motion:** with `prefers-reduced-motion`, all of the above is switched off and the content is simply shown.

## Security notes

- Strict Content-Security-Policy on every page: no inline scripts, styles or event handlers; forms can only post to the same origin.
- User text is always inserted as text, never as HTML. Login and sign-up use `method="post"`. Sessions end after 30 minutes idle.
- `_headers` (Cloudflare Pages) sets headers a `<meta>` tag cannot: `X-Frame-Options`, `frame-ancestors`, HSTS, `nosniff`, `Referrer-Policy`, `Permissions-Policy`.
- The session token is kept in `localStorage`, which is fine behind this CSP for a demo. For production, have the back end set an `HttpOnly`, `Secure`, `SameSite` cookie instead.
- The demo backend stores passwords in plain text in the browser. It is for demos only: delete it before launch.
- Validate upload type, size and image contents on the server too. The browser checks are only for convenience.

## Before you launch

- Set `USE_MOCK: false` and delete the demo backend.
- Create `robots.txt` and `sitemap.xml` with your real domain.
- Replace the footer social links.
- Read the community guidelines (`CS.UI.guidelines` in `js/ui.js`) and edit the AI-tools line to match your policy.
- Add real Privacy and Terms pages (they need real legal text).
- Serve everything over HTTPS.
- The `assets/icons/` folder has four large unused PNGs (about 7 MB). Delete them if you do not need them.


## Before launch (front end)

- Replace `creative-space.example` in `robots.txt` and `sitemap.xml` with your real domain. Artwork and artist pages have no fixed address, so the back end should add them to the sitemap.
- The two fonts load from Google Fonts. To host them yourself, download Bricolage Grotesque and Instrument Sans (both SIL Open Font License, free for commercial use), add `@font-face` rules, and remove the Google link from each page.
- Replace the footer social links and the placeholder privacy and terms pages.
- Test in Safari, Firefox and on real phones. Testing so far used desktop Chromium and phone-sized layouts.
- Back end, database and deployment are still to do, and follow the contract above.
