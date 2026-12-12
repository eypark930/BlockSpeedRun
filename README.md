# BlockSpeedRun

Minecraft item speedrunning: race to obtain any block or item, submit your time, and hold the world record.
This is the rebuild of the original Base44 site (blockspeedrun.com). It covers the site's full feature set;
the visual design is deliberately bare (wireframe CSS in `src/app/globals.css`) and comes next.

## Stack

- **Next.js 16** (App Router, Server Components, Server Actions, Cache Components)
- **Drizzle ORM + libSQL**: a SQLite file locally; point `DATABASE_URL` at Turso (or any libSQL server) in production
- **Better Auth**: email and password, plus Google and Discord once their keys are set
- **Tailwind CSS 4** is installed for the redesign

## Getting started

```bash
npm install
cp .env.example .env          # then set BETTER_AUTH_SECRET (npx @better-auth/cli secret)
npm run dev                   # http://localhost:3000
```

The first `npm run dev` creates `data/local.db` from `data/demo.db`, the committed demo database: every item, the 14 categories and the runs imported from the old site, with no accounts. If you already have a `data/local.db`, run `npm run db:demo` to replace it (it keeps a `.bak` copy). To start from an empty database instead, run `npm run db:migrate` and `npm run db:seed` before the first `npm run dev`.

Sign up on `/login`, then make yourself an admin:

```bash
npm run make-admin -- you@example.com
```

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js dev server (applies new migrations to the local database first), production build, production server |
| `npm run db:generate` | Write a migration after changing `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run db:studio` | Browse the database |
| `npm run db:seed` | Seed categories, every obtainable item in `scripts/catalog.json` (Minecraft 26.4) and settings (safe to re-run) |
| `npm run db:seed -- --demo` | Also add fake `demo_…` players and runs, for local design work only |
| `npm run db:demo` | Replace `data/local.db` with the committed demo database (backs up the old one to `.bak`) |
| `npm run db:snapshot` | Write `data/demo.db` from `data/local.db`, keeping items, categories, runs and settings and dropping every account; commit it to update the demo |
| `npm run db:categories` | Put every block in its catalog category and set up the 14 category tabs (run after an import or a category change) |
| `npm run sprites` | Copy Minecraft item icons into `public/sprites` (runs before dev and build) |
| `npm run make-admin -- <email>` | Give an account the admin role |
| `npm run import:base44 [-- <dir>]` | Import data exported from Base44 (see below) |
| `npm run import:runs -- <file.csv>` | Import runs from a CSV of the old site's run list, matched to items by name (safe to re-run) |
| `npm run typecheck` / `lint` | TypeScript and ESLint |

## Pages

| Route | Old Base44 URL | Purpose |
| --- | --- | --- |
| `/` | `/Home` | Stats, search, category tabs, block grid with world-record times |
| `/submit` | | Pick an item, then submit a run (also possible from each item page) |
| `/blocks/[id]` | `/BlockLeaderboard?id=` | Block leaderboard by seed type (random / set), submit a run |
| `/runs/[id]` | `/RunDetails?id=` | Video (YouTube, Twitch, Streamable or a video file), run details, rank, comments, report; admins see report reasons and verify, reject (with a reason) or delete |
| `/runs/[id]/edit` | | The runner (or an admin) edits a run |
| `/feed` | `/Feed` | Newest world records across all blocks |
| `/players` | `/PlayerLeaderboard` | Players ranked by world records held (combined / random / set), player search |
| `/profile/[id]`, `/profile`, `/profile/edit` | `/Profile?id=` | Profile, bio, personal bests, followers and following, the owner's hidden runs, follow; edit username, name, bio, picture |
| `/settings` | | Change password, link Google/Discord, delete account |
| `/forgot-password`, `/reset-password` | | Password reset by email |
| `/rules`, `/tips` (+ `/edit`) | `/Rules`, `/Tips` | Admin-editable site copy |
| `/admin` | `/ManageRuns` | Review queue: reported runs with their report reasons, search, bulk verify/reject |
| `/admin/users` | | Players: search, make or remove admins, ban (optionally hiding their runs), lift bans, restore runs, log out everywhere, delete |
| `/admin/blocks`, `/admin/categories` | | Manage items and categories |
| `/media/[id]` | | Serves uploaded images |
| `/login` | | Log in or sign up |

The old URLs redirect to the new ones (`src/proxy.ts`), so existing links keep working once data is imported with its original ids.
The header also has the Discord link (`NEXT_PUBLIC_DISCORD_INVITE_URL`), the BETA notice, Lucky Spin (random block challenge) and notifications.

## How it works

- **Runs publish immediately** as `verified`, as on the old site. A report sets a run to `flagged`, which hides it from leaderboards until an admin verifies or rejects it in Manage.
- **World record** = the fastest verified run on a block for a seed type (ties go to the earlier run). Leaderboards list every verified run, so a player can appear more than once.
- **Run counts and best times** are computed from verified runs, not stored, so they can't drift.
- **Notifications**: followers get one when a player submits a run; players get one when someone follows them, comments on their run or takes their world record, and when an admin rejects or restores their run.
- **Moderation**: a report hides a run until an admin decides. A rejection can carry a reason, which the runner sees on the run and on their profile. Banned players can't log in (Better Auth admin plugin); a ban can also hide all of their runs.
- **Accounts**: email and password (username chosen at sign-up, unique ignoring case), plus Google and Discord when configured. Password reset emails go through Resend when `RESEND_API_KEY` is set and are printed to the server log otherwise.
- **Rate limits** (`src/lib/rate-limit.ts`): each player can submit 5 runs per 10 minutes and 30 per day, post 5 comments per minute and 60 per hour, and send 10 reports per hour and 30 per day. They are counted from the player's own rows in the database, so they hold across every server instance without a separate store. Admins are not limited. Sign-in and sign-up use Better Auth's built-in limits.
- **Uploads** (block images, profile pictures, up to 2 MB) are stored in the database (`upload` table) and served from `/media/<id>`, so they work on hosts without a disk. Images uploaded earlier to `public/uploads` still work.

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

Pages read the session or the URL, so each page renders its data inside a `<Suspense>` boundary (Cache Components). Mutations call `revalidatePath("/", "layout")`.

## Moving data over from Base44

1. In the Base44 dashboard, export each entity: `Category`, `Block`, `User`, `SpeedRun`, `Follow`, `Comment`, `Report`, `Settings`.
2. Save them as `data/base44/<Entity>.csv` (or `.json`).
3. Run `npm run import:base44`. Re-running is safe; rows already in the database are skipped. A seeded item with the same name as an imported block (aliases and "Diamond Block"/"Block of Diamond" included) is replaced by the imported one, so nothing is listed twice.
4. Run `npm run db:categories` to move the imported blocks from the old site's categories onto the 14 current ones (Wood, Stone, Copper, Colored, Natural, Plants, Ores & Minerals, Functional, Redstone, Tools & Utilities, Combat, Food & Drinks, Ingredients, Collectibles). It lists any block the catalog doesn't know, so an admin can place it by hand.

Ids are preserved. Runs are linked to players by the email in `created_by`. Imported players have no password here: they sign in with Google or Discord on the same email and their account is linked automatically. Notifications are not imported. Block images keep pointing at their Base44 URLs until you re-upload them.

## Deploying (Cloudflare)

The app doesn't need a filesystem at runtime (uploads live in the database and the item icon index is bundled), so it can run on Cloudflare Workers through the [OpenNext Cloudflare adapter](https://opennext.js.org/cloudflare):

1. **Database**: create a [Turso](https://turso.tech) database (libSQL, the same engine as local development) and set `DATABASE_URL=libsql://…` and `DATABASE_AUTH_TOKEN`. `@libsql/client` switches to its HTTP client on Workers by itself. Create the tables with `npm run db:migrate` from your machine (with those two values in `.env`), then load data with `npm run db:seed` or import the demo data (`sqlite3 data/demo.db .dump`, then `turso db shell <name> < dump.sql`).
2. **Adapter**: `npm i -D @opennextjs/cloudflare wrangler`, add the `wrangler.jsonc` and `open-next.config.ts` from the OpenNext guide, and deploy with `npx opennextjs-cloudflare build && npx opennextjs-cloudflare deploy` (or connect the repository in the Cloudflare dashboard with that build command). Check the guide's notes for this Next.js version first: the app uses Cache Components.
3. **Secrets** (`wrangler secret put` or the dashboard): `DATABASE_URL`, `DATABASE_AUTH_TOKEN`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL=https://blockspeedrun.com`, `BETTER_AUTH_TRUSTED_ORIGINS=https://www.blockspeedrun.com` (if both addresses are served), the Google and Discord keys, `RESEND_API_KEY` and `EMAIL_FROM`. `NEXT_PUBLIC_DISCORD_INVITE_URL` is read at build time, so set it as a build variable.
4. **OAuth callbacks**: in the Google and Discord developer consoles, add `https://blockspeedrun.com/api/auth/callback/google` and `https://blockspeedrun.com/api/auth/callback/discord`.
5. **Email**: verify the domain in Resend (it gives DNS records to add in Cloudflare) so reset emails don't land in spam.
6. **First admin**: run `npm run make-admin -- you@example.com` locally with the production `DATABASE_URL` in `.env`.

Deploys don't run migrations: run `npm run db:migrate` against the production database before deploying a change that adds one.

## Not built yet

- The visual design (next step, with the Impeccable skill), including the Lucky Spin wheel animation
- Email verification on sign-up (needs the email provider above; one option in `src/lib/auth.ts` once it is set up)
