# BlockSpeedRun

Minecraft item speedrunning: race to obtain any block or item or complete any advancement, submit your time, and hold the world record.
This is the rebuild of the original Base44 site (blockspeedrun.com). It covers the site's full feature set;
the visual design is deliberately bare (wireframe CSS in `src/app/globals.css`) and comes next.

## Stack

- **Next.js 16** (App Router, Server Components, Server Actions). Cache Components is off until the Cloudflare adapter supports it (see `next.config.ts`)
- **Drizzle ORM + libSQL**: a SQLite file locally; point `DATABASE_URL` at Turso (or any libSQL server) in production
- **Cloudflare Workers** hosting through `@opennextjs/cloudflare`, with uploads in R2 (see [Deploying to Cloudflare](#deploying-to-cloudflare))
- **Better Auth**: email and password, plus Google and Discord once their keys are set
- **Tailwind CSS 4** is installed for the redesign

## Getting started

```bash
npm install
cp .env.example .env          # then set BETTER_AUTH_SECRET (npx @better-auth/cli secret)
npm run dev                   # http://localhost:3000
```

The first `npm run dev` creates `data/local.db` from `data/demo.db`, the committed demo database: every item, the categories and the runs imported from the old site, with no accounts. If you already have a `data/local.db`, run `npm run db:demo` to replace it (it keeps a `.bak` copy). To start from an empty database instead, run `npm run db:migrate` and `npm run db:seed` before the first `npm run dev`.

Sign up on `/login`, then make yourself an admin:

```bash
npm run make-admin -- you@example.com
```

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js dev server (applies new migrations to the local database first), production build, production server |
| `npm run preview` | Build the Cloudflare Worker and run it locally at http://localhost:8787 (needs a `.dev.vars`, see below) |
| `npm run deploy` | Build the Cloudflare Worker and deploy it from your computer. Normally not needed: merging to `main` deploys (see [Deploying](#deploying)) |
| `npm run db:generate` | Write a migration after changing `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run db:migrate:deploy` | Apply migrations to the database at `DATABASE_URL`, failing if it isn't set. Cloudflare runs it before each deploy (see [Deploying](#deploying)) |
| `npm run db:studio` | Browse the database |
| `npm run db:seed` | Seed categories, every obtainable item in `scripts/catalog.json` (Minecraft 26.4), every advancement in `scripts/advancements.json` and settings (safe to re-run) |
| `npm run db:seed -- --demo` | Also add fake `demo_…` players and runs, for local design work only |
| `npm run db:demo` | Replace `data/local.db` with the committed demo database (backs up the old one to `.bak`) |
| `npm run db:snapshot` | Write `data/demo.db` from `data/local.db`, keeping items, categories, runs and settings and dropping every account; commit it to update the demo |
| `npm run db:copy [-- <file>]` | Copy `data/demo.db` (or another file) into a new, empty database at `DATABASE_URL`, such as Turso; see [Deploying to Cloudflare](#deploying-to-cloudflare) |
| `npm run db:categories` | Put every block in its catalog category and set up the category tabs (run after an import or a category change) |
| `npm run sprites` | Copy Minecraft item icons into `public/sprites` (runs before dev and build) |
| `npm run make-admin -- <email>` | Give an account the admin role |
| `npm run import:base44 [-- <dir>]` | Import data exported from Base44 (see below) |
| `npm run import:runs -- <file.csv>` | Import runs from a CSV of the old site's run list, matched to items by name (safe to re-run) |
| `npm run typecheck` / `lint` | TypeScript and ESLint |

## Pages

| Route | Old Base44 URL | Purpose |
| --- | --- | --- |
| `/` | `/Home` | Stats, search, category tabs, block grid with world-record times |
| `/submit` | | Pick an item or advancement, then submit a run (also possible from each item page) |
| `/blocks/[id]` | `/BlockLeaderboard?id=` | Block leaderboard by seed type (random / set), submit a run |
| `/runs/[id]` | `/RunDetails?id=` | Video (YouTube, Twitch, Streamable, Bilibili or a video file), run details, rank, comments, report; admins see report reasons and verify, reject (with a reason) or delete; moderators see the reasons on a reported run, can edit it, and can delete it once it's marked as inspected |
| `/runs/[id]/edit` | | The runner, an admin, or a moderator if the run is reported, edits a run |
| `/feed` | `/Feed` | Newest world records across all blocks |
| `/players` | `/PlayerLeaderboard` | Players ranked by world records held (combined / random / set), player search |
| `/profile/[id]`, `/profile`, `/profile/edit` | `/Profile?id=` | Profile, bio, personal bests, followers and following, the owner's hidden runs, follow; edit username, name, bio, picture |
| `/challenge/[player]/[item]/[seed]` | | Where a challenge link leads: a player's best time on an item, and how to beat it |
| `/invite` | | Your invite link and the recruits who joined through your links (`/invite/[id]` is the link itself; it opens the home page) |
| `/settings` | | Change password, link or unlink Google/Discord, delete account |
| `/forgot-password`, `/reset-password` | | Password reset by email |
| `/rules`, `/tips` (+ `/edit`) | `/Rules`, `/Tips` | Admin-editable site copy |
| `/admin` | `/ManageRuns` | Review queue: reported runs with their report reasons, search, bulk verify/reject |
| `/admin/users` | | Players: search, set roles (player, moderator, admin), ban (optionally hiding their runs), lift bans, restore runs, log out everywhere, delete |
| `/moderation`, `/moderation/members` | | For moderators: reported runs with their report reasons, to inspect, edit and delete; the member list, to ban |
| `/admin/blocks`, `/admin/categories` | | Manage items, advancements and categories |
| `/uploads/…` | | Serves uploaded images from R2 (`/media/[id]` serves any kept in the `upload` table) |
| `/login` | | Log in or sign up |

The old URLs redirect to the new ones (`src/proxy.ts`), so existing links keep working once data is imported with its original ids.
The header also has the Discord link (`NEXT_PUBLIC_DISCORD_INVITE_URL`), the BETA notice, Lucky Spin (random block challenge) and notifications.

## How it works

- **Runs publish immediately** as `verified`, as on the old site. A report sets a run to `flagged`, which hides it from leaderboards until an admin verifies or rejects it in Manage.
- **World record** = the fastest verified run on a block for a seed type (ties go to the earlier run). Equal times share a rank and the next ranks are skipped (1, 1, 3). A run that matches the record later is shown as "Tied WR", but only the earlier run counts as a world record on profiles and the Players page, and a tie sends no notification or Discord post. Leaderboards list every verified run, so a player can appear more than once.
- **Advancements** are rows of the `block` table with an `advancement_id`, so they share leaderboards, badges, submissions and the daily and weekly challenges with items. Random daily challenges and Lucky Spin pick items only. The list and the Minecraft versions each All Advancements board covers are in `scripts/advancements.json`; new ones reach the live site through a migration like `drizzle/0009_advancements.sql` (`src/lib/advancements.ts` checks a run's version against the board).
- **Run counts and best times** are computed from verified runs, not stored, so they can't drift.
- **Notifications**: followers get one when a player submits a run; players get one when someone follows them, comments on their run or takes their world record, and when an admin rejects or restores their run. Players also hear when someone answers their challenge, or when someone they recruited submits a first run.
- **Challenges and recruits** (`src/lib/share-links.ts`, `src/lib/referrals.ts`): a runner can copy a challenge link from their run, and an invite link from `/invite`. Opening either leaves a cookie for 30 days (set in `src/proxy.ts`), so it only works in the browser the link was opened in. Signing up with that cookie makes the new player a recruit of whoever shared the link. A recruit counts toward the sharer's Recruiter badge 3 days after their first run, as long as they have a verified run and aren't banned. The count is worked out when shown, not stored.
- **World records in Discord** (`src/lib/discord.ts`): when a submitted or edited run becomes the world record on its item and seed type, it is posted to the channel `DISCORD_RECORDS_WEBHOOK_URL` belongs to, with the old and new times, the seed type and a link to the run. The new and previous holders are pinged if they linked Discord in their settings (or log in with it) and are in the server. Players who haven't linked are shown by name. Without a webhook the message is printed to the server log. It is sent once after the page, with one retry, so a Discord outage can lose an announcement but never a run. Correcting the time of a run that is already the record, or an admin restoring a run, isn't announced.
- **Moderation**: a report hides a run until an admin decides. A rejection can carry a reason, which the runner sees on the run and on their profile. Banned players can't log in (Better Auth admin plugin); a ban can also hide all of their runs.
- **Moderators** can see members (never emails), ban them, and see, inspect, edit and delete reported runs, and nothing else. An edit, such as a corrected time, leaves the run hidden until an admin puts it back. They can delete a reported run only after a moderator has marked it as inspected on its page (`run.inspected_at`); editing the run or an admin decision clears that, so it has to be inspected again. They can't ban admins or other moderators, lift or change a ban, verify or reject runs, or see who sent a report. Only admins give out the role, in Manage → Players. They have no Better Auth admin permissions, because those endpoints return emails: `requireModerator`, `canEditRun` and `canDeleteRun` (`src/lib/session.ts`) guard what they can do, and their pages read only from the moderator queries in `src/lib/queries.ts`.
- **Accounts**: email and password (username chosen at sign-up, unique ignoring case), plus Google and Discord when configured. Password reset emails go through Resend when `RESEND_API_KEY` is set and are printed to the server log otherwise.
- **Rate limits** (`src/lib/rate-limit.ts`): each player can post 5 comments per minute and 60 per hour. They are counted from the player's own rows in the database, so they hold across every server instance without a separate store. Admins are not limited, and submitting and reporting runs is not limited for anyone (a player can still report each run only once). Sign-in, sign-up and password-reset emails are limited per IP by Better Auth (20 sign-ins per 15 minutes, 10 sign-ups and 5 reset emails per hour, set in `src/lib/auth.ts`), stored in the `rate_limit` table for the same reason. Better Auth only applies these in production.
- **Uploads** (block images, profile pictures, up to 2 MB) go through `src/lib/storage.ts`: to the `UPLOADS` R2 bucket on Cloudflare, served at `/uploads/...` by `src/app/uploads/[...key]/route.ts`, and to `public/uploads` under `npm run dev` / `start`.

### Code map

```
src/
  app/            pages; actions.ts holds every mutation (Server Actions)
  components/     header, nav, forms, Lucky Spin, notifications
  db/             schema.ts (app tables) + auth-schema.ts (Better Auth tables)
  lib/            auth, session helpers, queries.ts (all reads), time/video/storage helpers
  proxy.ts        legacy URL redirects
scripts/          seed, make-admin, import-base44
drizzle/          SQL migrations
```

Pages read the session or the URL, so every page renders on request, with its data inside a `<Suspense>` boundary so the page streams. Mutations call `refreshSite()` in `src/app/actions.ts`, which refreshes every page and clears the [query cache](#notes).

## Public API (for the Minecraft mod)

Read-only JSON, no sign-in, cached for a short time. Items are matched to their in-game id (`minecraft:clay_ball`) through `scripts/catalog.json` (`src/lib/mod-api.ts`); advancements carry theirs in the database (`minecraft:story/mine_diamond`, `achievement.diamonds` before Minecraft 1.12, or `all:<version>` for an All Advancements board).

| Endpoint | Returns |
| --- | --- |
| `GET /api/v1/items` | Every item with its `itemId`, category and world record (time, player, run count) per seed type, and the same for every advancement under `advancements`, with its `advancementId` |
| `GET /api/v1/leaderboard?item=minecraft:clay_ball&seed=random&limit=50` | One item's ranked board (`worldRecord`, `runs`, `total`; equal times share a `rank`) and its 10 newest runs (`recent`). `?advancement=minecraft:story/mine_diamond` and `?block=<site id>` work too |
| `GET /api/v1/recent?limit=20&seed=random` | The newest verified runs across every item and advancement |

The mod's submit links fill in the form on `/submit` (`src/lib/mod-run.ts`): `/submit?item=<site id>&seed=random&igt=83450&rta=84020&version=1.21.11&world=-123456789`. `igt` and `rta` are in milliseconds, and the site picks the one the rules ask for. `world` is the world's seed. Everything after `item` is optional.

## Moving data over from Base44

1. In the Base44 dashboard, export each entity: `Category`, `Block`, `User`, `SpeedRun`, `Follow`, `Comment`, `Report`, `Settings`.
2. Save them as `data/base44/<Entity>.csv` (or `.json`).
3. Run `npm run import:base44`. Re-running is safe; rows already in the database are skipped. A seeded item with the same name as an imported block (aliases and "Diamond Block"/"Block of Diamond" included) is replaced by the imported one, so nothing is listed twice.
4. Run `npm run db:categories` to move the imported blocks from the old site's categories onto the current ones (Wood, Stone, Copper, Colored, Natural, Plants, Ores & Minerals, Functional, Redstone, Tools & Utilities, Combat, Food & Drinks, Ingredients, Collectibles). It lists any block the catalog doesn't know, so an admin can place it by hand.

Ids are preserved. Runs are linked to players by the email in `created_by`. Imported players have no password here: they sign in with Google or Discord on the same email and their account is linked automatically. Notifications are not imported. Block images keep pointing at their Base44 URLs until you re-upload them.

## Deploying to Cloudflare

The site runs as a Cloudflare Worker named `blockspeedrun`, built by [`@opennextjs/cloudflare`](https://opennext.js.org/cloudflare). `wrangler.jsonc` holds the Worker settings, and `open-next.config.ts` the adapter's.

| Piece | Where it lives in production |
| --- | --- |
| Pages, Server Actions, auth | The Worker |
| Static files (`/_next/static`, `/sprites`) | Workers static assets |
| Database | Turso (libSQL). Workers have no disk, so `file:` databases don't work there |
| Uploads | R2 bucket `blockspeedrun-uploads` |
| Next.js page cache and query cache | R2 bucket `blockspeedrun-opennext-cache` |

### One-time setup

1. **Database.** In the Turso dashboard, create an empty database named `blockspeedrun`, then copy its `libsql://…` URL and create a read-and-write token for it. Copy the demo data into it from PowerShell. `npm run db:copy` reads the URL and token from the shell, never from `.env`. It copies everything in one transaction and refuses a database that already has tables. The last line clears the values from the shell.
   ```powershell
   $env:DATABASE_URL = "libsql://blockspeedrun-<you>.turso.io"
   $env:DATABASE_AUTH_TOKEN = "<token>"
   npm run db:copy
   Remove-Item Env:DATABASE_URL, Env:DATABASE_AUTH_TOKEN
   ```
   The repo's other scripts work against Turso the same way, with those two variables set in the shell. For example, run `npm run db:migrate` after a schema change, or `npm run make-admin -- you@example.com` once you've signed up on the live site.
2. **Cloudflare account and buckets.** Sign in, then create the two R2 buckets:
   ```bash
   npx wrangler login
   npx wrangler r2 bucket create blockspeedrun-uploads
   npx wrangler r2 bucket create blockspeedrun-opennext-cache
   ```
3. **Secrets.** Set each one with `npx wrangler secret put <NAME>` (it asks for the value), or in the dashboard under the Worker's **Settings → Variables and Secrets**:
   - `DATABASE_URL` (the `libsql://…` URL) and `DATABASE_AUTH_TOKEN`
   - `BETTER_AUTH_SECRET`: a new one for production (`npx @better-auth/cli secret`)
   - `BETTER_AUTH_URL`: `https://blockspeedrun.com`
   - `RESEND_API_KEY` and `EMAIL_FROM` (from [Resend](https://resend.com), after verifying the domain there) so password reset emails are sent. Without them the reset link is only written to the Worker's log, so players can't reset a password.
   - Optional: `BETTER_AUTH_TRUSTED_ORIGINS`, only if the site is also served from an address other than `BETTER_AUTH_URL`.
   - Optional: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`. Add `https://blockspeedrun.com/api/auth/callback/google` and `…/callback/discord` as redirect URLs in those apps. Discord's pair is what lets players link their Discord account.
   - Optional: `DISCORD_RECORDS_WEBHOOK_URL`, to announce new world records. In Discord, open the channel's **Edit Channel → Integrations → Webhooks → New Webhook**, pick its name and picture, and **Copy Webhook URL**. Anyone with that address can post in the channel, so treat it like a password.
4. **Domain.** Once the domain's DNS is on Cloudflare and the Worker is deployed, open the Worker's **Settings → Domains & Routes → Add → Custom domain** and add `blockspeedrun.com` and `www.blockspeedrun.com`. If Cloudflare reports an existing record, delete the old one (it points at the Base44 site); that is the moment the domain switches over.

### Deploying

**Merging to `main` deploys the site.** The `blockspeedrun` Worker is connected to this repository with [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/): every push to `main` builds the Worker on Cloudflare and deploys it, live about a minute and a half later. There's nothing to run by hand. Follow a build in the dashboard under **Workers & Pages → blockspeedrun → Deployments**, where each one is listed with its commit and a link to its build log.

The connection lives in the Worker's **Settings → Builds**:
- Git repository: `eypark930/BlockSpeedRun`, production branch `main`
- Build command: `npx opennextjs-cloudflare build`
- Deploy command: `npm run db:migrate:deploy && npx opennextjs-cloudflare deploy`
- Build secrets `DATABASE_URL` and `DATABASE_AUTH_TOKEN`: the production database, for the migration step. Build secrets are separate from the Worker's own secrets, so set them here too. Use a token with read and write access that doesn't expire; once it does, deploys fail until it's replaced
- Build variable `NEXT_PUBLIC_DISCORD_INVITE_URL`: the Discord invite shown in the header and the BETA note. It's written into the page at build time, so it can't be a Worker secret, and changing it only takes effect after a new build (push to `main`, or **Retry build** on the latest one under **Deployments**).
- Build variables `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN` (starts with `phc_`) and `NEXT_PUBLIC_POSTHOG_HOST` (`https://us.i.posthog.com` or `https://eu.i.posthog.com`): the PostHog project that receives analytics (`src/instrumentation-client.ts`). Also written in at build time. Without the token, analytics are off.

Don't run `npm run deploy` as well: the next push to `main` replaces whatever it deployed anyway. It's only for when Workers Builds is down, and then only after every secret above is set. Building on your own computer is worse for two reasons. OpenNext warns that it isn't fully supported on Windows. And the build copies the values in your local `.env` into the Worker as defaults for any variable that isn't set as a secret, which would upload your development secrets.

**Migrations run as part of the deploy**, after a successful build and before the new code goes live, so merging is all it takes. If one fails, nothing is deployed and the site keeps running the old code. The old code also runs against the new schema for a moment, so a migration must not remove or rename anything it still uses: add first, and remove in a later change.

`npm run deploy` doesn't run them. If you have to use it, run `npm run db:migrate` first with `DATABASE_URL` and `DATABASE_AUTH_TOKEN` pointing at the production database.

### Trying the Worker locally

`npm run preview` builds the Worker and runs it at http://localhost:8787 with local R2 buckets. Put its settings in a `.dev.vars` file (gitignored; see `.dev.vars.example`). The Worker can't open `data/local.db` directly, so point `DATABASE_URL` at a libSQL server: a Turso database for testing, or `turso dev --db-file data/local.db`, which serves the local file at http://127.0.0.1:8080.

### Notes

- **Query cache** (`src/lib/query-cache.ts`). Turso bills every row a query scans, and the free plan blocks the database once a month's 500 million are used, which takes the site down. So heavy queries that are the same for everyone (item lists, player rankings, the feed, the mod's item list) are wrapped in `cached()`, which keeps their results in the `blockspeedrun-opennext-cache` bucket under `queries/`. Changes made on the site clear it straight away. Changes made by a script or in Turso's dashboard show up within an hour, or after the next deploy. Nothing is cached under `npm run dev`.
- **Links** use `src/components/link.tsx`, never `next/link` directly: it turns off prefetching, which made each visit request every page linked on screen.
- **Plan.** The Worker fits the free plan's 3 MB size limit, but only just (about 2.7 MB compressed, of which the share-image renderer is about 0.8 MB). The free plan's 10 ms of CPU time per request isn't enough, though: pages often take 50 to 250 ms, and Cloudflare stops some of them with "Error 1102: Worker exceeded resource limits". The site needs Workers Paid ($5 a month).
- **Cache Components is off** (`next.config.ts`): the adapter doesn't support it yet, and pages came out stuck on their loading placeholders. Every page renders on request instead. Turn it back on, with `partialPrefetching: true`, once [opennextjs-cloudflare#1318](https://github.com/opennextjs/opennextjs-cloudflare/pull/1318) ships.
- **The legacy redirects in `src/proxy.ts`** run on the adapter's experimental Node.js middleware support. They worked in the local preview; check `/Feed` and `/BlockLeaderboard?id=…` after each adapter upgrade.
- **Rate limiting** of sign-in reads the visitor's IP from Cloudflare's `cf-connecting-ip` header (`src/lib/auth.ts`).

## Not built yet

- The visual design (next step, with the Impeccable skill), including the Lucky Spin wheel animation
- Email verification on sign-up (needs the email provider above; one option in `src/lib/auth.ts` once it is set up)
- Production OAuth app keys for Google and Discord
