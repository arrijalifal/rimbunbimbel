import path from 'node:path';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { neon } from '@neondatabase/serverless';

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!connectionString) {
  console.error('❌ DATABASE_URL tidak ditemukan.');
  process.exit(1);
}

const sql = neon(connectionString);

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
  console.log('1️⃣  Memastikan akun testing "muridenglish" ada di tabel murid...');
  const engProgRows = await sql`
    SELECT id FROM programs WHERE LOWER(nama) = LOWER('Bahasa Inggris') LIMIT 1
  `;
  if (engProgRows.length === 0) {
    throw new Error('Program "Bahasa Inggris" tidak ditemukan di tabel programs');
  }
  const engProgramId = Number(engProgRows[0].id);

  const hasMuridUserId = await columnExists('murid', 'user_id');
  if (!hasMuridUserId) {
    await sql`
      INSERT INTO murid (username, nama, kelas, program_id, jadwal_les, bergabung)
      VALUES ('muridenglish', 'Murid English', '-', ${engProgramId}, '-', '-')
      ON CONFLICT (username) DO NOTHING
    `;
  } else {
    const uRows = await sql`SELECT id FROM users WHERE username = 'muridenglish' LIMIT 1`;
    if (uRows.length > 0) {
      await sql`
        INSERT INTO murid (user_id, username, nama, kelas, program_id, jadwal_les, bergabung)
        VALUES (${Number(uRows[0].id)}, 'muridenglish', 'Murid English', '-', ${engProgramId}, '-', '-')
        ON CONFLICT (username) DO NOTHING
      `;
    }
  }

  console.log('2️⃣  Membuat akun users untuk murid yang belum memiliki akun (password default: 123)...');
  const missingUsers = await sql`
    SELECT m.username
    FROM murid m
    LEFT JOIN users u ON u.username = m.username
    WHERE u.username IS NULL
    ORDER BY m.id ASC
  `;

  if (missingUsers.length > 0) {
    const defaultHash = await bcrypt.hash('123', 10);
    const createdList = [];
    for (const row of missingUsers) {
      await sql`
        INSERT INTO users (username, password, role)
        VALUES (${row.username}, ${defaultHash}, 'Murid')
        ON CONFLICT (username) DO NOTHING
      `;
      createdList.push(row.username);
    }
    console.log('   ✅ Akun dibuat:', createdList.join(', '));
  } else {
    console.log('   ℹ️  Semua murid sudah memiliki akun di tabel users.');
  }

  console.log('3️⃣  Menambahkan relasi user_id pada murid & guru...');
  if (!(await columnExists('murid', 'user_id'))) {
    await sql`ALTER TABLE murid ADD COLUMN user_id INTEGER UNIQUE REFERENCES users(id) ON DELETE RESTRICT`;
    await sql`
      UPDATE murid m
      SET user_id = u.id
      FROM users u
      WHERE m.username = u.username
    `;
    const missing = await sql`SELECT COUNT(*)::int AS cnt FROM murid WHERE user_id IS NULL`;
    if (missing[0].cnt > 0) {
      throw new Error(`Ada ${missing[0].cnt} baris murid tanpa user_id.`);
    }
    await sql`ALTER TABLE murid ALTER COLUMN user_id SET NOT NULL`;
    console.log('   ✅ murid.user_id ditambahkan.');
  }

  if (!(await columnExists('guru', 'user_id'))) {
    await sql`ALTER TABLE guru ADD COLUMN user_id INTEGER UNIQUE REFERENCES users(id) ON DELETE SET NULL`;
    await sql`
      UPDATE guru g
      SET user_id = u.id
      FROM users u
      WHERE g.username = u.username
    `;
    console.log('   ✅ guru.user_id ditambahkan.');
  }

  console.log('4️⃣  Menambahkan mata pelajaran historis yang belum ada ke mata_pelajaran...');
  if (await columnExists('absensi', 'mapel')) {
    await sql`
      INSERT INTO mata_pelajaran (program_id, nama)
      SELECT DISTINCT m.program_id, TRIM(a.mapel)
      FROM absensi a
      JOIN murid m ON LOWER(m.username) = LOWER(a.username)
      LEFT JOIN mata_pelajaran mp
        ON mp.program_id = m.program_id
       AND LOWER(mp.nama) = LOWER(TRIM(a.mapel))
      WHERE m.program_id IS NOT NULL
        AND TRIM(a.mapel) <> ''
        AND TRIM(a.mapel) <> '-'
        AND mp.id IS NULL
      ON CONFLICT (program_id, nama) DO NOTHING
    `;
  }

  if (await columnExists('nilai_murid', 'mapel')) {
    await sql`
      INSERT INTO mata_pelajaran (program_id, nama)
      SELECT DISTINCT m.program_id, TRIM(n.mapel)
      FROM nilai_murid n
      JOIN murid m ON LOWER(m.username) = LOWER(n.username)
      LEFT JOIN mata_pelajaran mp
        ON mp.program_id = m.program_id
       AND LOWER(mp.nama) = LOWER(TRIM(n.mapel))
      WHERE m.program_id IS NOT NULL
        AND TRIM(n.mapel) <> ''
        AND TRIM(n.mapel) <> '-'
        AND mp.id IS NULL
      ON CONFLICT (program_id, nama) DO NOTHING
    `;
  }

  console.log('5️⃣  Migrasi jadwal_murid -> murid_id...');
  if ((await columnExists('jadwal_murid', 'username')) && !(await columnExists('jadwal_murid', 'murid_id'))) {
    await sql`ALTER TABLE jadwal_murid ADD COLUMN murid_id INTEGER REFERENCES murid(id) ON DELETE CASCADE`;
    await sql`
      UPDATE jadwal_murid j
      SET murid_id = m.id
      FROM murid m
      WHERE LOWER(j.username) = LOWER(m.username)
    `;
    const missing = await sql`SELECT COUNT(*)::int AS cnt FROM jadwal_murid WHERE murid_id IS NULL`;
    if (missing[0].cnt > 0) {
      throw new Error(`Ada ${missing[0].cnt} baris jadwal_murid tanpa murid_id.`);
    }
    await sql`ALTER TABLE jadwal_murid ALTER COLUMN murid_id SET NOT NULL`;
    await sql`DROP INDEX IF EXISTS idx_jadwal_murid_username`;
    await sql`ALTER TABLE jadwal_murid DROP COLUMN username`;
    await sql`CREATE INDEX IF NOT EXISTS idx_jadwal_murid_murid ON jadwal_murid (murid_id)`;
    console.log('   ✅ jadwal_murid dimigrasi.');
  }

  console.log('6️⃣  Migrasi absensi -> murid_id, mapel_id, verifikasi_oleh_id...');
  if ((await columnExists('absensi', 'username')) && !(await columnExists('absensi', 'murid_id'))) {
    await sql`ALTER TABLE absensi ADD COLUMN murid_id INTEGER REFERENCES murid(id) ON DELETE CASCADE`;
    await sql`ALTER TABLE absensi ADD COLUMN mapel_id INTEGER REFERENCES mata_pelajaran(id) ON DELETE RESTRICT`;
    await sql`ALTER TABLE absensi ADD COLUMN verifikasi_oleh_id INTEGER REFERENCES guru(id) ON DELETE SET NULL`;

    await sql`
      UPDATE absensi a
      SET murid_id = m.id
      FROM murid m
      WHERE LOWER(a.username) = LOWER(m.username)
    `;
    await sql`
      UPDATE absensi a
      SET mapel_id = mp.id
      FROM murid m, mata_pelajaran mp
      WHERE a.murid_id = m.id
        AND mp.program_id = m.program_id
        AND LOWER(mp.nama) = LOWER(TRIM(a.mapel))
        AND TRIM(a.mapel) <> ''
        AND TRIM(a.mapel) <> '-'
    `;
    await sql`
      UPDATE absensi a
      SET verifikasi_oleh_id = g.id
      FROM guru g
      WHERE a.verifikasi_oleh = g.username
        AND TRIM(a.verifikasi_oleh) <> ''
        AND TRIM(a.verifikasi_oleh) <> '-'
    `;

    const missingMurid = await sql`SELECT COUNT(*)::int AS cnt FROM absensi WHERE murid_id IS NULL`;
    const missingMapel = await sql`
      SELECT COUNT(*)::int AS cnt FROM absensi
      WHERE TRIM(mapel) <> '' AND TRIM(mapel) <> '-' AND mapel_id IS NULL
    `;
    const missingGuru = await sql`
      SELECT COUNT(*)::int AS cnt FROM absensi
      WHERE TRIM(verifikasi_oleh) <> '' AND TRIM(verifikasi_oleh) <> '-' AND verifikasi_oleh_id IS NULL
    `;
    if (missingMurid[0].cnt > 0 || missingMapel[0].cnt > 0 || missingGuru[0].cnt > 0) {
      throw new Error(
        `absensi backfill error: murid=${missingMurid[0].cnt}, mapel=${missingMapel[0].cnt}, guru=${missingGuru[0].cnt}`
      );
    }

    await sql`ALTER TABLE absensi ALTER COLUMN murid_id SET NOT NULL`;
    await sql`DROP INDEX IF EXISTS idx_absensi_username`;
    await sql`ALTER TABLE absensi DROP COLUMN username, DROP COLUMN mapel, DROP COLUMN verifikasi_oleh`;
    await sql`CREATE INDEX IF NOT EXISTS idx_absensi_murid ON absensi (murid_id)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_absensi_mapel ON absensi (mapel_id)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_absensi_verifikasi_oleh ON absensi (verifikasi_oleh_id)`;
    console.log('   ✅ absensi dimigrasi.');
  }

  console.log('7️⃣  Migrasi nilai_murid -> murid_id, mapel_id, pengajar_id...');
  if ((await columnExists('nilai_murid', 'username')) && !(await columnExists('nilai_murid', 'murid_id'))) {
    await sql`ALTER TABLE nilai_murid ADD COLUMN murid_id INTEGER REFERENCES murid(id) ON DELETE CASCADE`;
    await sql`ALTER TABLE nilai_murid ADD COLUMN mapel_id INTEGER REFERENCES mata_pelajaran(id) ON DELETE RESTRICT`;
    await sql`ALTER TABLE nilai_murid ADD COLUMN pengajar_id INTEGER REFERENCES guru(id) ON DELETE SET NULL`;

    await sql`
      UPDATE nilai_murid n
      SET murid_id = m.id
      FROM murid m
      WHERE LOWER(n.username) = LOWER(m.username)
    `;
    await sql`
      UPDATE nilai_murid n
      SET mapel_id = mp.id
      FROM murid m, mata_pelajaran mp
      WHERE n.murid_id = m.id
        AND mp.program_id = m.program_id
        AND LOWER(mp.nama) = LOWER(TRIM(n.mapel))
        AND TRIM(n.mapel) <> ''
        AND TRIM(n.mapel) <> '-'
    `;
    await sql`
      UPDATE nilai_murid n
      SET pengajar_id = g.id
      FROM guru g
      WHERE n.pengajar = g.username
        AND TRIM(n.pengajar) <> ''
        AND TRIM(n.pengajar) <> '-'
    `;

    const missingMurid = await sql`SELECT COUNT(*)::int AS cnt FROM nilai_murid WHERE murid_id IS NULL`;
    const missingMapel = await sql`
      SELECT COUNT(*)::int AS cnt FROM nilai_murid
      WHERE TRIM(mapel) <> '' AND TRIM(mapel) <> '-' AND mapel_id IS NULL
    `;
    const missingGuru = await sql`
      SELECT COUNT(*)::int AS cnt FROM nilai_murid
      WHERE TRIM(pengajar) <> '' AND TRIM(pengajar) <> '-' AND pengajar_id IS NULL
    `;
    if (missingMurid[0].cnt > 0 || missingMapel[0].cnt > 0 || missingGuru[0].cnt > 0) {
      throw new Error(
        `nilai_murid backfill error: murid=${missingMurid[0].cnt}, mapel=${missingMapel[0].cnt}, guru=${missingGuru[0].cnt}`
      );
    }

    await sql`ALTER TABLE nilai_murid ALTER COLUMN murid_id SET NOT NULL`;
    await sql`DROP INDEX IF EXISTS idx_nilai_murid_username`;
    await sql`ALTER TABLE nilai_murid DROP COLUMN username, DROP COLUMN mapel, DROP COLUMN pengajar`;
    await sql`CREATE INDEX IF NOT EXISTS idx_nilai_murid_murid ON nilai_murid (murid_id)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_nilai_murid_mapel ON nilai_murid (mapel_id)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_nilai_murid_pengajar ON nilai_murid (pengajar_id)`;
    console.log('   ✅ nilai_murid dimigrasi.');
  }

  console.log('=== Verifikasi Jumlah Baris ===');
  for (const t of [
    'users',
    'murid',
    'guru',
    'programs',
    'mata_pelajaran',
    'jadwal_mingguan',
    'jadwal_murid',
    'absensi',
    'nilai_murid',
    'pengumuman',
  ]) {
    const res = await sql.query(`SELECT COUNT(*)::int AS count FROM ${t}`);
    console.log(`${t}: ${res[0].count}`);
  }
  console.log('🎉 Migrasi relasional v2 selesai!');
}

main().catch((err) => {
  console.error('❌ Migrasi relasional v2 gagal:', err);
  process.exit(1);
});
