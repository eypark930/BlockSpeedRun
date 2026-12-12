/**
 * Gives an existing account the admin role.
 *   npm run make-admin -- someone@example.com
 */
import { eq } from "drizzle-orm";
import { db } from "../src/db";
import { user } from "../src/db/schema";

async function main() {
  const email = process.argv[2];
  if (!email) throw new Error("Usage: npm run make-admin -- <email>");
  const updated = await db.update(user).set({ role: "admin" }).where(eq(user.email, email)).returning({ id: user.id });
  if (!updated.length) throw new Error(`No account with email ${email}. Sign up on the site first.`);
  console.log(`${email} is now an admin.`);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
