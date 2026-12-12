import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { neon } from '@neondatabase/serverless';

// Load .env.local first (Next.js convention), then .env as fallback
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;

if (!connectionString) {
  console.error('❌ DATABASE_URL (atau POSTGRES_URL) tidak ditemukan.');
  console.error('   Jalankan `npx vercel env pull .env.local` atau salin DATABASE_URL ke file .env.local.');
  process.exit(1);
}

const schemaPath = path.resolve(process.cwd(), 'db/schema.sql');
const rawSql = fs.readFileSync(schemaPath, 'utf8');

// Strip single-line SQL comments and split into individual statements
const statements = rawSql
  .split('\n')
  .filter((line) => !line.trim().startsWith('--'))
  .join('\n')
  .split(';')
  .map((stmt) => stmt.trim())
  .filter(Boolean);

const sql = neon(connectionString);

async function main() {
  console.log(`🚀 Membuat ${statements.length} tabel & index di Neon PostgreSQL...`);

  for (const statement of statements) {
    await sql.query(statement);
  }

  console.log('✅ Semua tabel dan index berhasil dibuat!');
}

main().catch((err) => {
  console.error('❌ Gagal menginisialisasi database:', err);
  process.exit(1);
});
