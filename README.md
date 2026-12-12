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
| `npm run dev` / `build` / `start` | Next.js dev server, production build, production server |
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
| `/blocks/[id]` | `/BlockLeaderboard?id=` | Block leaderboard by seed type (random / set), submit a run |
| `/runs/[id]` | `/RunDetails?id=` | Video, run details, rank, comments, report, admin verify/reject/delete |
| `/feed` | `/Feed` | Newest world records across all blocks |
| `/players` | `/PlayerLeaderboard` | Players ranked by world records held (combined / random / set) |
| `/profile/[id]`, `/profile`, `/profile/edit` | `/Profile?id=` | Profile, personal bests, follow; edit username, name, picture |
| `/rules`, `/tips` (+ `/edit`) | `/Rules`, `/Tips` | Admin-editable site copy |
| `/admin`, `/admin/blocks`, `/admin/categories` | `/ManageRuns` | Review flagged runs; manage blocks and categories |
| `/login` | | Log in or sign up |

The old URLs redirect to the new ones (`src/proxy.ts`), so existing links keep working once data is imported with its original ids.
The header also has the Discord link (`NEXT_PUBLIC_DISCORD_INVITE_URL`), the BETA notice, Lucky Spin (random block challenge) and notifications.

## How it works

- **Runs publish immediately** as `verified`, as on the old site. A report sets a run to `flagged`, which hides it from leaderboards until an admin verifies or rejects it in Manage.
- **World record** = the fastest verified run on a block for a seed type (ties go to the earlier run). Leaderboards list every verified run, so a player can appear more than once.
- **Run counts and best times** are computed from verified runs, not stored, so they can't drift.
- **Notifications**: followers get one when a player submits a run; players get one when someone follows them.
- **Uploads** (block images, profile pictures) go to `public/uploads` via `src/lib/storage.ts`. Swap that one function for object storage (S3, R2, Vercel Blob…) before deploying somewhere without a persistent disk.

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

## Not built yet

- The visual design (next step, with the Impeccable skill), including the Lucky Spin wheel animation
- Password reset and email verification (need an email provider)
- Production hosting choice: database (Turso), upload storage and OAuth app keys
