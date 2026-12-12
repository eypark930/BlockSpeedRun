import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/db";
import * as schema from "@/db/schema";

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

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "sqlite", schema }),
  emailAndPassword: { enabled: true },
  socialProviders,
  // Lets players imported from Base44 (no password) claim their account via Google/Discord.
  account: { accountLinking: { enabled: true, trustedProviders: ["google", "discord"] } },
  user: {
    additionalFields: {
      // Set with `npm run make-admin -- <email>`; never accepted from sign-up input.
      role: { type: "string", defaultValue: "user", input: false },
      username: { type: "string", required: false, unique: true, input: false },
    },
  },
  // Rate limits are per client IP. Cloudflare sends it as cf-connecting-ip (and clients can't
  // forge that header through Cloudflare); without it every visitor would share one limit.
  advanced: { ipAddress: { ipAddressHeaders: ["cf-connecting-ip", "x-forwarded-for"] } },
  plugins: [nextCookies()],
});
