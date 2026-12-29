# Design system

The source of truth for values is `css/tokens.css`. This document explains the intent.

## Principle
**A gallery.** Neutral walls, and the artists' work provides all the colour. The interface stays quiet so the art is the loudest thing on the page.

## Themes
- **Light ("white cube")** and **night ("dark room")**. Both carry a faint lime-wash plaster texture made in pure CSS (`--plaster`). It is deliberately subtle. Two numbers in `tokens.css` control its strength.
- The theme is set before first paint by `js/theme-boot.js` (stored choice, otherwise the system setting). Switching uses a circular reveal from the toggle button (View Transitions API, instant fallback).

## Colour
| Token | Light | Use |
|---|---|---|
| `--wall` / `--wall-2` / `--wall-3` | #F6F5F0 / #ECEAE3 / #FFFFFF | Page, subtle surface, cards |
| `--ink` / `--ink-soft` / `--ink-mute` | #15161A / #3B3C42 / #5E5E58 | Text, from strongest to quietest |
| `--line` | #D8D6CD | Borders |
| `--signal` | #D6361F (night #FF5A43) | The one accent: likes, the active mark, the ring cursor. Never a big fill |
| `--focus` | #1D3FD8 | Keyboard focus ring |
| `--danger`, `--success` | #B3261E, #1E6B3C | Errors, confirmations |

Rule: one signal colour, used sparingly. Text contrast must be at least WCAG AA (4.5:1 body, 3:1 large and UI).

## Type
- **Headlines:** Bricolage Grotesque. **Body:** Instrument Sans. Both are SIL Open Font Licence (free for commercial use).
- Currently loaded from Google Fonts. Plan: self-host them (privacy, speed) and remove the Google lines from the CSP and legal pages.
- Sizes use the `--fs-*` scale. Headlines use tight tracking (`--track-display`).

## Motion
- Interface motion is under 300 ms, with custom easings (`--ease`, `--ease-out`), set in tokens.
- Page changes fade and rise; the header holds still.
- Press feedback: small scale-down on `:active`.
- **Reduced motion is respected everywhere.** The 3D wall is not shown at all; Discover uses the grid. The ring cursor and celebration burst are off.

## Signature pieces
- **Print card:** a framed print (white mat, thin shadow) with title, artist, like, save, and a quick-look button.
- **Wall label:** artwork facts laid out like a museum label.
- **Ring cursor:** a matte red ring with a centre dot. Grows over links, shrinks on press, shows "Drag" on draggable prints. Disabled on touch and reduced motion.
- **Quick look viewer:** a `<dialog>` with the print on a mat, arrows, keyboard and swipe.
- **The wall (Discover):** prints swirl in on a spiral, settle onto a slanted 3D wall, and scroll endlessly. Page scroll drives it.
- **404:** a crooked empty frame on a wire with a wall label.

## Components
Buttons (`.btn--primary`, `--ghost`), chips, fields with inline errors, checkboxes (`.check`), toasts (`success`, `error`, `celebrate`), confirm dialog (`UI.confirm`, native `<dialog>`), tables inside labelled scroll regions, empty states, skeletons, pager, view toggle.

## Accessibility rules (not optional)
- Every control reachable and operable by keyboard; visible focus ring; "Skip to content" link.
- Every field has a label; errors are text, tied to the field, and set `aria-invalid`.
- Dialogs: focus moves in, Escape closes, focus returns.
- Images have meaningful `alt` where the page has information; decorative images have empty `alt`.
- Touch targets at least 44 by 44 px.
- No information by colour alone.
- Content must reflow at 320 px wide and work at 200% zoom.
- No inline `style=` attributes in HTML (the Content-Security-Policy blocks them). Set styles with classes, or from script through the style object.
