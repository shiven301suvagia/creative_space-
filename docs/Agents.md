# Instructions for AI coding assistants

Read this first, then `README.md`, then the document for the area you are touching.

## What this project is
Creative Space: a website where visual artists share work. Front end: plain HTML, CSS and vanilla JavaScript (no framework, no build). It runs on demo data in the browser. The back end (Flask + PostgreSQL) is planned and documented but not built.

## Run it
```
python serve.py        # serves localhost:8000, 404.html for unknown URLs
```
Demo logins: member `maya@example.com` / `Maya1234`; admin `admin@creativespace.art` / `Admin1234`. Reset demo data in the browser console: `CS.API.resetDemo()`.

## Where things are
- `js/api.js`: the API client and, at the bottom, the demo backend. Only `USE_MOCK` and `API_BASE` change when the real API arrives.
- `js/ui.js`: shared UI (`printCard`, `toast`, `confirm`, likes, saves).
- `js/engage.js`, `js/viewer.js`, `js/wall.js`: saving and celebrations, quick look, the 3D wall.
- `js/pages/*.js`: one script per page.
- `css/tokens.css`: all design values. `css/pages.css`, `components.css`, `motion.css`.
- `docs/`: these documents.

## Rules you must follow
1. **The API contract is frozen.** Do not rename endpoints or fields. If you must add one, say so, and update `README.md`, `Architecture.md`, `Data-model.md` and `Schema.md`.
2. Follow `Code_style.md`. In particular: no framework, no build step, no inline `style=` attributes (the CSP blocks them), no user text in `innerHTML`.
3. Use design tokens, not raw values (`Design_system.md`).
4. Keep everything accessible: keyboard, focus, labels, reduced motion (`Design_system.md`).
5. Never put secrets in the repository.
6. Never write real passwords, tokens or personal data into code, docs, or seed files.
7. The browser decides what to show; the server decides what is allowed. Never rely on front-end checks for security.
8. Do not weaken the Content-Security-Policy or `_headers` to make something work. Find another way, or ask.
9. Do not touch the legal pages' meaning without the owner's say. They are drafts under legal review.

## Before you say something is done
- Load the affected pages in a browser at desktop and 390 px width, in both themes.
- Check the browser console for errors.
- Tab through the new UI.
- Run the existing test scripts or checks listed in `Testing.md`.
- Say plainly what you tested and what you did not.

## When unsure
Ask. A short question is cheaper than a wrong assumption. Do not invent endpoints, fields, or legal text.
