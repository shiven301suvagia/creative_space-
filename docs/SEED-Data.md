# Seed data

## Two different things
1. **Demo data:** what the front end uses now, built into `js/api.js`. It lives in the browser and has nothing to do with the database.
2. **Development seed:** the same shape of data, loaded into a **development or staging** PostgreSQL database so the real API can be tested with something to look at.

**Never seed demo accounts into production.** Demo passwords are public (they are in the README).

## What the demo data contains
- **10 people:** one admin, one banned member (to test the 403 path), eight ordinary artists with short bios.
- **20 artworks** spread over the 7 categories and the eight artists, posted over the last 20 days, so "newest first" and the 14-day chart have something to show.
- **Likes:** people like each other's earlier pieces (about a third of the possible pairs), dated across the past two weeks. Like counts are computed from these.
- **4 notes** on different pieces.
- **6 follows**, including mutual ones, so the dashboard feed and follower counts work.
- **A few reports** (open and resolved) for the admin pages.
- Everyone starts with the default avatar.
Logins are listed in `README.md`.

## Rules for the dev seed
- Runs only when `APP_ENV` is `development` or `staging`. The script must refuse to run otherwise.
- Passwords are hashed by the same function the API uses, so login works. Use one throwaway password for all dev accounts, read from an environment variable, not typed into the script.
- Counters are not inserted by hand. Insert likes and notes and let the triggers (`Schema.md`) compute them.
- Consent and rights are filled in (`consented_at`, `rights_confirmed_at`), because the columns are `NOT NULL`.
- Images: point `image_url` at real files in the development storage bucket (or the `assets/artworks/*.svg` files served locally).
- Safe to run twice: use `ON CONFLICT DO NOTHING`, or start from an empty database.

## Sample SQL (shape only)
```sql
-- Hash made by the API's own function, passed in as a bound parameter.
INSERT INTO users (name, email, password_hash, bio, is_admin, is_banned, consented_at, consent_version)
VALUES
  ('Maya',  'maya@example.com',  :dev_hash, 'Paper, ink, patience.', false, false, now(), '2026-12-24'),
  ('Ada',   'ada@example.com',   :dev_hash, 'Lines and light.',      false, false, now(), '2026-12-24'),
  ('June',  'june@example.com',  :dev_hash, 'Night photographer.',   false, true,  now(), '2026-12-24')
ON CONFLICT (email) DO NOTHING;

INSERT INTO artworks (user_id, title, description, image_url, width, height, category, rights_confirmed_at, created_at)
SELECT u.id, 'Still life on the desk', 'A small study, still warm from the desk.',
       'assets/artworks/still-life-on-the-desk.svg', 800, 1000, 'painting', now(), now() - interval '3 days'
FROM users u WHERE u.email = 'maya@example.com';

INSERT INTO likes (user_id, artwork_id, created_at)
SELECT u.id, a.id, now() - interval '2 days'
FROM users u, artworks a
WHERE u.email = 'ada@example.com' AND a.title = 'Still life on the desk';   -- likes_count becomes 1 by trigger
```

## Python seed script outline (`scripts/seed.py`)
```python
import os, sys
from werkzeug.security import generate_password_hash
import psycopg

if os.environ.get("APP_ENV") not in ("development", "staging"):
    sys.exit("Refusing to seed: APP_ENV is not development or staging.")

dev_hash = generate_password_hash(os.environ["SEED_PASSWORD"])   # never hard-code it
with psycopg.connect(os.environ["DATABASE_URL_OWNER"]) as conn:  # owner role: bypasses RLS for seeding
    # insert users, then artworks, likes, comments, follows, reports (in that order)
    ...
```

## The real admin account
Do not seed it. Create it once with a command that asks for the password at the keyboard:
```
flask create-admin --email you@yourdomain.com
```
The command writes `is_admin = true` directly (using the owner connection), because the API and `cs_app` are deliberately unable to do it.

## Resetting
- Development: drop and rebuild from migrations, then seed.
- Staging: same, ideally from a Neon branch.
- Front-end demo (browser only): `CS.API.resetDemo()` in the console.
