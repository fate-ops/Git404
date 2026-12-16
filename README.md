# Git404

**404 — Identity Not Found.** Share code. Fork anything. Stay anonymous.

Git404 hosts public source files and discussions. Reading needs no account. The first write starts an anonymous session. Anyone can reuse any display name. Ownership follows the authenticated session, and an optional one-time management key can transfer a repository.

## Run the local demo

Use Node.js 24 and npm. From the repository root run the following commands.

```sh
npm ci
npm run demo
```

Open [127.0.0.1:3000](http://127.0.0.1:3000). The first database request takes longer while PGlite starts. For six optional working code examples, run `node scripts/examples.mjs` in a second terminal. This script checks for the loopback demo before writing. It creates no artificial stars, replies or popularity counts.

The explicit demo uses PostgreSQL compiled to WebAssembly, a local session cookie and a byte table under `.local/pg`. Use only one demo process at a time. It initializes a new directory once. To test changed migrations, stop the demo and rename the directory before restarting. The demo has no hosted identity or storage guarantees. The normal dev command and production require Supabase. No client-side database fallback is used.

## Features

- Browse, filter and page through public repositories. Search code project metadata, unverified names and discussions. Use Ctrl+K or Cmd+K for suggestions.
- Publish folders, files, README and ignore rules. Explore trees, preview Markdown, copy text and download files or ZIPs.
- Edit and move text files in locally served Monaco. Compare changes, switch branches, fork the selected tip and restore a past version as a new commit.
- Star projects, post Markdown replies, quote a comment with `>>number` and flag content. Review your own projects under My repositories.
- Save the management key when publishing or forking. Under My repositories choose Recover access, enter the number and key, then confirm transfer and save the replacement key. Only a SHA-256 digest of 32 random bytes encoded as hex is stored.

### Lost your key?

Open **My repositories** in the original browser profile on the same site address. If you still manage the repository, open **Settings → Replace management key → Confirm replacement**. Save the new key immediately. The old key expires and ownership stays with your current session. Without the original session or the key, you can still fork a public repository.

## Stack and boundaries

Next.js App Router, strict TypeScript, React, Tailwind CSS, Geist, shadcn/ui-style Radix Button source, Lucide, Zod, React Hook Form and Sonner form the interface. Monaco loads on demand from local static assets copied during npm postinstall. Highlight.js, react-markdown with GFM, jsdiff and JSZip support the file workflow.

The Next.js Node route at `src/app/api/route.ts` receives reads and mutations through same-origin POST requests. The Supabase client handles anonymous session persistence and refresh. The server verifies bearer tokens with Supabase Auth, checks Zod input, applies PostgreSQL rate limits and passes trusted identity to the services. The Postgres.js adapter uses TLS and short transactions. The Supabase Storage adapter handles object bytes. Only a hash is used as a storage path.

Git404 uses immutable snapshots. A UUID identifies a version, SHA-256 identifies bytes and a branch points to a version. Forks share history through that pointer. Branch writes lock the repository and check the expected tip. Staged uploads are tied to the authenticated identity, hash and path. Only a completed metadata transaction publishes a manifest. This keeps the database authoritative for forks and recovery. Native Git objects, isomorphic-git, clone, push, pull, merging and private projects are outside this version. A future Git adapter could export each parent chain using the files and commit metadata.

## Connect Supabase

1. Use a dedicated Supabase project on the free plan. Choose a nearby region and store the database password securely. Use a separate test project for write tests.
2. In **Authentication → Sign In / Providers** enable [anonymous sign-ins](https://supabase.com/docs/guides/auth/auth-anonymous). If the dashboard layout differs, use the anonymous sign-ins link in that guide. No email or OAuth configuration is required.
3. In **SQL Editor** run each file below once in order, with the project owner role. Use the whole file, including the closing function delimiters. Alternatively apply the same migrations through a linked Supabase CLI project. Use one method only.
   1. [Core schema, indexes and RLS](supabase/migrations/202612160001_core.sql)
   2. [Storage bucket and policy](supabase/migrations/202612160002_storage.sql)
   3. [Operator moderation function](supabase/migrations/202612160003_moderate.sql)
4. Under **Storage**, verify that `git404` is private, allows `application/octet-stream` and has a 2 MiB object limit. Keep `git404` out of the Data API exposed schemas. Leave public access disabled. The optional [seed](supabase/seed.sql) requires an existing test identity and is for disposable development projects only.
5. Under **Project Settings → API Keys** copy a [publishable key and secret key](https://supabase.com/docs/guides/api/api-keys). Copy the project URL from Connect. In **Connect** choose the [shared transaction pooler](https://supabase.com/docs/guides/database/connecting-to-postgres) and copy the exact PostgreSQL URI. Replace the password placeholder with the URL-encoded database password. Use the project postgres role for this setup. Keep TLS verification enabled. Prepared statements are disabled.
6. Copy `.env.example` to `.env.local`. Fill the values below. Restart with `npm run dev` and open [localhost:3000](http://localhost:3000). Confirm the first public read creates no Auth user. Create a small repository, then verify Auth, `git404.repositories` and Storage. Check read, edit and recovery in two isolated browsers.

| Variable | Value and scope |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Required project URL such as `https://PROJECT_REF.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Required browser key beginning with `sb_publishable_` |
| `SUPABASE_SECRET_KEY` | Required server key beginning with `sb_secret_` for private Storage operations and the server Auth client |
| `DATABASE_URL` | Required server-only transaction pooler URI, normally port 6543 |
| `NEXT_PUBLIC_APP_URL` | Optional deployment reference for operators. Browser links use the current origin |
| `GIT404_DEMO` | Development only. Set by `npm run demo`. Omit on Vercel |

Never put a database password or secret key in a public variable, commit, issue, screenshot or log. The legacy service role key is unnecessary.

## Deploy to Vercel when authorised

No deployment runs during local setup. Check the cloud configuration first. Vercel publishes an address when you deploy.

1. Sign in to Vercel and choose the appropriate free personal workspace. In **Add New → Project**, import the approved Git repository after the changes are available there. For a local-only checkout, run `npx vercel login` and `npx vercel link` from this directory instead. Link the project root to a Vercel project without uploading a deployment yet.
2. Select **Next.js**, root `.`, Node.js 24, install command `npm ci`, build command `npm run build` and the default output directory. Keep lifecycle scripts enabled. Choose a function region close to Supabase.
3. In **Settings → Environment Variables** add the four required values for Production. Mark the server credentials sensitive. For Preview use a separate disposable database and keys or disable previews. Set the optional app URL to your assigned HTTPS origin. Never set the demo flag. Changing public values requires a rebuild.
4. After explicit approval, choose **Deploy** for the import or run `npx vercel --prod` for the linked local checkout. See the [Vercel deploy reference](https://vercel.com/docs/cli/deploy). Confirm the home page, anonymous creation, downloads, ownership after reload and a separate-browser fork over HTTPS. Remove the test repositories and review the provider logs without logging tokens or request bodies.

## Security and operations

The private schema revokes client grants and has restrictive RLS for anon and authenticated roles. The trusted database owner bypasses RLS. The Next.js service is therefore responsible for owner checks and safe projections. No browser query receives ownership UUIDs, staging grants or key digests. Storage is read through validated repository and history membership. Markdown skips raw HTML and external image embeds. Raw text stays text, and files are served as attachments. Treat downloads as untrusted. File signatures and text validation cannot detect every malicious program.

Operators review reports through an independently authenticated, restricted SQL Editor session. Require MFA and keep project access to trusted staff. Run the review query, then invoke one action for the chosen numeric report ID. The example below resolves report 42 without removing content.

```sql
select id, repo, kind, target, category, reason, created
from git404.reports where not resolved order by created;

select git404.moderate(42, 'resolve');
select * from git404.moderation_actions order by created desc;
```

Decisions are `hide`, `remove` or `resolve`. For files, hide or remove affects the entire reported repository to protect immutable history. Review forks separately. Removal can be irreversible. The audit records the SQL session user. A shared SQL role alone cannot attribute actions to individual staff.

Run `node --env-file=.env.local scripts/cleanup.mjs` manually from a secured machine after reviewing backups and maintenance timing. It expires limits and staging grants, prunes unreferenced history older than 24 hours and removes old unreferenced objects through Storage. Concurrent commits and existing forks are protected by foreign keys. Monitor for orphaned storage writes after a network failure between object storage and database commit. Reconcile such keys with the database before deleting them.

For public operation, add a CAPTCHA integration before enabling provider challenges, origin-aware abuse monitoring, per-project quotas, malware scanning, a takedown contact, operator audit identities, retention procedures and tested backups. IP limits rely on the Vercel ingress header. Local requests share one network bucket. Abuse controls reduce spam without proving one session equals one person. The editor requires a permissive script policy. Review nonce-based CSP and isolate the editor before a high-risk rollout.

## Commands and verification

| Command | Purpose |
| --- | --- |
| `npm run lint` | ESLint |
| `npm run typecheck` | Strict TypeScript after Next route type generation |
| `npm run test` | Vitest with fresh embedded PostgreSQL |
| `npx playwright install chromium` | Install the test browser once |
| `npm run test:e2e` | Run with the demo listening on 127.0.0.1 port 3000 |
| `npm run build` | Production compilation, no deployment |
| `npm start` | Run a production build with Supabase credentials |

See [testing notes](docs/TESTING.md) for the hosted verification gap. The Playwright checks require demo mode and create and remove their own repositories.

## Limits and next work

Defaults live in [validation.ts](src/lib/validation.ts). Each file can be 2 MiB, a snapshot 20 MiB and 200 files. A project can have 10 tags and a 500-character description. A message can contain 5,000 characters. Match any increased file limit in Storage and review [Vercel request and response limits](https://vercel.com/docs/functions/limitations). Each file travels separately. History and forks can make retained storage larger than a single snapshot.

Large text previews fall back to plain text. Images are download-only. Very large diffs require comparing downloads. Empty folders use `.gitkeep`. A licence selection is metadata. Add the licence text yourself. Repository feeds are paginated. Long histories and threads still need incremental loading. Priorities after cloud verification include object reconciliation, stronger abuse protection, accessible review queues and incremental search indexing.

## IMS documentation

[Projektbeschreibung](docs/PROJEKTBESCHREIBUNG.md) · [Architektur](docs/ARCHITEKTUR.md) · [Datenbank](docs/DATENBANK.md) · [Cloud](docs/CLOUD.md) · [Sicherheit](docs/SICHERHEIT.md) · [Testing](docs/TESTING.md) · [Checklist](TASKS.md)
