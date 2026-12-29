# Migrations

How the database changes over time, safely. Tooling: **Alembic** (through Flask-Migrate) with SQLAlchemy.

## Rules
1. **Never edit a migration that has run anywhere shared.** Write a new one.
2. Every migration has an `upgrade` and a working `downgrade`.
3. Take a backup (or a Neon branch) before running on production.
4. Run it on a copy first, with realistic data.
5. One purpose per migration, with a clear name: `0004_add_saved_table`.
6. Migrations run as `cs_owner`. The API runs as `cs_app` and cannot change the structure.
7. Roles and their passwords are created by hand (or by your host's tools), not in migrations, so passwords never enter git.

## Day-to-day commands
```
flask db migrate -m "add saved table"   # writes a draft. READ IT. Autogenerate misses triggers, policies and partial indexes
flask db upgrade                        # apply
flask db downgrade -1                   # undo the last one
flask db current                        # where this database is
```

## First migrations, in order
| # | Name | Contains |
|---|---|---|
| 0001 | `extensions_and_helpers` | `citext`, `pg_trgm`, `set_updated_at()` (`Schema.md` section 1) |
| 0002 | `core_tables` | users, artworks, likes, comments, follows, reports |
| 0003 | `support_tables` | saved, sessions, login_attempts, audit_log |
| 0004 | `indexes` | everything in `Schema.md` section 3 |
| 0005 | `triggers_and_functions` | `Schema.md` section 4 |
| 0006 | `roles_and_grants` | grants for `cs_app` (roles created beforehand) |
| 0007 | `row_level_security` | `RLS-policies.md` |

Autogenerate cannot write triggers, functions or policies. Put them in the migration as `op.execute("""...""")`, with the matching `DROP` in `downgrade`.

## Skeleton
```python
"""add saved table"""
from alembic import op

revision = "0003"
down_revision = "0002"

def upgrade():
    op.execute("""
        CREATE TABLE saved (
          user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
          artwork_id BIGINT NOT NULL REFERENCES artworks (id) ON DELETE CASCADE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          PRIMARY KEY (user_id, artwork_id)
        )
    """)

def downgrade():
    op.execute("DROP TABLE saved")
```

## Changing a live database without downtime ("expand and contract")
Never remove or rename something the running code still uses.
1. **Expand:** add the new column or table (nullable or with a default). Deploy a migration only.
2. **Deploy code** that writes to both and reads the new one.
3. **Backfill** old rows in small batches.
4. **Contract:** after the new code has run safely for a while, drop the old column in a later migration.

More rules for a busy database:
- Set `SET lock_timeout = '5s'` at the start of a migration, so it fails fast instead of blocking the site.
- Create indexes with `CREATE INDEX CONCURRENTLY` (inside `with op.get_context().autocommit_block():`).
- Add `NOT NULL` in two steps: add the column nullable with a default, backfill, then set `NOT NULL`.
- Add foreign keys as `NOT VALID`, then `VALIDATE CONSTRAINT` separately.

## Deploy order
1. Back up. 2. Run `flask db upgrade` against production. 3. Deploy the API. If a release fails, roll back the API first; roll back the database only if the migration caused it and has a tested `downgrade`.

## Local and CI
- Every developer builds a fresh database from migrations (never from a dump of production).
- CI creates an empty database, runs `upgrade`, runs the tests, then runs `downgrade base` and `upgrade` again to prove both directions work.
