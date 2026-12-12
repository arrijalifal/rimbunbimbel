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
  console.log('1️⃣  Membuat tabel pembayaran_spp & index...');

  await sql`
    CREATE TABLE IF NOT EXISTS pembayaran_spp (
      id SERIAL PRIMARY KEY,
      murid_id INTEGER NOT NULL REFERENCES murid(id) ON DELETE CASCADE,
      bulan TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Lunas', 'Ditolak')),
      bukti_bayar TEXT NOT NULL,
      catatan_murid TEXT NOT NULL DEFAULT '',
      catatan_admin TEXT NOT NULL DEFAULT '',
      konfirmasi_oleh_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      confirmed_at TIMESTAMPTZ,
      UNIQUE (murid_id, bulan)
    )
  `;

  await sql`CREATE INDEX IF NOT EXISTS idx_pembayaran_spp_murid ON pembayaran_spp (murid_id)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_pembayaran_spp_bulan ON pembayaran_spp (bulan)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_pembayaran_spp_status ON pembayaran_spp (status)`;

  console.log('✅ Tabel pembayaran_spp berhasil dibuat!');
}

main().catch((err) => {
  console.error('❌ Migrasi pembayaran gagal:', err);
  process.exit(1);
});
