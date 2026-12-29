# Schema (PostgreSQL 15+)

Run in this order. Names, columns and limits match `Data-model.md` and the front end. Created by the owner role (`cs_owner`) through migrations (`Migration.md`). Row-level security is in `RLS-policies.md`.

## 1. Extensions and helpers
```sql
CREATE EXTENSION IF NOT EXISTS citext;   -- case-insensitive email
CREATE EXTENSION IF NOT EXISTS pg_trgm;  -- fast search by title or name

CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END
$$;
```

## 2. Tables
```sql
CREATE TABLE users (
  id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name             VARCHAR(60)  NOT NULL,
  email            CITEXT       NOT NULL,
  password_hash    TEXT         NOT NULL,
  avatar           TEXT,
  bio              VARCHAR(300) NOT NULL DEFAULT '',
  is_admin         BOOLEAN      NOT NULL DEFAULT FALSE,
  is_banned        BOOLEAN      NOT NULL DEFAULT FALSE,
  consented_at     TIMESTAMPTZ  NOT NULL,
  consent_version  TEXT         NOT NULL,
  created_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
  CONSTRAINT users_email_unique UNIQUE (email),
  CONSTRAINT users_name_len     CHECK (char_length(btrim(name)) >= 2),
  CONSTRAINT users_email_shape  CHECK (email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')
);

CREATE TABLE artworks (
  id                   BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id              BIGINT       NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  title                VARCHAR(120) NOT NULL,
  description          VARCHAR(1000) NOT NULL DEFAULT '',
  image_url            TEXT         NOT NULL,
  width                INTEGER      NOT NULL,
  height               INTEGER      NOT NULL,
  category             TEXT         NOT NULL,
  views_count          INTEGER      NOT NULL DEFAULT 0,
  likes_count          INTEGER      NOT NULL DEFAULT 0,
  comments_count       INTEGER      NOT NULL DEFAULT 0,
  rights_confirmed_at  TIMESTAMPTZ  NOT NULL,
  created_at           TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ  NOT NULL DEFAULT now(),
  CONSTRAINT artworks_title_len CHECK (char_length(btrim(title)) >= 1),
  CONSTRAINT artworks_size      CHECK (width > 0 AND height > 0),
  CONSTRAINT artworks_counts    CHECK (views_count >= 0 AND likes_count >= 0 AND comments_count >= 0),
  CONSTRAINT artworks_category  CHECK (category IN
    ('painting','illustration','photography','printmaking','digital','sketch','mixed'))
);

CREATE TABLE likes (
  user_id     BIGINT      NOT NULL REFERENCES users (id)    ON DELETE CASCADE,
  artwork_id  BIGINT      NOT NULL REFERENCES artworks (id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, artwork_id)
);

CREATE TABLE comments (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  artwork_id  BIGINT        NOT NULL REFERENCES artworks (id) ON DELETE CASCADE,
  user_id     BIGINT        NOT NULL REFERENCES users (id)    ON DELETE CASCADE,
  text        VARCHAR(1000) NOT NULL,
  created_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
  CONSTRAINT comments_text_len CHECK (char_length(btrim(text)) >= 1)
);

CREATE TABLE follows (
  follower_id  BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  followee_id  BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (follower_id, followee_id),
  CONSTRAINT follows_not_self CHECK (follower_id <> followee_id)
);

-- For the planned "Saved" endpoints (the front end keeps this in the browser today).
CREATE TABLE saved (
  user_id     BIGINT      NOT NULL REFERENCES users (id)    ON DELETE CASCADE,
  artwork_id  BIGINT      NOT NULL REFERENCES artworks (id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, artwork_id)
);

CREATE TABLE reports (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  reporter_id  BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  target_type  TEXT        NOT NULL,
  target_id    BIGINT      NOT NULL,       -- points at artworks, comments or users, so no foreign key
  reason       TEXT        NOT NULL,
  details      VARCHAR(1000),
  status       TEXT        NOT NULL DEFAULT 'open',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at  TIMESTAMPTZ,
  resolved_by  BIGINT      REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT reports_target_type CHECK (target_type IN ('artwork','comment','user')),
  CONSTRAINT reports_reason      CHECK (reason IN ('spam','nudity','harassment','copyright','other')),
  CONSTRAINT reports_status      CHECK (status IN ('open','resolved'))
);

CREATE TABLE sessions (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id       BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  token_hash    TEXT        NOT NULL,      -- SHA-256 of the token. Never store the token itself
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at    TIMESTAMPTZ NOT NULL,
  revoked_at    TIMESTAMPTZ,
  ip            INET,
  user_agent    TEXT,
  CONSTRAINT sessions_token_unique UNIQUE (token_hash)
);

CREATE TABLE login_attempts (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email         CITEXT      NOT NULL,
  ip            INET,
  succeeded     BOOLEAN     NOT NULL,
  attempted_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE audit_log (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  admin_id    BIGINT      REFERENCES users (id) ON DELETE SET NULL,
  action      TEXT        NOT NULL,        -- ban_user, unban_user, delete_artwork, resolve_report
  target_type TEXT        NOT NULL,
  target_id   BIGINT      NOT NULL,
  details     JSONB       NOT NULL DEFAULT '{}'::jsonb,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

## 3. Indexes
```sql
CREATE INDEX idx_artworks_created      ON artworks (created_at DESC, id DESC);
CREATE INDEX idx_artworks_user_created ON artworks (user_id, created_at DESC);
CREATE INDEX idx_artworks_cat_created  ON artworks (category, created_at DESC);
CREATE INDEX idx_artworks_title_trgm   ON artworks USING gin (title gin_trgm_ops);
CREATE INDEX idx_users_name_trgm       ON users    USING gin (name  gin_trgm_ops);

CREATE INDEX idx_likes_artwork         ON likes (artwork_id);
CREATE INDEX idx_likes_user_created    ON likes (user_id, created_at DESC);
CREATE INDEX idx_comments_artwork      ON comments (artwork_id, created_at);
CREATE INDEX idx_comments_user         ON comments (user_id);
CREATE INDEX idx_follows_followee      ON follows (followee_id);
CREATE INDEX idx_saved_artwork         ON saved (artwork_id);

CREATE INDEX idx_reports_status        ON reports (status, created_at DESC);
CREATE UNIQUE INDEX uq_reports_open    ON reports (reporter_id, target_type, target_id) WHERE status = 'open';

CREATE INDEX idx_sessions_user         ON sessions (user_id);
CREATE INDEX idx_sessions_expires      ON sessions (expires_at);
CREATE INDEX idx_login_email_time      ON login_attempts (email, attempted_at DESC);
CREATE INDEX idx_login_ip_time         ON login_attempts (ip, attempted_at DESC);
CREATE INDEX idx_audit_created         ON audit_log (created_at DESC);
```

## 4. Triggers (updated_at and counters)
Counter functions are `SECURITY DEFINER` so that they still work when row-level security stops the visitor from editing someone else's artwork row. They run as the owner role and touch only the counter column.
```sql
CREATE TRIGGER users_set_updated    BEFORE UPDATE ON users    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER artworks_set_updated BEFORE UPDATE ON artworks FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE OR REPLACE FUNCTION bump_likes_count() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE artworks SET likes_count = likes_count + 1 WHERE id = NEW.artwork_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE artworks SET likes_count = GREATEST(likes_count - 1, 0) WHERE id = OLD.artwork_id;
  END IF;
  RETURN NULL;
END
$$;
CREATE TRIGGER likes_count_trg AFTER INSERT OR DELETE ON likes
  FOR EACH ROW EXECUTE FUNCTION bump_likes_count();

CREATE OR REPLACE FUNCTION bump_comments_count() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE artworks SET comments_count = comments_count + 1 WHERE id = NEW.artwork_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE artworks SET comments_count = GREATEST(comments_count - 1, 0) WHERE id = OLD.artwork_id;
  END IF;
  RETURN NULL;
END
$$;
CREATE TRIGGER comments_count_trg AFTER INSERT OR DELETE ON comments
  FOR EACH ROW EXECUTE FUNCTION bump_comments_count();

CREATE OR REPLACE FUNCTION increment_views(p_artwork_id BIGINT) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE artworks SET views_count = views_count + 1 WHERE id = p_artwork_id;
$$;
```

## 5. Housekeeping (run on a schedule)
```sql
DELETE FROM sessions       WHERE expires_at < now() - interval '7 days' OR revoked_at < now() - interval '7 days';
DELETE FROM login_attempts WHERE attempted_at < now() - interval '30 days';
```

## Notes
- `rights_confirmed_at` and `consented_at` are the proof of the two checkboxes on the site.
- `reports.target_id` cannot have a foreign key (it points at three different tables). The API checks the target exists before creating the report.
- API field mapping: `users.avatar` is returned as `avatar`; counters are returned as stored.
- Run `EXPLAIN` on the list and search queries with realistic data before launch.
