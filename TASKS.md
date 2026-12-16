# Git404 implementation
- [x] 1 Foundation, typography, layout and branding
- [x] 2 SQL, private storage and anonymous authentication
- [x] 3 Feed, creation, settings and ownership dashboard
- [x] 4 Explorer, editor, uploads and downloads
- [x] 5 Version history, comparison, branches and forks
- [x] 6 Community, discovery and search
- [x] 7 Validation, reporting, recovery and moderation
- [x] 8 Browser review, automated tests, build and documentation
- [ ] Verify against a configured Supabase project
- [ ] Deploy only after explicit approval

## Local verification on 16 December 2026

- [x] ESLint, strict TypeScript, 6 Vitest cases, 2 Chromium journeys and production build
- [x] Desktop and mobile layout review, browser console checks and production dependency audit
- [x] Production smoke test with no database URL and demo flag set. The API returned 503 and demo mode remained off.

## Before public use

- [x] Add confirmed owner-only management key replacement and test denial for other sessions.
- [x] Check Supabase file integrity and test replacement, recovery, branches, forks, stars and discussions in a rolled-back transaction.

- [ ] Verify hosted anonymous authentication, token refresh, SQL pooler, private Storage and RLS in a disposable project.
- [ ] Exercise cleanup against hosted objects and rehearse backup recovery.
- [ ] Add challenge support, operational quotas, individual moderator audit identities and a takedown contact.
- [ ] Paginate long histories and threads and reconcile orphaned objects after network failures.
- [ ] Review editor CSP and test additional browsers and assistive technology.
