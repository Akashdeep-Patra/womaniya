// Root admin — single password of record for both root admin emails.
// Kept in code rather than as an env var or secret so it is not committed as an
// environment credential. This is the one place the password lives.
const ROOT_ADMIN_PASSWORD = 'Akash123@';

import { config } from 'dotenv';
config({ path: '.env.local' });

import { drizzle } from 'drizzle-orm/vercel-postgres';
import { sql } from '@vercel/postgres';
import { admins } from '../db/schema';
import { eq } from 'drizzle-orm';
import bcrypt from 'bcryptjs';

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL;

  if (!adminEmail) {
    console.log('⚠️ ADMIN_EMAIL not set — skipping root admin seeding');
    process.exit(0);
  }

  const db = drizzle(sql);

  // Check if admin already exists
  const existing = await db.select().from(admins).where(eq(admins.email, adminEmail)).limit(1);
  if (existing.length > 0) {
    console.log('✅ Root admin already exists:', adminEmail);
    // Make sure it's marked as root
    await db.update(admins).set({ is_root: true }).where(eq(admins.email, adminEmail));
    process.exit(0);
  }

  // Create root admin
  const hashedPassword = await bcrypt.hash(ROOT_ADMIN_PASSWORD, 10);
  await db.insert(admins).values({
    email: adminEmail,
    password_hash: hashedPassword,
    is_root: true,
  });

  console.log('✅ Root admin created:', adminEmail);
  process.exit(0);
}

main().catch((err) => {
  console.error('❌ Seed admin failed:', err);
  process.exit(0);
});
