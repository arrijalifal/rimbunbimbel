import path from 'node:path';
import dotenv from 'dotenv';
import { neon } from '@neondatabase/serverless';

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!connectionString) {
  console.error('❌ DATABASE_URL tidak ditemukan.');
  process.exit(1);
}

const sql = neon(connectionString);

async function main() {
  console.log('1️⃣  Menambahkan kolom no_hp_ortu pada murid & bergabung pada guru...');
  await sql`ALTER TABLE murid ADD COLUMN IF NOT EXISTS no_hp_ortu TEXT NOT NULL DEFAULT '-'`;
  await sql`ALTER TABLE guru ADD COLUMN IF NOT EXISTS bergabung TEXT NOT NULL DEFAULT ''`;

  console.log('2️⃣  Mengubah role user "arrijal" menjadi Admin...');
  const updated = await sql`
    UPDATE users
    SET role = 'Admin'
    WHERE username = 'arrijal'
    RETURNING username, role
  `;

  if (updated.length === 0) {
    throw new Error('User "arrijal" tidak ditemukan di tabel users.');
  }

  console.log('   ✅ Updated user:', updated[0]);

  const muridCols = await sql`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'murid' AND column_name = 'no_hp_ortu'
  `;
  const guruCols = await sql`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'guru' AND column_name = 'bergabung'
  `;

  console.log('   ✅ murid.no_hp_ortu exists:', muridCols.length > 0);
  console.log('   ✅ guru.bergabung exists:', guruCols.length > 0);
  console.log('🎉 Migrasi Admin & kontak selesai!');
}

main().catch((err) => {
  console.error('❌ Migrasi gagal:', err);
  process.exit(1);
});
