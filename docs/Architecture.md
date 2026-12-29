# Architecture

## Today
A static site: HTML, CSS and vanilla JavaScript. No framework, no build step. It talks to a mock API that lives inside `js/api.js` and stores demo data in the browser's `localStorage`.

```
Browser
  HTML pages  ->  js/ (utils, store, api, ui, engage, viewer, auth, app, motion, page scripts)
                      |
                      v
                  js/api.js  --(USE_MOCK = true)-->  demo backend in the browser
                      |
                (USE_MOCK = false)
                      v
                  Flask API (planned)  -->  PostgreSQL (planned)
                                       -->  image storage (planned)
```

## Front-end layout
```
index.html, discover.html, artwork.html, artist-profile.html, login.html, saved.html ...
admin/            admin pages (4)
css/              tokens, base, components, pages, motion
js/               shared code (one file per concern)
js/pages/         one script per page
assets/           images, decorative art, og-card.png
_headers          Cloudflare Pages security headers
```
- Shared code attaches to a single `window.CS` object (`CS.Utils`, `CS.Store`, `CS.API`, `CS.UI`, `CS.Auth`, `CS.Engage`, `CS.Viewer`, `CS.Wall`).
- Each page script runs on `DOMContentLoaded` and uses the shared pieces.
- Pages are plain HTML files so they are fast and indexable.

## The API contract (frozen)
Switching to the real API changes two values at the top of `js/api.js`: `USE_MOCK` and `API_BASE`. Then delete the "DEMO BACKEND" section.

- Success: `{"success": true, "data": {...}}`. Failure: `{"success": false, "error": "...", "code": 400}`.
- Lists: `data: {items, total, page, per_page, pages}`.
- Authentication: `Authorization: Bearer <token>`.
- The endpoint list is in `README.md`. Additions made in v4.1: `consent: true` on sign-up, `rights: "true"` on upload.

## Back end (planned)
- **Flask** app, one blueprint per area (auth, users, artworks, comments, reports, admin).
- **PostgreSQL** via SQLAlchemy and Alembic migrations (see `Migration.md`).
- **Sessions:** server-side session rows (`sessions` table) so logout and bans take effect at once. Token sent as a Bearer header today; move to an `HttpOnly; Secure; SameSite` cookie before launch (see `Security.md`).
- **Images:** uploaded to object storage (Cloudflare R2 or Supabase Storage), never stored in the database. The API returns a public URL. Resize on upload (a thumbnail and a display size) so pages stay light.
- **Email:** transactional email service for verification and password reset (not yet designed).
- **Moderation:** reports queue in the admin pages; bans set `users.is_banned`.

## Hosting (planned)
| Piece | Service | Notes |
|---|---|---|
| Static site | Cloudflare Pages | Uses `_headers`. Global CDN |
| API | Render (or similar) | Free tier sleeps; use a paid instance for launch |
| Database | Neon or Supabase Postgres | Use a pooled connection string |
| Images | Cloudflare R2 or Supabase Storage | Serve through the CDN |

CORS: the API must allow only the site's own origin. The page's Content-Security-Policy `connect-src` must list the API origin.

## Scaling and keeping it up
- **Database:** indexes in `Schema.md`; paginate everything; counters (`likes_count`, `comments_count`) are stored on the artwork so lists never count rows.
- **Caching:** cache public list endpoints for 30 to 60 seconds at the CDN or in memory; never cache anything with `Authorization`. Images are immutable (content-hashed filenames) with long cache lifetimes.
- **Load balancing:** run two or more API instances behind the host's load balancer. Keep the API stateless (sessions in the database), so any instance can serve any request.
- **Rate limiting:** per IP and per account, at the edge (Cloudflare rules) and in the API (see `Security.md`).
- **Load testing:** before launch, run the scripts in `Testing.md`.
- **Monitoring:** error tracking, uptime checks, slow-query log.

## The wall, technically
`js/wall.js` keeps only the rows near the screen in the page, using a tall scroll track and a sticky stage. It never needs more than about ten rows at a time, however far you scroll. It loops through the loaded artwork once real pages run out.
