import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { neon } from '@neondatabase/serverless';
import { GoogleSpreadsheet } from 'google-spreadsheet';
import { JWT } from 'google-auth-library';

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
const clientEmail = process.env.GOOGLE_CLIENT_EMAIL;
const privateKey = process.env.GOOGLE_PRIVATE_KEY;
const sheetId = process.env.GOOGLE_SHEET_ID;

if (!connectionString) {
  console.error('❌ DATABASE_URL tidak ditemukan di .env.local atau .env');
  process.exit(1);
}

if (!clientEmail || !privateKey || !sheetId) {
  console.error('❌ GOOGLE_CLIENT_EMAIL, GOOGLE_PRIVATE_KEY, dan GOOGLE_SHEET_ID wajib diisi di .env.local untuk migrasi data.');
  process.exit(1);
}

const sql = neon(connectionString);

function cell(row, key, fallback = '') {
  const value = row.get(key);
  if (value === undefined || value === null) return fallback;
  return String(value);
}

async function ensureSchema() {
  const schemaPath = path.resolve(process.cwd(), 'db/schema.sql');
  const rawSql = fs.readFileSync(schemaPath, 'utf8');
  const statements = rawSql
    .split('\n')
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n')
    .split(';')
    .map((stmt) => stmt.trim())
    .filter(Boolean);

  for (const statement of statements) {
    await sql.query(statement);
  }
}

async function main() {
  console.log('1️⃣  Memastikan tabel database sudah siap...');
  await ensureSchema();

  console.log('2️⃣  Menghubungkan ke Google Sheets...');
  const auth = new JWT({
    email: clientEmail,
    key: privateKey.replace(/\\n/g, '\n'),
    scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'],
  });

  const doc = new GoogleSpreadsheet(sheetId, auth);
  await doc.loadInfo();
  console.log(`   Spreadsheet ditemukan: "${doc.title}"`);

  // Sheet 0: Data Murid -> murid
  let count = 0;
  const muridRows = await doc.sheetsByIndex[0].getRows();
  for (const row of muridRows) {
    const username = cell(row, 'username').trim();
    if (!username) continue;
    await sql`
      INSERT INTO murid (username, nama, kelas, program, jadwal_les, bergabung)
      VALUES (
        ${username},
        ${cell(row, 'nama')},
        ${cell(row, 'kelas')},
        ${cell(row, 'program')},
        ${cell(row, 'jadwal_les')},
        ${cell(row, 'bergabung')}
      )
      ON CONFLICT (username) DO NOTHING
    `;
    count++;
  }
  console.log(`   ✅ murid: ${count} baris diproses`);

  // Sheet 1: Data Guru -> guru
  count = 0;
  const guruRows = await doc.sheetsByIndex[1].getRows();
  for (const row of guruRows) {
    const username = cell(row, 'username').trim();
    if (!username) continue;
    await sql`
      INSERT INTO guru (username, nama, no_hp, email)
      VALUES (
        ${username},
        ${cell(row, 'nama')},
        ${cell(row, 'no_hp', '-') || '-'},
        ${cell(row, 'email', '-') || '-'}
      )
      ON CONFLICT (username) DO NOTHING
    `;
    count++;
  }
  console.log(`   ✅ guru: ${count} baris diproses`);

  // Sheet 2: Login -> users
  count = 0;
  const userRows = await doc.sheetsByIndex[2].getRows();
  for (const row of userRows) {
    const username = cell(row, 'username').trim();
    const password = cell(row, 'password');
    if (!username || !password) continue;
    await sql`
      INSERT INTO users (username, password, role)
      VALUES (
        ${username},
        ${password},
        ${cell(row, 'role', 'Murid') || 'Murid'}
      )
      ON CONFLICT (username) DO NOTHING
    `;
    count++;
  }
  console.log(`   ✅ users: ${count} baris diproses`);

  // Sheet 3: Jadwal Murid -> jadwal_murid
  count = 0;
  const jadwalMuridRows = await doc.sheetsByIndex[3].getRows();
  for (const row of jadwalMuridRows) {
    const username = cell(row, 'username').trim();
    if (!username) continue;
    await sql`
      INSERT INTO jadwal_murid (username, hari, jam)
      VALUES (
        ${username},
        ${cell(row, 'hari')},
        ${cell(row, 'jam')}
      )
    `;
    count++;
  }
  console.log(`   ✅ jadwal_murid: ${count} baris disalin`);

  // Sheet 4: Jadwal Mapel -> jadwal_mapel
  count = 0;
  const jadwalMapelRows = await doc.sheetsByIndex[4].getRows();
  for (const row of jadwalMapelRows) {
    const mingguKe = parseInt(cell(row, 'minggu_ke'), 10);
    const hari = cell(row, 'hari').trim();
    const program = cell(row, 'program').trim();
    if (Number.isNaN(mingguKe) || !hari || !program) continue;
    await sql`
      INSERT INTO jadwal_mapel (minggu_ke, hari, program, mapel_1, mapel_2)
      VALUES (
        ${mingguKe},
        ${hari},
        ${program},
        ${cell(row, 'mapel_1')},
        ${cell(row, 'mapel_2')}
      )
    `;
    count++;
  }
  console.log(`   ✅ jadwal_mapel: ${count} baris disalin`);

  // Sheet 5: Absensi -> absensi
  count = 0;
  const absensiRows = await doc.sheetsByIndex[5].getRows();
  for (const row of absensiRows) {
    const username = cell(row, 'username').trim();
    if (!username) continue;
    await sql`
      INSERT INTO absensi (username, tanggal, hari, jam, mapel, status, verifikasi_oleh)
      VALUES (
        ${username},
        ${cell(row, 'tanggal')},
        ${cell(row, 'hari')},
        ${cell(row, 'jam')},
        ${cell(row, 'mapel', '-') || '-'},
        ${cell(row, 'status', 'Pending') || 'Pending'},
        ${cell(row, 'verifikasi_oleh', '-') || '-'}
      )
    `;
    count++;
  }
  console.log(`   ✅ absensi: ${count} baris disalin`);

  // Sheet 6: Nilai Murid -> nilai_murid
  count = 0;
  const nilaiRows = await doc.sheetsByIndex[6].getRows();
  for (const row of nilaiRows) {
    const username = cell(row, 'username').trim();
    if (!username) continue;
    await sql`
      INSERT INTO nilai_murid (username, tanggal, hari, mapel, pengajar, nilai, predikat, catatan)
      VALUES (
        ${username},
        ${cell(row, 'tanggal')},
        ${cell(row, 'hari')},
        ${cell(row, 'mapel')},
        ${cell(row, 'pengajar', '-') || '-'},
        ${cell(row, 'nilai', '-') || '-'},
        ${cell(row, 'predikat', '-') || '-'},
        ${cell(row, 'catatan', '-') || '-'}
      )
    `;
    count++;
  }
  console.log(`   ✅ nilai_murid: ${count} baris disalin`);

  // Sheet 7: Pengumuman -> pengumuman
  count = 0;
  const pengumumanRows = await doc.sheetsByIndex[7].getRows();
  for (const row of pengumumanRows) {
    const text = cell(row, 'pengumuman').trim();
    if (!text) continue;
    await sql`
      INSERT INTO pengumuman (timestamp, program, pengumuman)
      VALUES (
        ${cell(row, 'timestamp')},
        ${cell(row, 'program')},
        ${text}
      )
    `;
    count++;
  }
  console.log(`   ✅ pengumuman: ${count} baris disalin`);

  console.log('🎉 Migrasi data Google Sheets ke Neon PostgreSQL selesai!');
}

main().catch((err) => {
  console.error('❌ Migrasi gagal:', err);
  process.exit(1);
});
