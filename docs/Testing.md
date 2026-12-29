# Testing

## What has been tested so far (front end)
Run in desktop Chromium with Playwright, plus phone-width layouts:
- All 22 pages load in light and night themes at 1280 and 390 px wide: no horizontal overflow, no script errors.
- Legal pages: one `h1`, six footer links, table-of-contents anchors work.
- Sign-up requires the consent box; upload requires the rights box; errors clear when fixed.
- Quick look: opens, next/previous, Escape closes, like and save sync back to the card.
- Saved page lists and un-saves; artwork page shows related art; dashboard feed.
- Discover wall: renders, grows while scrolling, keeps the page small, skip-to-footer works, grid switch, search switches to grid, reduced motion gives the grid, phone layout has no overflow.

**Not yet tested:** Safari, Firefox, real touch devices, real screen readers, the real fonts (the test sandbox blocks Google Fonts), and anything on the real back end.

## Levels
1. **Unit** (back end): validators, permission rules, serializers. `pytest`.
2. **API contract:** every endpoint returns the documented shape and status codes (401, 403, 404, 409, 429). Test with `pytest` and a test database.
3. **Database / RLS:** as user A, try to read or change user B's rows; it must fail (`RLS-policies.md`).
4. **End to end:** Playwright flows through the real site against a staging API.
5. **Accessibility:** automated (axe) plus the manual list below.
6. **Load:** see below.
7. **Security:** see `Security.md`.

## Already verified on a real database
The SQL in `Schema.md` and `RLS-policies.md` was run on PostgreSQL 16 in a scratch database. The schema, indexes, triggers, roles and policies all apply cleanly, and 25 behaviour checks pass: banned artists' work is hidden, nobody can edit or delete other people's rows, nobody can make themselves admin or sign up as one, only admins can ban (and it is audited), counters update under RLS, duplicate open reports are rejected, and the app role cannot create tables. Re-run them against your real host (Neon/Supabase), because managed databases differ in small ways such as which roles you may create.

## Back-end test cases that matter most
- Sign-up without `consent: true` is rejected. Upload without `rights` is rejected.
- Wrong password 5 times gives 429, and the lock expires.
- A banned user cannot log in (403) and an existing session stops working.
- A user cannot edit, delete, or comment as someone else.
- Non-admins get 403 on every `/admin/*` route.
- Upload: wrong type, renamed `.exe`, 26 MB file, zero-byte file, huge dimensions, all rejected.
- Duplicate open report returns 409.
- Deleting an account removes their data and files.
- Counters match reality after likes, unlikes, comments and deletes.

## Manual accessibility checklist
- [ ] Tab through every page: focus is visible, order makes sense, nothing is trapped.
- [ ] Every action works by keyboard (including quick look arrows and the wall's controls).
- [ ] Screen reader pass (NVDA on Windows, VoiceOver on Mac/iOS) on: sign-up, upload, artwork page, Discover.
- [ ] Browser zoom 200%, and a 320 px wide window: nothing is cut off.
- [ ] "Reduce motion" on: the wall and animations are off.
- [ ] Colour contrast checked in both themes.

## Browsers and devices
Latest Chrome, Edge, Firefox, Safari; iPhone Safari and Android Chrome. Test the 3D wall especially: tilted images must be sharp, and scrolling must not stutter.

## Load testing (before launch)
Use **k6** or **Locust** against staging, never production. Suggested mix: 70% `GET /artworks` (pages 1 to 10), 15% `GET /artworks/:id`, 10% search, 5% likes. Targets to agree: 200 concurrent users, p95 under 500 ms, error rate under 1%. Example k6 sketch:
```js
import http from "k6/http"; import { sleep } from "k6";
export const options = { stages: [{ duration: "2m", target: 200 }, { duration: "5m", target: 200 }, { duration: "1m", target: 0 }] };
export default function () {
  http.get(`${__ENV.API}/artworks?page=${1 + Math.floor(Math.random() * 10)}&per_page=24`);
  sleep(1);
}
```
Watch database connections, CPU, and slow queries during the run.

## After going live
- [ ] Google Search Console: verify the site and submit `sitemap.xml`
- [ ] Bing Webmaster Tools
- [ ] Check `robots.txt` is reachable and correct
- [ ] PageSpeed Insights on the home, Discover and an artwork page (mobile)
- [ ] Unique title and description on each public page
- [ ] Test sign-up, upload and the wall on real phones
- [ ] Share a link in WhatsApp and Instagram to check the preview card
- [ ] Analytics: only after a consent banner exists

## Tools named in your list
"mirofish" (testing) is in your checklist. I could not verify what it is, so check its source before using it. See the note in `Security.md`.
