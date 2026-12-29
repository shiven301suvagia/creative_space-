# Code style

Keep it plain, readable, and the same everywhere.

## General
- One idea per file; one function does one job.
- Names say what a thing is. No clever abbreviations.
- Comments explain *why*, not *what*.
- Delete dead code. Do not leave commented-out blocks.
- No inline secrets, no hard-coded URLs except in `js/api.js` config.

## JavaScript (front end)
- Plain browser JavaScript, no build step, no framework.
- Written in the existing style: `var`, function declarations, and an IIFE per file: `(function (CS) { "use strict"; ... })(window.CS = window.CS || {});`.
- Shared code lives on `window.CS`. Do not add other globals.
- Page scripts start on `DOMContentLoaded` and read from `CS.Utils`, `CS.UI`, `CS.API`.
- Build DOM with `U.el(tag, attrs, children)`. Put user text in with `textContent`. **Never** put user text into `innerHTML`. `innerHTML` is only for fixed markup the code itself defines (icons).
- Do not use `alert`, `confirm` or `prompt`; use `UI.toast` and `UI.confirm`.
- No `localStorage` keys without the `cs.` prefix.
- Handle both outcomes of every API call: show a clear error, and always clear loading states.
- Do not add libraries without a reason, and check their licence.

## CSS
- Use the tokens (`var(--ink)`, `var(--sp-4)`, `var(--dur-2)`), not raw colours or pixel sizes where a token exists.
- Mobile first. Layouts use grid or flex; no fixed widths that break at 320 px.
- Class names are lowercase with BEM-style parts: `.print-card__title`, `.viewer__nav--prev`.
- **No inline `style=` attributes in HTML.** The Content-Security-Policy blocks them.
- Always give interactive elements `:hover`, `:focus-visible` and `:active` states.
- Wrap decorative motion so it turns off for `prefers-reduced-motion`.

## HTML
- Semantic elements first (`nav`, `main`, `section`, `button`, `a`). A link goes somewhere; a button does something.
- Every page: `lang`, a unique `<title>`, a `<meta name="description">`, one `<h1>`.
- Every `<img>` has an `alt`. Every field has a `<label>`.

## Python (back end)
- Python 3.11+, formatted with **Black**, linted with **Ruff**, typed where it helps.
- PEP 8 names: `snake_case` functions, `PascalCase` classes.
- Routes stay thin: validate, call a service function, return JSON in the contract's shape. Database access lives in one place, not scattered across routes.
- Parameterised queries only. No string-built SQL.
- Return errors as `{"success": false, "error": "...", "code": N}`. No tracebacks.

## SQL
- `snake_case`, plural table names (`users`, `artworks`), singular column names.
- Primary key `id`. Foreign keys `<table_singular>_id`. Timestamps `created_at`, `updated_at`.
- Every foreign key has an index (or is the leading part of a composite one).
- Name constraints and indexes so migrations can change them (`artworks_title_len`, `idx_artworks_created`).

## Git
- Small commits, present tense: "Add saved page", "Fix wall footer skip".
- One topic per branch; never commit `.env`, secrets, or large binaries.
- Do not edit the frozen API contract without updating `README.md`, `Architecture.md`, and `Data-model.md` in the same change.
