import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { account, block, type SeedType } from "@/db/schema";
import { SITE_URL } from "./site";
import { formatTime } from "./time";

type RecordHolder = { userId: string | null; playerName: string; timeMs: number };
type NewRecord = RecordHolder & { id: string; blockId: string; seedType: SeedType };

/** Player and item names are typed by people, so nothing in them may format text or make links. */
const plain = (text: string) => text.replace(/\s+/g, " ").replace(/[\\`*_~|<>[\]()#@:]/g, "\\$&");

/** Discord ids by user id, for the players who linked Discord (or log in with it). */
async function discordIds(userIds: string[]) {
  if (!userIds.length) return new Map<string, string>();
  const rows = await db
    .select({ userId: account.userId, discordId: account.accountId })
    .from(account)
    .where(and(eq(account.providerId, "discord"), inArray(account.userId, userIds)));
  return new Map(rows.map((r) => [r.userId, r.discordId]));
}

/**
 * Posts a new world record in the Discord channel DISCORD_RECORDS_WEBHOOK_URL belongs to, pinging
 * the new and previous holders if they linked Discord. `previous` is null for a board's first
 * record. Never throws: a Discord outage mustn't affect the run, which is already saved.
 */
export async function announceWorldRecord(record: NewRecord, previous: RecordHolder | null) {
  try {
    const [item] = await db.select({ name: block.name }).from(block).where(eq(block.id, record.blockId)).limit(1);
    if (!item) return;

    const ids = await discordIds([record.userId, previous?.userId].filter((id) => id != null));
    const pinged = new Set<string>();
    const mention = ({ userId, playerName }: RecordHolder) => {
      const discordId = userId && ids.get(userId);
      if (!discordId) return `**${plain(playerName)}**`;
      pinged.add(discordId);
      return `<@${discordId}>`;
    };

    const player = mention(record);
    const time = `**${formatTime(record.timeMs)}**`;
    const board = `the **${plain(item.name)}** (${record.seedType} seed)`;
    const ownRecord = previous?.userId != null && previous.userId === record.userId;
    const news = previous
      ? `${player} has beaten ${ownRecord ? "their own" : `${mention(previous)}'s old`} record of **${formatTime(previous.timeMs)}** with a time of ${time} for ${board}!`
      : `${player} has set the first record for ${board} with a time of ${time}!`;

    // Discord shows the run page's share image under the link.
    await postToWebhook({
      content: `🏆 A new world record! ${news} Congratulations!\n${SITE_URL}/runs/${record.id}`,
      // Only these people are pinged, whatever else the message contains.
      allowed_mentions: { parse: [], users: [...pinged] },
    });
  } catch (e) {
    console.error(`[discord] Couldn't announce run ${record.id}: ${e instanceof Error ? e.message : e}`);
  }
}

/** Longest wait before the second try when Discord asks us to slow down. */
const MAX_RETRY_WAIT_MS = 10_000;

/** Without a webhook (local development) the message is printed to the server log instead. */
async function postToWebhook(message: { content: string; allowed_mentions: { parse: []; users: string[] } }) {
  const url = process.env.DISCORD_RECORDS_WEBHOOK_URL;
  if (!url) {
    console.log(`\n[discord] No webhook configured; this would have been posted:\n${message.content}\nPinging: ${message.allowed_mentions.users.join(", ") || "nobody"}\n`);
    return;
  }
  // Anyone holding the address can post to the channel, so it must never reach the log.
  if (!URL.canParse(url)) throw new Error("DISCORD_RECORDS_WEBHOOK_URL isn't a valid address.");

  const post = () =>
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(message),
      signal: AbortSignal.timeout(10_000),
    });
  let res = await post();
  if (res.status === 429 || res.status >= 500) {
    const seconds = Number(res.headers.get("retry-after")) || 1;
    await new Promise((resolve) => setTimeout(resolve, Math.min(seconds * 1000, MAX_RETRY_WAIT_MS)));
    res = await post();
  }
  if (!res.ok) throw new Error(`Discord answered ${res.status} ${await res.text()}`);
}
