# Database

Engine: **PostgreSQL 15 or newer** (Neon or Supabase). The tables are in `Schema.md`, the rules between them in `Data-model.md`, access rules in `RLS-policies.md`.

## Principles
1. The database is the last line of defence. Constraints (`NOT NULL`, `CHECK`, foreign keys, unique indexes) say what is allowed, even if the API has a bug.
2. Never store images in the database. Store the URL.
3. Never store a plain password. Store a hash made by the API (Argon2id preferred, bcrypt acceptable).
4. Timestamps are `TIMESTAMPTZ`, stored in UTC.
5. Every list is paginated, and every list query has an index that matches its filter and sort.

## Connections
- The API connects as `cs_app`, a role with only the permissions it needs. Migrations run as `cs_owner`. See `RLS-policies.md`.
- Use the provider's **pooled** connection string (PgBouncer) for the API. Use the direct string for migrations.
- Set a statement timeout (for example 5 seconds) on the `cs_app` role so one slow query cannot hold everything up.

## Indexes (and what each is for)
| Index | Serves |
|---|---|
| `artworks (created_at DESC, id DESC)` | Discover, newest first, and the wall's pages |
| `artworks (user_id, created_at DESC)` | An artist's page, "More from this artist", the feed |
| `artworks (category, created_at DESC)` | Category filter, "Similar pieces" |
| GIN trigram on `artworks.title` and `users.name` | Search by title or artist |
| `likes (artwork_id)` | Counting and listing likes |
| `comments (artwork_id, created_at)` | Notes on an artwork |
| `follows (followee_id)` | Follower lists and counts |
| `reports (status, created_at)` | The admin queue |
| unique partial on `reports` | Stops duplicate open reports (gives the 409) |
| `sessions (token_hash)` | Checking a request's token |

Check any new query with `EXPLAIN (ANALYZE, BUFFERS)` on realistic data (tens of thousands of artworks) before shipping.

## Counters
`likes_count` and `comments_count` live on `artworks` and are kept correct by triggers (in `Schema.sql`). `views_count` is incremented by the API; do not increment it on every request from the same visitor in the same minute, or the number means nothing.

## Pagination
Offset pagination (`page`, `per_page`) is what the front end sends. It is fine to a few thousand pages. If the wall needs to scroll through very large sets, add keyset pagination (`WHERE (created_at, id) < (:t, :id)`) behind the same endpoint.

## Search
`GET /artworks/search?q=&category=`: use `ILIKE` with the trigram indexes. Escape `%` and `_` in the user's text. If search outgrows this, move to Postgres full-text search before adding another system.

## Backups and recovery
- Turn on point-in-time recovery (Neon and Supabase paid tiers offer it). Free tiers have limited history; check before launch.
- Take a manual dump before every production migration.
- **Practise a restore** into a new database once before launch. A backup you have not restored is a hope.

## Deleting accounts
`DELETE /users/:id` removes the person's artwork, notes, likes, follows and saved items (`ON DELETE CASCADE`), deletes their image files from storage (a background job), and revokes their sessions. Report rows about them stay, without personal data, until resolved. Keep this in step with the privacy policy.

## Capacity notes
At a few hundred thousand artworks, the database is not the first thing to strain. Image delivery and the API are. Keep an eye on connection counts and slow queries.
