# Creative Space: project documents

Put this `docs/` folder in the root of the project, next to `index.html` and `README.md`.

| File | What it is for |
|---|---|
| `PRD.md` | What we are building, for whom, and why |
| `Design_system.md` | Colours, type, motion, components, accessibility rules |
| `Architecture.md` | How the pieces fit: front end, API, database, hosting |
| `Database.md` | How the database is used, indexed, backed up and kept fast |
| `Security.md` | Threats, defences, and the pre-launch security checklist |
| `Code_style.md` | How code is written here (JavaScript, CSS, Python, SQL) |
| `Testing.md` | What is tested, how, and the launch checklist |
| `Agents.md` | Instructions for an AI coding assistant working in this repo |
| `Data-model.md` | The things in the system and the rules between them |
| `Schema.md` | The PostgreSQL tables, as SQL |
| `Migration.md` | How to change the database safely |
| `RLS-policies.md` | Row-level security: who may read or change which row |
| `SEED-Data.md` | The demo data, and how to seed a development database |

**Status.** The front end is finished and runs on demo data. The back end and database described here are **planned, not built**. The database documents (Database, Data-model, Schema, Migration, RLS-policies, SEED-Data) are drafts derived from the frozen API contract. Test them on a fresh database before trusting them.
