# Product requirements: Creative Space

## One line
A website where visual artists share their work, find each other, and connect through likes, notes and follows, with no ranking algorithm deciding who is seen.

## Who it is for
- **Artists** (painters, illustrators, photographers, printmakers, digital and mixed-media artists) who want somewhere calm to show work and get honest attention.
- **Viewers** who want to browse art and follow people whose work they like. Viewers may browse without an account.
- **The site owner / moderators** who need to remove harmful content and ban abusive accounts.

## Goals
1. Showing a piece of work takes under a minute.
2. A visitor who arrives with no account can browse and feel pulled to keep going.
3. Artists feel safe: their work is theirs, copyright complaints are handled, abuse is removable.
4. The site stays fast, readable and usable by keyboard and screen reader.

## Not goals (for now)
- Selling art, payments, or commissions.
- Direct messages.
- Video or audio uploads.
- A ranking or recommendation algorithm. Order is newest-first, or a random mix on the wall.
- A native mobile app.

## Features
| Feature | Status |
|---|---|
| Sign up, log in, log out, 30-minute idle timeout | Front end done (demo data) |
| Profile: name, bio, photo (cropped upload) | Front end done |
| Upload artwork (JPG/PNG/WebP, 25 MB), edit, delete | Front end done |
| Discover: endless 3D wall, plus grid with search and category filter | Front end done |
| Artwork page with like, save, share, notes, report | Front end done |
| Quick look viewer with next/previous | Front end done |
| Follow artists, dashboard with stats, 14-day likes chart, feed | Front end done |
| Saved collection | Front end done (browser only) |
| Admin: analytics, users (ban/unban), artwork removal, reports | Front end done |
| Legal pages, consent, accessibility statement, copyright takedown | Front end done (drafts) |
| Real back end, database, image storage, email | **Not built** |

## Key rules
- Members must be 18 or older (decision pending, see below).
- Users may only upload work they made or have permission to share.
- Everything public is: name, photo, bio, artwork, like counts, notes. Email is never public.
- Passwords: at least 8 characters, one capital letter, one number.
- Limits: name 2 to 60 characters, bio 300, title 120, description 1000, note 1000, image 25 MB.
- Categories: painting, illustration, photography, printmaking, digital, sketch, mixed.
- Report reasons: spam, nudity, harassment, copyright, other.

## Success measures (first three months)
- Share of visitors who open at least one quick look.
- Share of sign-ups who upload within seven days.
- Number of pieces saved per active member.
- Median time to handle a report (target: under 48 hours).
- Page load: Largest Contentful Paint under 2.5 s on a mid-range phone.

## Open decisions for the owner
1. Minimum age. The drafts say 18+, which avoids parental-consent duties under India's DPDP Act. Allowing under-18s needs verifiable parental consent.
2. Who moderates, and how fast.
3. Whether to require email verification at sign-up (recommended).
4. Whether to label AI-assisted work with a field (today it is a line in the guidelines and upload checkbox).
5. Domain name and the contact addresses in the legal pages.
