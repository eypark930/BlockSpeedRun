# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primarily casual Minecraft players, many of them younger and new to speedrunning, who race to get a specific block or item as fast as possible for fun and to beat the posted time. A smaller but important group are people from the Minecraft speedrunning scene, who care about the rules, verification and exact timing. The site must welcome the first group without losing the trust of the second.

Admins (the site's owners) review flagged runs and maintain the block catalog, categories and rule notes.

## Product Purpose

BlockSpeedRun hosts a leaderboard for obtaining any Minecraft block or item, or completing any advancement. Players pick an item, record a run from world load until the item enters their inventory, submit the time with a video, and compete for the world record on that item. Success is players finding an item they can take a record on, submitting runs, and coming back to defend or chase records.

## Positioning

- **Any item, any block, any advancement:** a leaderboard for every one of roughly 1,700 Minecraft items and every advancement, so there is always a record within reach.
- **All Advancements:** a leaderboard for completing every advancement in one world, one per group of Minecraft versions with the same list.
- **Instant submissions:** runs go live immediately; the community reports suspicious runs, which hides them until an admin reviews them. There is no wait for a moderator.
- **Quick, bite-sized runs:** most runs last seconds to minutes, so anyone can try one in a single sitting.
- **Community and social:** following players, a feed of new runs with world records marked, comments on runs, and Lucky Spin random challenges.

## Operating Context

- Players record runs in Minecraft and upload the video elsewhere (usually YouTube), then submit the link with their time, Minecraft version, seed type (random or set seed) and optional seed and notes.
- Each item and advancement has separate random-seed and set-seed leaderboards. Leaderboards list every verified run, so a player can appear more than once; the fastest is the world record.
- Players are ranked site-wide by the number of world records they hold (combined, random seed, set seed).
- The rules follow speedrun.com conventions (F3 screen shown, approved mods, Random Seed timed from world load, Set Seed from first input or movement, spawn X/Z choosable with the timer mod on Set Seed only). They live in the Rules page code; admins add extra notes below them on the site.
- The community gathers in a Discord server, which is also where players report bugs. The site is labelled beta.

## Capabilities and Constraints

- Rebuilt from an earlier Base44 app at blockspeedrun.com; old URLs (`/BlockLeaderboard?id=…`, `/Feed`, etc.) must keep redirecting to the new pages, and imported records keep their original ids.
- Stack: Next.js 16 (App Router) on Cloudflare Workers, Drizzle with libSQL/SQLite (Turso in production), Better Auth (email and password, Google and Discord when configured). See README.md.
- Run statuses: verified (public), flagged (reported, hidden pending review), rejected.
- Times are stored in milliseconds and shown as `s.mmm`, `m:ss.mmm` or `h:mm:ss.mmm`.
- Open decisions: production hosting (database, image storage, OAuth keys); password reset and email verification (need an email provider).

## Brand Commitments

- The product name is **BlockSpeedRun**, matching the domain. The old site's "BlockRun" logo is not the brand.

## Evidence on Hand

- Live data on the old site (December 2026): 1,688 blocks, about 750 verified runs, and dozens of players holding world records. It moves over with `npm run import:base44` once exported from Base44.
- The old site's rules text, stored as a setting and imported with the data.
- Block and item images currently hosted on Base44.
- No testimonials, press, partnerships or usage statistics beyond the above; do not invent any.

## Product Principles

1. **A record is always within reach.** Every item is a fresh chance to hold a world record; help players find one they can take.
2. **Submitting is instant; trust comes from the community.** Never add waiting where the community check already covers it, and make reporting and review clear.
3. **The time is the hero.** Times, ranks and world records are the facts players care about most and must be exact and easy to compare.
4. **Welcoming to newcomers, credible to speedrunners.** Plain language and an easy first run, with rules and verification serious runners respect.
5. **Runs are social.** Following, the feed, comments and challenges give players reasons to come back.

## Accessibility & Inclusion

- Many players are younger and new to speedrunning: use plain, encouraging language and explain speedrunning terms (seed types, WR, F3) where they appear.
- Open decision: no formal accessibility standard has been chosen yet.
