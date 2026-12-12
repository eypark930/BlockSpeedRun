import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { sendEmail } from "./email";
import { usernameError } from "./username";

const socialProviders: Parameters<typeof betterAuth>[0]["socialProviders"] = {};
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  socialProviders.google = {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  };
}
if (process.env.DISCORD_CLIENT_ID && process.env.DISCORD_CLIENT_SECRET) {
  socialProviders.discord = {
    clientId: process.env.DISCORD_CLIENT_ID,
    clientSecret: process.env.DISCORD_CLIENT_SECRET,
  };
}

export const enabledSocialProviders = Object.keys(socialProviders) as ("google" | "discord")[];

/** Rejects a username that is malformed or already taken (ignoring case). */
async function checkUsername(username: unknown, userId?: string) {
  if (username == null || username === "") return;
  if (typeof username !== "string") throw new APIError("BAD_REQUEST", { message: "Invalid username." });
  const problem = usernameError(username);
  if (problem) throw new APIError("BAD_REQUEST", { message: problem });
  const [taken] = await db
    .select({ id: schema.user.id })
    .from(schema.user)
    .where(sql`lower(${schema.user.username}) = ${username.toLowerCase()}`)
    .limit(1);
  if (taken && taken.id !== userId) {
    throw new APIError("BAD_REQUEST", { message: "That username is taken. Please choose another one." });
  }
}

/**
 * Origins allowed to call the auth API besides BETTER_AUTH_URL: any extra domains listed in
 * BETTER_AUTH_TRUSTED_ORIGINS (e.g. both https://blockspeedrun.com and https://www.blockspeedrun.com),
 * plus any local port while developing.
 */
const trustedOrigins = [
  ...(process.env.BETTER_AUTH_TRUSTED_ORIGINS ?? "").split(",").map((o) => o.trim()).filter(Boolean),
  ...(process.env.NODE_ENV === "development" ? ["http://localhost:*", "http://127.0.0.1:*"] : []),
];

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "sqlite", schema }),
  trustedOrigins,
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    revokeSessionsOnPasswordReset: true,
    async sendResetPassword({ user, url }) {
      await sendEmail({
        to: user.email,
        subject: "Reset your BlockSpeedRun password",
        text: `Hi ${user.name},\n\nSomeone (hopefully you) asked to reset the password for your BlockSpeedRun account. Open this link to choose a new one:\n\n${url}\n\nThe link works for one hour. If you didn't ask for this, you can ignore this email.`,
      });
    },
  },
  socialProviders,
  // Lets players imported from Base44 (no password) claim their account via Google/Discord.
  account: { accountLinking: { enabled: true, trustedProviders: ["google", "discord"] } },
  user: {
    additionalFields: {
      // Chosen at sign-up; validated (and checked for uniqueness) by the hooks below.
      username: { type: "string", required: false, unique: true, input: true },
      bio: { type: "string", required: false, input: false },
    },
    deleteUser: { enabled: true },
  },
  databaseHooks: {
    user: {
      create: {
        async before(data) {
          await checkUsername((data as { username?: unknown }).username);
        },
      },
      update: {
        async before(data, ctx) {
          const username = (data as { username?: unknown }).username;
          if (username !== undefined) await checkUsername(username, ctx?.context.session?.user.id);
        },
      },
    },
  },
  // Kept in the database (rate_limit table) so the limits hold across every Cloudflare instance;
  // in memory each instance would count separately. On by default in production only.
  // Each rule replaces Better Auth's default for that path (3 tries per 10 seconds), counted per IP.
  rateLimit: {
    storage: "database",
    customRules: {
      "/sign-in/*": { window: 15 * 60, max: 20 },
      "/sign-up/*": { window: 60 * 60, max: 10 },
      "/request-password-reset": { window: 60 * 60, max: 5 },
    },
  },
  // Rate limits are per client IP. Cloudflare sends it as cf-connecting-ip (and clients can't
  // forge that header through Cloudflare); without it every visitor would share one limit.
  advanced: { ipAddress: { ipAddressHeaders: ["cf-connecting-ip", "x-forwarded-for"] } },
  plugins: [
    // Roles ("user" / "admin"), bans and user management. `npm run make-admin` grants the first admin.
    admin({ bannedUserMessage: "This account has been banned. Ask in the Discord if you think this is a mistake." }),
    nextCookies(),
  ],
});
