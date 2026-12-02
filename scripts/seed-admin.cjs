const { config } = require('dotenv');
config({ path: '.env.local' });

const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

// Read database URL from env (set this in Vercel dashboard or .env.local)
// Never commit actual connection strings to repo — use Vercel env vars instead
const dbUrl = process.env.DATABASE_URL;
if (!dbUrl) {
  console.error('❌ DATABASE_URL env var not set — cannot seed admin without DB connection');
  process.exit(1);
}

const pool = new Pool({
  connectionString: dbUrl
});

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminEmail || !adminPassword) {
    console.log('ADMIN_EMAIL or ADMIN_PASSWORD not set — skipping root admin seeding');
    await pool.end();
    process.exit(0);
  }

  const { rows } = await pool.query(
    'SELECT * FROM "admins" WHERE "email" = $1 LIMIT 1',
    [adminEmail]
  );

  if (rows.length > 0) {
    console.log('Root admin already exists:', adminEmail);
    await pool.query('UPDATE "admins" SET "is_root" = true WHERE "email" = $1', [adminEmail]);
    await pool.end();
    process.exit(0);
  }

  const hashedPassword = await bcrypt.hash(adminPassword, 10);
  await pool.query(
    'INSERT INTO "admins" ("email", "password_hash", "is_root") VALUES ($1, $2, true)',
    [adminEmail, hashedPassword]
  );

  console.log('Root admin created:', adminEmail);
  await pool.end();
  process.exit(0);
}

main().catch((err) => {
  console.error('Seed admin failed:', err.message || err);
  process.exit(1);
});
EOF