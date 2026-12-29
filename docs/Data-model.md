# Data model

What exists in the system, what it is called in the API, and the rules between things. The exact tables are in `Schema.md`.

## Entities
```
User ──< Artwork ──< Comment
  │         │
  │         ├──< Like >── User
  │         └──< Saved >── User
  ├──< Follow >── User          (follower -> followee)
  ├──< Report  (about an artwork, a comment or a user)
  └──< Session
(internal: LoginAttempt, AuditLog)
```

## User
| API field | Meaning | Rules |
|---|---|---|
| `id` | Identifier | Never reused |
| `name` | Display name | 2 to 60 characters |
| `email` | Login and contact | Unique, not case sensitive. **Private**: only the owner and admins see it |
| `avatar` | Profile photo URL | Optional. Square JPEG, 256 px, 5 MB upload limit. Default picture if empty |
| `bio` | Short text | 0 to 300 characters |
| `is_admin` | Moderator flag | Set only by the owner of the site, never through the API |
| `is_banned` | Account blocked | Set by admins. Banned users cannot log in, and their work is hidden |
| `created_at` | Joined | |
| (not in API) `password_hash` | Argon2id/bcrypt hash | Never returned |
| (not in API) `consented_at`, `consent_version` | Proof of agreeing to terms and privacy | Required at sign-up |

Public profile response adds: `followers_count`, `following_count`, `artworks_count`, and (when logged in) `is_following`.

## Artwork
| API field | Meaning | Rules |
|---|---|---|
| `id`, `user_id` | Identifier, owner | Owner never changes |
| `title` | Name of the piece | 1 to 120 characters |
| `description` | Text | 0 to 1000 characters. Artists say here if AI tools were used |
| `image_url` | Where the image is | Set by the server after upload |
| `width`, `height` | Pixels | Set by the server |
| `category` | One of: painting, illustration, photography, printmaking, digital, sketch, mixed | |
| `views_count`, `likes_count`, `comments_count` | Counters | Stored on the row; changed only by the server |
| `created_at` | Posted | Used for "newest first" |
| (not in API) `rights_confirmed_at` | Proof the artist ticked "I made this or have permission" | Required at upload |
| `artist` | `{id, name, avatar}` | Added by the server in responses |
| `liked_by_me` | Boolean | Only when logged in |

Upload accepts JPG, PNG or WebP, up to 25 MB. The server re-encodes the image and creates smaller sizes.

## Comment (called "note" on the site)
`id`, `artwork_id`, `user_id`, `text` (1 to 1000 characters), `created_at`. Responses include the author's name and avatar.

## Like
`(user_id, artwork_id)` is unique. Liking twice is not an error: the API returns `{liked: true, likes_count}`.

## Follow
`(follower_id, followee_id)` is unique. You cannot follow yourself. Responses: `{is_following, followers_count}`.

## Saved (planned endpoints)
`(user_id, artwork_id)`, private to the person. Today stored in the browser (`cs.saved.<userId>`).

## Report
`id`, `reporter_id`, `target_type` (`artwork`, `comment`, `user`), `target_id`, `reason` (spam, nudity, harassment, copyright, other), optional `details`, `status` (`open` or `resolved`), `created_at`, `resolved_at`, `resolved_by`.
Only one open report per person per target (a second gives 409).

## Session
Server record of a login: hash of the token, who, when, last seen, expiry, revoked or not. A session ends after 30 minutes without activity, on logout, on ban, or on password change.

## Internal
- **LoginAttempt:** email, IP, success flag, time. Used for the 5-failures-in-15-minutes limit.
- **AuditLog:** admin actions (ban, unban, delete artwork, resolve report): who, what, on what, when.

## Deleting things
| Delete | What also goes |
|---|---|
| An artwork | Its likes, notes, saved entries, image files. Open reports on it are marked resolved |
| A note | Just the note; the count drops |
| A user (own request) | Their artwork (and files), notes, likes, follows, saved, sessions |
| A ban | Nothing is deleted; the account and its work are hidden until unbanned |

## Privacy classes
- **Public:** name, avatar, bio, artwork, counts, notes.
- **Private to the person:** email, saved list, who liked what (counts are public; the list of likers is not shown).
- **Never leaves the server:** password hash, session tokens, IP addresses, audit log.
