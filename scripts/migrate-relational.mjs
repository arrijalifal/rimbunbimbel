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

async function tableExists(tableName) {
  const rows = await sql`
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = ${tableName}
    LIMIT 1
  `;
  return rows.length > 0;
}

async function columnExists(tableName, columnName) {
  const rows = await sql`
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = ${tableName}
      AND column_name = ${columnName}
    LIMIT 1
  `;
  return rows.length > 0;
}

async function main() {
  console.log('1️⃣  Membuat tabel relasional (programs, mata_pelajaran, jadwal_mingguan)...');

  await sql`
    CREATE TABLE IF NOT EXISTS programs (
      id SERIAL PRIMARY KEY,
      nama TEXT NOT NULL UNIQUE
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS mata_pelajaran (
      id SERIAL PRIMARY KEY,
      program_id INTEGER NOT NULL REFERENCES programs(id) ON DELETE RESTRICT,
      nama TEXT NOT NULL,
      UNIQUE (program_id, nama)
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_mata_pelajaran_program
      ON mata_pelajaran (program_id)
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS jadwal_mingguan (
      id SERIAL PRIMARY KEY,
      minggu_ke INTEGER NOT NULL CHECK (minggu_ke BETWEEN 1 AND 4),
      hari TEXT NOT NULL,
      program_id INTEGER NOT NULL REFERENCES programs(id) ON DELETE RESTRICT,
      mapel_1_id INTEGER NOT NULL REFERENCES mata_pelajaran(id) ON DELETE RESTRICT,
      mapel_2_id INTEGER REFERENCES mata_pelajaran(id) ON DELETE SET NULL,
      UNIQUE (minggu_ke, hari, program_id)
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_jadwal_mingguan_lookup
      ON jadwal_mingguan (minggu_ke, program_id, hari)
  `;

  console.log('2️⃣  Mengisi master tabel programs...');
  for (const defaultProgram of ['Akademik SD/SMP', 'Bahasa Inggris', 'Calistung']) {
    await sql`
      INSERT INTO programs (nama)
      VALUES (${defaultProgram})
      ON CONFLICT (nama) DO NOTHING
    `;
  }

  const hasMuridProgramCol = await columnExists('murid', 'program');
  if (hasMuridProgramCol) {
    await sql`
      INSERT INTO programs (nama)
      SELECT DISTINCT TRIM(program)
      FROM murid
      WHERE TRIM(program) <> ''
      ON CONFLICT (nama) DO NOTHING
    `;
  }

  const hasPengumumanProgramCol = await columnExists('pengumuman', 'program');
  if (hasPengumumanProgramCol) {
    await sql`
      INSERT INTO programs (nama)
      SELECT DISTINCT TRIM(program)
      FROM pengumuman
      WHERE TRIM(program) <> ''
      ON CONFLICT (nama) DO NOTHING
    `;
  }

  const hasOldJadwalMapel = await tableExists('jadwal_mapel');
  if (hasOldJadwalMapel) {
    await sql`
      INSERT INTO programs (nama)
      SELECT DISTINCT TRIM(program)
      FROM jadwal_mapel
      WHERE TRIM(program) <> ''
      ON CONFLICT (nama) DO NOTHING
    `;

    console.log('3️⃣  Mengisi mata_pelajaran dan jadwal_mingguan dari jadwal_mapel...');
    await sql`
      INSERT INTO mata_pelajaran (program_id, nama)
      SELECT DISTINCT p.id, TRIM(jm.mapel_1)
      FROM jadwal_mapel jm
      JOIN programs p ON TRIM(jm.program) = p.nama
      WHERE TRIM(jm.mapel_1) <> ''
      ON CONFLICT (program_id, nama) DO NOTHING
    `;

    await sql`
      INSERT INTO mata_pelajaran (program_id, nama)
      SELECT DISTINCT p.id, TRIM(jm.mapel_2)
      FROM jadwal_mapel jm
      JOIN programs p ON TRIM(jm.program) = p.nama
      WHERE TRIM(jm.mapel_2) <> ''
      ON CONFLICT (program_id, nama) DO NOTHING
    `;

    const oldCountRes = await sql`SELECT COUNT(*)::int AS cnt FROM jadwal_mapel`;
    const oldCount = oldCountRes[0].cnt;

    await sql`
      INSERT INTO jadwal_mingguan (minggu_ke, hari, program_id, mapel_1_id, mapel_2_id)
      SELECT
        jm.minggu_ke,
        TRIM(jm.hari),
        p.id,
        m1.id,
        m2.id
      FROM jadwal_mapel jm
      JOIN programs p ON TRIM(jm.program) = p.nama
      JOIN mata_pelajaran m1 ON m1.program_id = p.id AND m1.nama = TRIM(jm.mapel_1)
      LEFT JOIN mata_pelajaran m2 ON m2.program_id = p.id AND m2.nama = TRIM(jm.mapel_2) AND TRIM(jm.mapel_2) <> ''
      ON CONFLICT (minggu_ke, hari, program_id) DO NOTHING
    `;

    const newCountRes = await sql`SELECT COUNT(*)::int AS cnt FROM jadwal_mingguan`;
    const newCount = newCountRes[0].cnt;
    if (newCount < oldCount) {
      throw new Error(`Jumlah jadwal_mingguan (${newCount}) lebih sedikit dari jadwal_mapel (${oldCount}). Membatalkan drop tabel.`);
    }

    await sql`DROP TABLE jadwal_mapel`;
    console.log(`   ✅ jadwal_mingguan dimigrasi (${newCount} baris) dan tabel jadwal_mapel lama dihapus.`);
  }

  const hasMuridProgramId = await columnExists('murid', 'program_id');
  if (hasMuridProgramCol && !hasMuridProgramId) {
    console.log('4️⃣  Mengubah murid.program -> murid.program_id...');
    await sql`ALTER TABLE murid ADD COLUMN program_id INTEGER REFERENCES programs(id) ON DELETE RESTRICT`;
    await sql`
      UPDATE murid m
      SET program_id = p.id
      FROM programs p
      WHERE TRIM(m.program) = p.nama
    `;
    const missing = await sql`
      SELECT COUNT(*)::int AS cnt
      FROM murid
      WHERE TRIM(program) <> '' AND program_id IS NULL
    `;
    if (missing[0].cnt > 0) {
      throw new Error(`Ada ${missing[0].cnt} baris murid yang gagal dipetakan ke program_id.`);
    }
    await sql`ALTER TABLE murid DROP COLUMN program`;
    await sql`CREATE INDEX IF NOT EXISTS idx_murid_program ON murid (program_id)`;
  }

  const hasPengumumanProgramId = await columnExists('pengumuman', 'program_id');
  if (hasPengumumanProgramCol && !hasPengumumanProgramId) {
    console.log('5️⃣  Mengubah pengumuman.program -> pengumuman.program_id...');
    await sql`ALTER TABLE pengumuman ADD COLUMN program_id INTEGER REFERENCES programs(id) ON DELETE RESTRICT`;
    await sql`
      UPDATE pengumuman pg
      SET program_id = p.id
      FROM programs p
      WHERE TRIM(pg.program) = p.nama
    `;
    const missing = await sql`
      SELECT COUNT(*)::int AS cnt
      FROM pengumuman
      WHERE program_id IS NULL
    `;
    if (missing[0].cnt > 0) {
      throw new Error(`Ada ${missing[0].cnt} baris pengumuman yang gagal dipetakan ke program_id.`);
    }
    await sql`ALTER TABLE pengumuman ALTER COLUMN program_id SET NOT NULL`;
    await sql`ALTER TABLE pengumuman DROP COLUMN program`;
    await sql`CREATE INDEX IF NOT EXISTS idx_pengumuman_program ON pengumuman (program_id)`;
  }

  console.log('=== Verifikasi Jumlah Baris ===');
  for (const t of ['programs', 'mata_pelajaran', 'jadwal_mingguan', 'murid', 'pengumuman']) {
    const res = await sql.query(`SELECT COUNT(*)::int AS count FROM ${t}`);
    console.log(`${t}: ${res[0].count}`);
  }
  console.log('🎉 Migrasi relasional selesai!');
}

main().catch((err) => {
  console.error('❌ Migrasi relasional gagal:', err);
  process.exit(1);
});
