# Row-level security (RLS)

RLS makes PostgreSQL itself refuse to show or change rows a person is not allowed to touch. It is a **second lock** behind the API's own checks, so one forgotten `if` in the API does not leak data.

## How it works here
- The Flask API is the only thing that talks to the database. For every request it opens a transaction and tells the database who is asking:
  ```sql
  SELECT set_config('app.user_id',  '42',    true);   -- true = this transaction only
  SELECT set_config('app.is_admin', 'false', true);
  ```
  The values come from the verified session on the server, never from the request body.
  For a logged-out visitor, set `app.user_id` to an **empty string** (`''`), not the text `None` and not a made-up number. Anything that is not a number makes the database raise an error.
- Policies read those values through two small functions, `app.current_user_id()` and `app.is_admin()`.
- The API connects as **`cs_app`**. It is not the table owner and does not have `BYPASSRLS`. The table owner (`cs_owner`, used only for migrations) **ignores RLS**, so never connect the API as the owner.
- Public (anonymous) visitors are also served by the API, with `app.user_id` empty. They get only what the "everyone" policies allow.

If you ever expose the database directly (for example Supabase's auto API), replace the two functions with `auth.uid()` and a role check. The policies stay the same.

## 1. Roles and base permissions
```sql
-- Created once, by hand. Never put the password in git.
-- CREATE ROLE cs_app LOGIN PASSWORD '<from secrets manager>' NOBYPASSRLS NOSUPERUSER NOCREATEDB NOCREATEROLE;

REVOKE ALL ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO cs_app;

GRANT SELECT, INSERT, DELETE ON users TO cs_app;
-- Only these user columns may be changed by the API. is_admin and is_banned cannot.
GRANT UPDATE (name, bio, avatar, password_hash, updated_at) ON users TO cs_app;

GRANT SELECT, INSERT, DELETE ON artworks TO cs_app;
GRANT UPDATE (title, description, category, updated_at) ON artworks TO cs_app;   -- counters change only through the trigger functions

GRANT SELECT, INSERT, DELETE ON likes, follows, saved TO cs_app;
GRANT SELECT, INSERT, DELETE ON comments TO cs_app;
GRANT SELECT, INSERT ON reports TO cs_app;
GRANT UPDATE (status, resolved_at, resolved_by) ON reports TO cs_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON sessions TO cs_app;
GRANT SELECT, INSERT, DELETE ON login_attempts TO cs_app;
GRANT SELECT, INSERT ON audit_log TO cs_app;
```
Identity columns need no extra sequence permission to insert. If your host disagrees, add `GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO cs_app;`.

## 2. Helper functions
```sql
CREATE SCHEMA IF NOT EXISTS app;
GRANT USAGE ON SCHEMA app TO cs_app;

CREATE OR REPLACE FUNCTION app.current_user_id() RETURNS bigint
LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('app.user_id', true), '')::bigint
$$;

CREATE OR REPLACE FUNCTION app.is_admin() RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT COALESCE(NULLIF(current_setting('app.is_admin', true), '')::boolean, false)
$$;

-- Login must find a user by email before we know who they are, and must see banned users (to answer 403).
CREATE OR REPLACE FUNCTION app.find_user_for_login(p_email citext)
RETURNS SETOF users
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT * FROM users WHERE email = p_email
$$;

-- Only admins may ban or unban.
CREATE OR REPLACE FUNCTION app.set_banned(p_user_id bigint, p_banned boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT app.is_admin() THEN
    RAISE EXCEPTION 'admin only' USING ERRCODE = '42501';
  END IF;
  UPDATE users SET is_banned = p_banned WHERE id = p_user_id AND NOT is_admin;
  INSERT INTO audit_log (admin_id, action, target_type, target_id)
    VALUES (app.current_user_id(), CASE WHEN p_banned THEN 'ban_user' ELSE 'unban_user' END, 'user', p_user_id);
END
$$;

REVOKE ALL ON FUNCTION app.find_user_for_login(citext), app.set_banned(bigint, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.find_user_for_login(citext), app.set_banned(bigint, boolean), app.current_user_id(), app.is_admin() TO cs_app;
GRANT EXECUTE ON FUNCTION increment_views(bigint) TO cs_app;
```

## 3. Turn RLS on for every table
```sql
ALTER TABLE users          ENABLE ROW LEVEL SECURITY;
ALTER TABLE artworks       ENABLE ROW LEVEL SECURITY;
ALTER TABLE likes          ENABLE ROW LEVEL SECURITY;
ALTER TABLE comments       ENABLE ROW LEVEL SECURITY;
ALTER TABLE follows        ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved          ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports        ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions       ENABLE ROW LEVEL SECURITY;
ALTER TABLE login_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log      ENABLE ROW LEVEL SECURITY;
```
With RLS on and no matching policy, the answer is **no rows**. That is the safe default.

## 4. Policies
```sql
-- USERS: everyone sees people who are not banned; you see yourself; admins see all.
CREATE POLICY users_select ON users FOR SELECT TO cs_app
  USING (NOT is_banned OR id = app.current_user_id() OR app.is_admin());
-- Sign-up: a new row can never start as admin or banned.
CREATE POLICY users_insert ON users FOR INSERT TO cs_app
  WITH CHECK (is_admin = false AND is_banned = false);
CREATE POLICY users_update ON users FOR UPDATE TO cs_app
  USING (id = app.current_user_id() OR app.is_admin())
  WITH CHECK (id = app.current_user_id() OR app.is_admin());
CREATE POLICY users_delete ON users FOR DELETE TO cs_app
  USING (id = app.current_user_id() OR app.is_admin());

-- ARTWORKS: visible unless the artist is banned; you always see your own; admins see all.
CREATE POLICY artworks_select ON artworks FOR SELECT TO cs_app
  USING (user_id = app.current_user_id() OR app.is_admin()
         OR EXISTS (SELECT 1 FROM users u WHERE u.id = artworks.user_id AND NOT u.is_banned));
CREATE POLICY artworks_insert ON artworks FOR INSERT TO cs_app
  WITH CHECK (user_id = app.current_user_id()
              AND NOT EXISTS (SELECT 1 FROM users u WHERE u.id = app.current_user_id() AND u.is_banned));
CREATE POLICY artworks_update ON artworks FOR UPDATE TO cs_app
  USING (user_id = app.current_user_id() OR app.is_admin())
  WITH CHECK (user_id = app.current_user_id() OR app.is_admin());
CREATE POLICY artworks_delete ON artworks FOR DELETE TO cs_app
  USING (user_id = app.current_user_id() OR app.is_admin());

-- LIKES: counts are public; you only create or remove your own like, on artwork you can see.
CREATE POLICY likes_select ON likes FOR SELECT TO cs_app USING (true);
CREATE POLICY likes_insert ON likes FOR INSERT TO cs_app
  WITH CHECK (user_id = app.current_user_id() AND EXISTS (SELECT 1 FROM artworks a WHERE a.id = likes.artwork_id));
CREATE POLICY likes_delete ON likes FOR DELETE TO cs_app USING (user_id = app.current_user_id());

-- COMMENTS (notes): readable on visible artwork; you write as yourself; author or admin deletes.
CREATE POLICY comments_select ON comments FOR SELECT TO cs_app
  USING (EXISTS (SELECT 1 FROM artworks a WHERE a.id = comments.artwork_id));
CREATE POLICY comments_insert ON comments FOR INSERT TO cs_app
  WITH CHECK (user_id = app.current_user_id()
              AND EXISTS (SELECT 1 FROM artworks a WHERE a.id = comments.artwork_id)
              AND NOT EXISTS (SELECT 1 FROM users u WHERE u.id = app.current_user_id() AND u.is_banned));
CREATE POLICY comments_delete ON comments FOR DELETE TO cs_app
  USING (user_id = app.current_user_id() OR app.is_admin());

-- FOLLOWS: public; you only follow or unfollow as yourself.
CREATE POLICY follows_select ON follows FOR SELECT TO cs_app USING (true);
CREATE POLICY follows_insert ON follows FOR INSERT TO cs_app WITH CHECK (follower_id = app.current_user_id());
CREATE POLICY follows_delete ON follows FOR DELETE TO cs_app USING (follower_id = app.current_user_id());

-- SAVED: private. Only the owner can see or change their list.
CREATE POLICY saved_select ON saved FOR SELECT TO cs_app USING (user_id = app.current_user_id());
CREATE POLICY saved_insert ON saved FOR INSERT TO cs_app WITH CHECK (user_id = app.current_user_id());
CREATE POLICY saved_delete ON saved FOR DELETE TO cs_app USING (user_id = app.current_user_id());

-- REPORTS: you see your own; admins see and resolve all.
CREATE POLICY reports_select ON reports FOR SELECT TO cs_app
  USING (reporter_id = app.current_user_id() OR app.is_admin());
CREATE POLICY reports_insert ON reports FOR INSERT TO cs_app
  WITH CHECK (reporter_id = app.current_user_id() AND status = 'open');
CREATE POLICY reports_update ON reports FOR UPDATE TO cs_app
  USING (app.is_admin()) WITH CHECK (app.is_admin());

-- AUDIT LOG: admins only.
CREATE POLICY audit_select ON audit_log FOR SELECT TO cs_app USING (app.is_admin());
CREATE POLICY audit_insert ON audit_log FOR INSERT TO cs_app WITH CHECK (app.is_admin());

-- INTERNAL TABLES: the API reads sessions and login attempts before it knows who is asking,
-- so the policy cannot depend on a user. Access is limited to the cs_app role by grants,
-- and no other role has any permission on these tables.
CREATE POLICY sessions_all ON sessions FOR ALL TO cs_app USING (true) WITH CHECK (true);
CREATE POLICY login_attempts_all ON login_attempts FOR ALL TO cs_app USING (true) WITH CHECK (true);
```

## What RLS does not do
- It hides **rows**, not **columns**. The API must never return `email` or `password_hash` to other people. Build responses from explicit field lists (serializers), never `SELECT *` straight into JSON.
- It does not replace validation, rate limiting or ownership checks in the API.
- It does not protect you if the API connects as the owner or a superuser.

## Test it (do this before launch)
Run as `cs_app`, pretending to be user 2, and try to break in:
```sql
BEGIN;
SELECT set_config('app.user_id', '2', true);
SELECT set_config('app.is_admin', 'false', true);

SELECT count(*) FROM saved WHERE user_id <> 2;                          -- expect 0
UPDATE artworks SET title = 'hacked' WHERE user_id <> 2;                -- expect UPDATE 0
DELETE FROM comments WHERE user_id <> 2;                                -- expect DELETE 0
INSERT INTO likes (user_id, artwork_id) VALUES (3, 1);                  -- expect an RLS error
UPDATE users SET is_admin = true WHERE id = 2;                          -- expect a permission error
SELECT count(*) FROM reports;                                           -- expect only your own
SELECT app.set_banned(3, true);                                         -- expect "admin only"
ROLLBACK;
```
Repeat for a banned user, an anonymous visitor (empty `app.user_id`), and an admin. Put these checks in the automated test suite so a future migration cannot quietly remove a policy.
