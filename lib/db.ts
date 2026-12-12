import { neon, type NeonQueryFunction } from '@neondatabase/serverless';
import bcrypt from 'bcryptjs';
import type { UserRole } from '@/lib/roles';

let cachedSql: NeonQueryFunction<false, false> | null = null;

function getSql(): NeonQueryFunction<false, false> {
  if (cachedSql) return cachedSql;
  const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL tidak ditemukan di environment variables');
  }
  cachedSql = neon(connectionString);
  return cachedSql;
}

// ===== MURID =====
export async function getMuridByUsername(username: string) {
  try {
    const sql = getSql();
    const rows = await sql`
      SELECT
        m.username,
        m.nama,
        m.kelas,
        COALESCE(p.nama, '') AS program,
        m.program_id,
        m.jadwal_les,
        m.no_hp_ortu,
        m.bergabung
      FROM murid m
      LEFT JOIN programs p ON m.program_id = p.id
      WHERE m.username = ${username}
      LIMIT 1
    `;
    if (rows.length === 0) return null;

    const row = rows[0];
    return {
      username: String(row.username ?? ''),
      nama: String(row.nama ?? ''),
      kelas: String(row.kelas ?? ''),
      program: String(row.program ?? ''),
      program_id: row.program_id !== null && row.program_id !== undefined ? Number(row.program_id) : null,
      jadwal_les: String(row.jadwal_les ?? ''),
      no_hp_ortu: String(row.no_hp_ortu || '-'),
      bergabung: String(row.bergabung ?? ''),
    };
  } catch (error) {
    console.error('Error reading murid data:', error);
    throw new Error('Gagal membaca data murid');
  }
}

export async function getProfilByUsername(username: string) {
  return getMuridByUsername(username);
}

export async function getAllMurid() {
  try {
    const sql = getSql();
    const rows = await sql`
      SELECT
        m.username,
        m.nama,
        m.kelas,
        COALESCE(p.nama, '') AS program,
        m.program_id,
        m.no_hp_ortu
      FROM murid m
      LEFT JOIN programs p ON m.program_id = p.id
      ORDER BY m.id ASC
    `;
    return rows.map(row => ({
      username: String(row.username ?? ''),
      nama: String(row.nama ?? ''),
      kelas: String(row.kelas ?? ''),
      program: String(row.program ?? ''),
      program_id: row.program_id !== null && row.program_id !== undefined ? Number(row.program_id) : null,
      no_hp_ortu: String(row.no_hp_ortu || '-'),
    }));
  } catch (error) {
    console.error('Error reading all murid:', error);
    throw new Error('Gagal membaca data semua murid');
  }
}

// ===== GURU =====
export async function getGuruByUsername(username: string) {
  try {
    const sql = getSql();
    const rows = await sql`
      SELECT username, nama, no_hp, email, bergabung
      FROM guru
      WHERE username = ${username}
      LIMIT 1
    `;
    if (rows.length === 0) return null;

    const row = rows[0];
    return {
      username: String(row.username ?? ''),
      nama: String(row.nama ?? ''),
      no_hp: String(row.no_hp || '-'),
      email: String(row.email || '-'),
      bergabung: String(row.bergabung || '-'),
    };
  } catch (error) {
    console.error('Error reading guru data:', error);
    throw new Error('Gagal membaca data guru dari database');
  }
}

export async function updateMuridContact(username: string, noHpOrtu: string): Promise<boolean> {
  try {
    const sql = getSql();
    const rows = await sql`
      UPDATE murid
      SET no_hp_ortu = ${noHpOrtu || '-'}
      WHERE username = ${username}
      RETURNING id
    `;
    return rows.length > 0;
  } catch (error) {
    console.error('Error updating murid contact:', error);
    throw new Error('Gagal mengupdate kontak orang tua');
  }
}

export async function updateGuruContact(
  username: string,
  noHp: string,
  email: string
): Promise<boolean> {
  try {
    const sql = getSql();
    const rows = await sql`
      UPDATE guru
      SET no_hp = ${noHp || '-'},
          email = ${email || '-'}
      WHERE username = ${username}
      RETURNING id
    `;
    return rows.length > 0;
  } catch (error) {
    console.error('Error updating guru contact:', error);
    throw new Error('Gagal mengupdate kontak');
  }
}

const MONTHS_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function formatCurrentMonthYearIndo(): string {
  const now = new Date();
  return `${MONTHS_ID[now.getMonth()]} ${now.getFullYear()}`;
}

export interface ManagedUserRow {
  id: number;
  username: string;
  role: UserRole;
  nama: string;
  bergabung: string;
  kelas: string;
  program_id: number | null;
  program: string;
  jadwal_les: string;
  no_hp_ortu: string;
  no_hp: string;
  email: string;
}

function normalizeManagedUserRow(row: Record<string, unknown>): ManagedUserRow {
  const roleVal = String(row.role || 'Murid');
  const role: UserRole =
    roleVal === 'Admin' || roleVal === 'Guru' ? roleVal : 'Murid';

  return {
    id: Number(row.id),
    username: String(row.username ?? ''),
    role,
    nama: String(row.nama || row.username || ''),
    bergabung: String(row.bergabung || '-'),
    kelas: String(row.kelas ?? ''),
    program_id:
      row.program_id !== null && row.program_id !== undefined
        ? Number(row.program_id)
        : null,
    program: String(row.program ?? ''),
    jadwal_les: String(row.jadwal_les ?? ''),
    no_hp_ortu: String(row.no_hp_ortu || '-'),
    no_hp: String(row.no_hp || '-'),
    email: String(row.email || '-'),
  };
}

async function getUserWithDetailsById(userId: number): Promise<ManagedUserRow | null> {
  const sql = getSql();
  const rows = await sql`
    SELECT
      u.id,
      u.username,
      u.role,
      COALESCE(NULLIF(m.nama, ''), NULLIF(g.nama, ''), u.username) AS nama,
      COALESCE(NULLIF(m.bergabung, ''), NULLIF(g.bergabung, ''), '-') AS bergabung,
      COALESCE(m.kelas, '') AS kelas,
      m.program_id,
      COALESCE(p.nama, '') AS program,
      COALESCE(m.jadwal_les, '') AS jadwal_les,
      COALESCE(m.no_hp_ortu, '-') AS no_hp_ortu,
      COALESCE(g.no_hp, '-') AS no_hp,
      COALESCE(g.email, '-') AS email
    FROM users u
    LEFT JOIN murid m ON m.user_id = u.id
    LEFT JOIN programs p ON m.program_id = p.id
    LEFT JOIN guru g ON g.user_id = u.id
    WHERE u.id = ${userId}
    LIMIT 1
  `;
  if (rows.length === 0) return null;
  return normalizeManagedUserRow(rows[0]);
}

export async function getAllUsersWithDetails(): Promise<ManagedUserRow[]> {
  try {
    const sql = getSql();
    const rows = await sql`
      SELECT
        u.id,
        u.username,
        u.role,
        COALESCE(NULLIF(m.nama, ''), NULLIF(g.nama, ''), u.username) AS nama,
        COALESCE(NULLIF(m.bergabung, ''), NULLIF(g.bergabung, ''), '-') AS bergabung,
        COALESCE(m.kelas, '') AS kelas,
        m.program_id,
        COALESCE(p.nama, '') AS program,
        COALESCE(m.jadwal_les, '') AS jadwal_les,
        COALESCE(m.no_hp_ortu, '-') AS no_hp_ortu,
        COALESCE(g.no_hp, '-') AS no_hp,
        COALESCE(g.email, '-') AS email
      FROM users u
      LEFT JOIN murid m ON m.user_id = u.id
      LEFT JOIN programs p ON m.program_id = p.id
      LEFT JOIN guru g ON g.user_id = u.id
      ORDER BY CASE u.role WHEN 'Admin' THEN 1 WHEN 'Guru' THEN 2 ELSE 3 END, u.id ASC
    `;
    return rows.map(normalizeManagedUserRow);
  } catch (error) {
    console.error('Error reading all users with details:', error);
    throw new Error('Gagal membaca daftar pengguna');
  }
}

export async function createUserWithProfile(data: {
  username: string;
  password: string;
  role: UserRole;
  nama: string;
  kelas?: string;
  program_id?: number | null;
  jadwal_les?: string;
  no_hp_ortu?: string;
  no_hp?: string;
  email?: string;
}): Promise<ManagedUserRow> {
  const sql = getSql();
  const hashed = await bcrypt.hash(data.password, 10);
  const bergabung = formatCurrentMonthYearIndo();

  const inserted = await sql`
    INSERT INTO users (username, password, role)
    VALUES (${data.username}, ${hashed}, ${data.role})
    RETURNING id
  `;
  const userId = Number(inserted[0].id);

  if (data.role === 'Murid') {
    await sql`
      INSERT INTO murid (user_id, username, nama, kelas, program_id, jadwal_les, no_hp_ortu, bergabung)
      VALUES (
        ${userId},
        ${data.username},
        ${data.nama},
        ${data.kelas || ''},
        ${data.program_id ?? null},
        ${data.jadwal_les || ''},
        ${data.no_hp_ortu || '-'},
        ${bergabung}
      )
    `;
  } else {
    await sql`
      INSERT INTO guru (user_id, username, nama, no_hp, email, bergabung)
      VALUES (
        ${userId},
        ${data.username},
        ${data.nama},
        ${data.no_hp || '-'},
        ${data.email || '-'},
        ${bergabung}
      )
    `;
  }

  const created = await getUserWithDetailsById(userId);
  if (!created) throw new Error('Gagal membaca data pengguna baru');
  return created;
}

export async function updateUserWithProfile(
  userId: number,
  data: {
    role: UserRole;
    nama: string;
    password?: string;
    kelas?: string;
    program_id?: number | null;
    jadwal_les?: string;
    no_hp_ortu?: string;
    no_hp?: string;
    email?: string;
  }
): Promise<ManagedUserRow | null> {
  const sql = getSql();
  const existing = await sql`
    SELECT id, username
    FROM users
    WHERE id = ${userId}
    LIMIT 1
  `;
  if (existing.length === 0) return null;

  const username = String(existing[0].username);

  if (data.password && data.password.trim().length > 0) {
    const hashed = await bcrypt.hash(data.password.trim(), 10);
    await sql`
      UPDATE users
      SET role = ${data.role},
          password = ${hashed}
      WHERE id = ${userId}
    `;
  } else {
    await sql`
      UPDATE users
      SET role = ${data.role}
      WHERE id = ${userId}
    `;
  }

  if (data.role === 'Murid') {
    const muridRows = await sql`SELECT id FROM murid WHERE user_id = ${userId} LIMIT 1`;
    if (muridRows.length > 0) {
      await sql`
        UPDATE murid
        SET nama = ${data.nama},
            kelas = ${data.kelas ?? ''},
            program_id = ${data.program_id ?? null},
            jadwal_les = ${data.jadwal_les ?? ''},
            no_hp_ortu = ${data.no_hp_ortu || '-'}
        WHERE user_id = ${userId}
      `;
    } else {
      await sql`
        INSERT INTO murid (user_id, username, nama, kelas, program_id, jadwal_les, no_hp_ortu, bergabung)
        VALUES (
          ${userId},
          ${username},
          ${data.nama},
          ${data.kelas ?? ''},
          ${data.program_id ?? null},
          ${data.jadwal_les ?? ''},
          ${data.no_hp_ortu || '-'},
          ${formatCurrentMonthYearIndo()}
        )
      `;
    }
  } else {
    const guruRows = await sql`SELECT id FROM guru WHERE user_id = ${userId} LIMIT 1`;
    if (guruRows.length > 0) {
      await sql`
        UPDATE guru
        SET nama = ${data.nama},
            no_hp = ${data.no_hp || '-'},
            email = ${data.email || '-'}
        WHERE user_id = ${userId}
      `;
    } else {
      await sql`
        INSERT INTO guru (user_id, username, nama, no_hp, email, bergabung)
        VALUES (
          ${userId},
          ${username},
          ${data.nama},
          ${data.no_hp || '-'},
          ${data.email || '-'},
          ${formatCurrentMonthYearIndo()}
        )
      `;
    }
  }

  return getUserWithDetailsById(userId);
}

// ===== USERS / LOGIN =====
export async function getUsers() {
  try {
    const sql = getSql();
    const rows = await sql`
      SELECT username, password, role
      FROM users
      ORDER BY id ASC
    `;
    return rows.map(row => ({
      username: String(row.username ?? ''),
      password: String(row.password ?? ''),
      role: String(row.role || 'Murid'),
    }));
  } catch (error) {
    console.error('Error reading users:', error);
    throw new Error('Gagal membaca data pengguna');
  }
}

export async function findUserByUsername(username: string) {
  try {
    const sql = getSql();
    const rows = await sql`
      SELECT username, password, role
      FROM users
      WHERE username = ${username}
      LIMIT 1
    `;
    if (rows.length === 0) return null;

    const row = rows[0];
    return {
      username: String(row.username ?? ''),
      password: String(row.password ?? ''),
      role: String(row.role || 'Murid'),
    };
  } catch (error) {
    console.error('Error finding user:', error);
    throw new Error('Gagal membaca data pengguna');
  }
}

export async function updateUserPassword(username: string, hashedPassword: string) {
  try {
    const sql = getSql();
    const rows = await sql`
      UPDATE users
      SET password = ${hashedPassword}
      WHERE username = ${username}
      RETURNING id
    `;
    return rows.length > 0;
  } catch (error) {
    console.error('Error updating password:', error);
    throw new Error('Gagal mengupdate password');
  }
}

// ===== JADWAL MURID =====
export async function getJadwalMurid(username: string) {
  try {
    const sql = getSql();
    const rows = await sql`
      SELECT jm.hari, jm.jam
      FROM jadwal_murid jm
      JOIN murid m ON jm.murid_id = m.id
      WHERE LOWER(m.username) = LOWER(${username})
      ORDER BY jm.id ASC
    `;
    return rows.map(row => ({
      hari: String(row.hari ?? ''),
      jam: String(row.jam ?? ''),
    }));
  } catch (error) {
    console.error('Error reading jadwal murid:', error);
    throw new Error('Gagal membaca jadwal murid');
  }
}

// ===== PROGRAMS =====
export interface ProgramRow {
  id: number;
  nama: string;
  jumlah_mapel: number;
  jumlah_murid: number;
}

export async function getAllPrograms(): Promise<ProgramRow[]> {
  try {
    const sql = getSql();
    const rows = await sql`
      SELECT
        p.id,
        p.nama,
        COUNT(DISTINCT mp.id)::int AS jumlah_mapel,
        COUNT(DISTINCT m.id)::int AS jumlah_murid
      FROM programs p
      LEFT JOIN mata_pelajaran mp ON mp.program_id = p.id
      LEFT JOIN murid m ON m.program_id = p.id
      GROUP BY p.id, p.nama
      ORDER BY p.nama ASC
    `;
    return rows.map(row => ({
      id: Number(row.id),
      nama: String(row.nama ?? ''),
      jumlah_mapel: Number(row.jumlah_mapel ?? 0),
      jumlah_murid: Number(row.jumlah_murid ?? 0),
    }));
  } catch (error) {
    console.error('Error reading programs:', error);
    throw new Error('Gagal membaca data program');
  }
}

export async function addProgram(nama: string): Promise<ProgramRow> {
  const sql = getSql();
  const rows = await sql`
    INSERT INTO programs (nama)
    VALUES (${nama})
    RETURNING id, nama
  `;
  return {
    id: Number(rows[0].id),
    nama: String(rows[0].nama ?? ''),
    jumlah_mapel: 0,
    jumlah_murid: 0,
  };
}

export async function updateProgram(id: number, nama: string): Promise<{ id: number; nama: string } | null> {
  const sql = getSql();
  const rows = await sql`
    UPDATE programs
    SET nama = ${nama}
    WHERE id = ${id}
    RETURNING id, nama
  `;
  if (rows.length === 0) return null;
  return {
    id: Number(rows[0].id),
    nama: String(rows[0].nama ?? ''),
  };
}

export async function deleteProgram(id: number): Promise<boolean> {
  const sql = getSql();
  const rows = await sql`
    DELETE FROM programs
    WHERE id = ${id}
    RETURNING id
  `;
  return rows.length > 0;
}

// ===== MATA PELAJARAN =====
export interface MataPelajaranRow {
  id: number;
  program_id: number;
  program: string;
  nama: string;
}

function normalizeMataPelajaranRow(row: Record<string, unknown>): MataPelajaranRow {
  return {
    id: Number(row.id),
    program_id: Number(row.program_id),
    program: String(row.program ?? ''),
    nama: String(row.nama ?? ''),
  };
}

export async function getAllMataPelajaran(programId?: number): Promise<MataPelajaranRow[]> {
  try {
    const sql = getSql();
    const rows = programId
      ? await sql`
          SELECT mp.id, mp.program_id, p.nama AS program, mp.nama
          FROM mata_pelajaran mp
          JOIN programs p ON mp.program_id = p.id
          WHERE mp.program_id = ${programId}
          ORDER BY mp.nama ASC
        `
      : await sql`
          SELECT mp.id, mp.program_id, p.nama AS program, mp.nama
          FROM mata_pelajaran mp
          JOIN programs p ON mp.program_id = p.id
          ORDER BY p.nama ASC, mp.nama ASC
        `;
    return rows.map(normalizeMataPelajaranRow);
  } catch (error) {
    console.error('Error reading mata pelajaran:', error);
    throw new Error('Gagal membaca data mata pelajaran');
  }
}

export async function addMataPelajaran(programId: number, nama: string): Promise<MataPelajaranRow> {
  const sql = getSql();
  const inserted = await sql`
    INSERT INTO mata_pelajaran (program_id, nama)
    VALUES (${programId}, ${nama})
    RETURNING id
  `;
  const id = Number(inserted[0].id);
  const rows = await sql`
    SELECT mp.id, mp.program_id, p.nama AS program, mp.nama
    FROM mata_pelajaran mp
    JOIN programs p ON mp.program_id = p.id
    WHERE mp.id = ${id}
    LIMIT 1
  `;
  return normalizeMataPelajaranRow(rows[0]);
}

export async function updateMataPelajaran(
  id: number,
  programId: number,
  nama: string
): Promise<MataPelajaranRow | null> {
  const sql = getSql();
  const updated = await sql`
    UPDATE mata_pelajaran
    SET program_id = ${programId},
        nama = ${nama}
    WHERE id = ${id}
    RETURNING id
  `;
  if (updated.length === 0) return null;

  const rows = await sql`
    SELECT mp.id, mp.program_id, p.nama AS program, mp.nama
    FROM mata_pelajaran mp
    JOIN programs p ON mp.program_id = p.id
    WHERE mp.id = ${id}
    LIMIT 1
  `;
  return normalizeMataPelajaranRow(rows[0]);
}

export async function deleteMataPelajaran(id: number): Promise<boolean> {
  const sql = getSql();
  const rows = await sql`
    DELETE FROM mata_pelajaran
    WHERE id = ${id}
    RETURNING id
  `;
  return rows.length > 0;
}

// ===== JADWAL MINGGUAN =====
export async function getJadwalMapel(mingguKe: number, hari: string, program: string) {
  try {
    const sql = getSql();
    const rows = await sql`
      SELECT
        m1.nama AS mapel_1,
        COALESCE(m2.nama, '') AS mapel_2
      FROM jadwal_mingguan jm
      JOIN programs p ON jm.program_id = p.id
      JOIN mata_pelajaran m1 ON jm.mapel_1_id = m1.id
      LEFT JOIN mata_pelajaran m2 ON jm.mapel_2_id = m2.id
      WHERE jm.minggu_ke = ${mingguKe}
        AND jm.hari = ${hari}
        AND p.nama = ${program}
      ORDER BY jm.id ASC
    `;
    return rows.map(row => ({
      mapel_1: String(row.mapel_1 ?? ''),
      mapel_2: String(row.mapel_2 ?? ''),
    }));
  } catch (error) {
    console.error('Error reading jadwal mapel:', error);
    throw new Error('Gagal membaca jadwal mapel');
  }
}

export async function getJadwalMapelByMingguProgram(mingguKe: number, program: string) {
  try {
    const sql = getSql();
    const rows = await sql`
      SELECT
        jm.minggu_ke,
        jm.hari,
        p.nama AS program,
        m1.nama AS mapel_1,
        COALESCE(m2.nama, '') AS mapel_2
      FROM jadwal_mingguan jm
      JOIN programs p ON jm.program_id = p.id
      JOIN mata_pelajaran m1 ON jm.mapel_1_id = m1.id
      LEFT JOIN mata_pelajaran m2 ON jm.mapel_2_id = m2.id
      WHERE jm.minggu_ke = ${mingguKe}
        AND p.nama = ${program}
      ORDER BY jm.id ASC
    `;
    return rows.map(row => ({
      minggu_ke: Number(row.minggu_ke),
      hari: String(row.hari ?? ''),
      program: String(row.program ?? ''),
      mapel_1: String(row.mapel_1 ?? ''),
      mapel_2: String(row.mapel_2 ?? ''),
    }));
  } catch (error) {
    console.error('Error reading jadwal mapel by minggu/program:', error);
    throw new Error('Gagal membaca jadwal mapel');
  }
}

export interface JadwalMapelRow {
  id: number;
  minggu_ke: number;
  hari: string;
  program_id: number;
  program: string;
  mapel_1_id: number;
  mapel_1: string;
  mapel_2_id: number | null;
  mapel_2: string;
}

function normalizeJadwalMapelRow(row: Record<string, unknown>): JadwalMapelRow {
  return {
    id: Number(row.id),
    minggu_ke: Number(row.minggu_ke),
    hari: String(row.hari ?? ''),
    program_id: Number(row.program_id),
    program: String(row.program ?? ''),
    mapel_1_id: Number(row.mapel_1_id),
    mapel_1: String(row.mapel_1 ?? ''),
    mapel_2_id: row.mapel_2_id !== null && row.mapel_2_id !== undefined ? Number(row.mapel_2_id) : null,
    mapel_2: String(row.mapel_2 ?? ''),
  };
}

async function getJadwalMingguanById(id: number): Promise<JadwalMapelRow | null> {
  const sql = getSql();
  const rows = await sql`
    SELECT
      jm.id,
      jm.minggu_ke,
      jm.hari,
      jm.program_id,
      p.nama AS program,
      jm.mapel_1_id,
      m1.nama AS mapel_1,
      jm.mapel_2_id,
      COALESCE(m2.nama, '') AS mapel_2
    FROM jadwal_mingguan jm
    JOIN programs p ON jm.program_id = p.id
    JOIN mata_pelajaran m1 ON jm.mapel_1_id = m1.id
    LEFT JOIN mata_pelajaran m2 ON jm.mapel_2_id = m2.id
    WHERE jm.id = ${id}
    LIMIT 1
  `;
  if (rows.length === 0) return null;
  return normalizeJadwalMapelRow(rows[0]);
}

async function validateMapelBelongsToProgram(
  programId: number,
  mapel1Id: number,
  mapel2Id: number | null
) {
  const sql = getSql();
  const ids = mapel2Id ? [mapel1Id, mapel2Id] : [mapel1Id];
  const rows = await sql`
    SELECT id
    FROM mata_pelajaran
    WHERE program_id = ${programId}
      AND id = ANY(${ids})
  `;
  const foundIds = new Set(rows.map(r => Number(r.id)));
  if (!foundIds.has(mapel1Id) || (mapel2Id !== null && !foundIds.has(mapel2Id))) {
    throw new Error('Mata pelajaran tidak sesuai dengan program yang dipilih');
  }
}

export async function getAllJadwalMapel(): Promise<JadwalMapelRow[]> {
  try {
    const sql = getSql();
    const rows = await sql`
      SELECT
        jm.id,
        jm.minggu_ke,
        jm.hari,
        jm.program_id,
        p.nama AS program,
        jm.mapel_1_id,
        m1.nama AS mapel_1,
        jm.mapel_2_id,
        COALESCE(m2.nama, '') AS mapel_2
      FROM jadwal_mingguan jm
      JOIN programs p ON jm.program_id = p.id
      JOIN mata_pelajaran m1 ON jm.mapel_1_id = m1.id
      LEFT JOIN mata_pelajaran m2 ON jm.mapel_2_id = m2.id
      ORDER BY jm.minggu_ke ASC, p.nama ASC, jm.id ASC
    `;
    return rows.map(normalizeJadwalMapelRow);
  } catch (error) {
    console.error('Error reading all jadwal mapel:', error);
    throw new Error('Gagal membaca semua jadwal mapel');
  }
}

export async function upsertJadwalMapel(data: {
  minggu_ke: number;
  hari: string;
  program_id: number;
  mapel_1_id: number;
  mapel_2_id: number | null;
}): Promise<JadwalMapelRow> {
  await validateMapelBelongsToProgram(data.program_id, data.mapel_1_id, data.mapel_2_id);
  const sql = getSql();
  const rows = await sql`
    INSERT INTO jadwal_mingguan (minggu_ke, hari, program_id, mapel_1_id, mapel_2_id)
    VALUES (${data.minggu_ke}, ${data.hari}, ${data.program_id}, ${data.mapel_1_id}, ${data.mapel_2_id})
    ON CONFLICT (minggu_ke, hari, program_id) DO UPDATE
    SET mapel_1_id = EXCLUDED.mapel_1_id,
        mapel_2_id = EXCLUDED.mapel_2_id
    RETURNING id
  `;
  const row = await getJadwalMingguanById(Number(rows[0].id));
  if (!row) throw new Error('Gagal membaca jadwal yang disimpan');
  return row;
}

export async function updateJadwalMapel(
  id: number,
  data: {
    minggu_ke: number;
    hari: string;
    program_id: number;
    mapel_1_id: number;
    mapel_2_id: number | null;
  }
): Promise<JadwalMapelRow | null> {
  await validateMapelBelongsToProgram(data.program_id, data.mapel_1_id, data.mapel_2_id);
  const sql = getSql();
  const rows = await sql`
    UPDATE jadwal_mingguan
    SET minggu_ke = ${data.minggu_ke},
        hari = ${data.hari},
        program_id = ${data.program_id},
        mapel_1_id = ${data.mapel_1_id},
        mapel_2_id = ${data.mapel_2_id}
    WHERE id = ${id}
    RETURNING id
  `;
  if (rows.length === 0) return null;
  return getJadwalMingguanById(id);
}

export async function deleteJadwalMapel(id: number): Promise<boolean> {
  const sql = getSql();
  const rows = await sql`
    DELETE FROM jadwal_mingguan
    WHERE id = ${id}
    RETURNING id
  `;
  return rows.length > 0;
}

// ===== RELATIONAL ID RESOLVERS =====
async function resolveMurid(username: string): Promise<{ id: number; program_id: number | null }> {
  const sql = getSql();
  const rows = await sql`
    SELECT id, program_id
    FROM murid
    WHERE LOWER(username) = LOWER(${username})
    LIMIT 1
  `;
  if (rows.length === 0) {
    throw new Error(`Murid "${username}" tidak ditemukan`);
  }
  return {
    id: Number(rows[0].id),
    program_id:
      rows[0].program_id !== null && rows[0].program_id !== undefined
        ? Number(rows[0].program_id)
        : null,
  };
}

async function resolveGuruId(username: string): Promise<number | null> {
  const trimmed = username.trim();
  if (!trimmed || trimmed === '-') return null;
  const sql = getSql();
  const rows = await sql`
    SELECT id
    FROM guru
    WHERE LOWER(username) = LOWER(${trimmed})
    LIMIT 1
  `;
  if (rows.length === 0) return null;
  return Number(rows[0].id);
}

async function resolveMapelId(programId: number | null, mapelName: string): Promise<number | null> {
  const trimmed = mapelName.trim();
  if (!trimmed || trimmed === '-' || !programId) return null;
  const sql = getSql();
  const found = await sql`
    SELECT id
    FROM mata_pelajaran
    WHERE program_id = ${programId}
      AND LOWER(nama) = LOWER(${trimmed})
    LIMIT 1
  `;
  if (found.length > 0) {
    return Number(found[0].id);
  }
  const inserted = await sql`
    INSERT INTO mata_pelajaran (program_id, nama)
    VALUES (${programId}, ${trimmed})
    ON CONFLICT (program_id, nama) DO UPDATE
    SET nama = EXCLUDED.nama
    RETURNING id
  `;
  return Number(inserted[0].id);
}

// ===== ABSENSI =====
export async function getAbsensiByUsername(username: string) {
  try {
    const sql = getSql();
    const rows = await sql`
      SELECT
        a.tanggal,
        a.hari,
        a.jam,
        COALESCE(mp.nama, '-') AS mapel,
        a.status,
        COALESCE(g.username, '-') AS verifikasi_oleh
      FROM absensi a
      JOIN murid m ON a.murid_id = m.id
      LEFT JOIN mata_pelajaran mp ON a.mapel_id = mp.id
      LEFT JOIN guru g ON a.verifikasi_oleh_id = g.id
      WHERE LOWER(m.username) = LOWER(${username})
      ORDER BY a.id ASC
    `;
    return rows.map(row => ({
      tanggal: String(row.tanggal ?? ''),
      hari: String(row.hari ?? ''),
      jam: String(row.jam ?? ''),
      mapel: String(row.mapel || '-'),
      status: String(row.status ?? ''),
      verifikasi_oleh: String(row.verifikasi_oleh || '-'),
    }));
  } catch (error) {
    console.error('Error reading absensi:', error);
    throw new Error('Gagal membaca data absensi');
  }
}

export async function getAbsensiPending() {
  try {
    const sql = getSql();
    const rows = await sql`
      SELECT
        a.id,
        m.username,
        a.tanggal,
        a.hari,
        a.jam,
        COALESCE(mp.nama, '-') AS mapel,
        a.status,
        COALESCE(g.username, '-') AS verifikasi_oleh
      FROM absensi a
      JOIN murid m ON a.murid_id = m.id
      LEFT JOIN mata_pelajaran mp ON a.mapel_id = mp.id
      LEFT JOIN guru g ON a.verifikasi_oleh_id = g.id
      WHERE a.status = 'Pending'
      ORDER BY a.id ASC
    `;
    return rows.map(row => ({
      username: String(row.username ?? ''),
      tanggal: String(row.tanggal ?? ''),
      hari: String(row.hari ?? ''),
      jam: String(row.jam ?? ''),
      mapel: String(row.mapel || '-'),
      status: String(row.status ?? ''),
      verifikasi_oleh: String(row.verifikasi_oleh || '-'),
      rowIndex: Number(row.id),
    }));
  } catch (error) {
    console.error('Error reading pending absensi:', error);
    throw new Error('Gagal membaca data absensi pending');
  }
}

export async function getAllAbsensi() {
  try {
    const sql = getSql();
    const rows = await sql`
      SELECT
        a.id,
        m.username,
        a.tanggal,
        a.hari,
        a.jam,
        COALESCE(mp.nama, '-') AS mapel,
        a.status,
        COALESCE(g.username, '-') AS verifikasi_oleh
      FROM absensi a
      JOIN murid m ON a.murid_id = m.id
      LEFT JOIN mata_pelajaran mp ON a.mapel_id = mp.id
      LEFT JOIN guru g ON a.verifikasi_oleh_id = g.id
      ORDER BY a.id DESC
    `;
    const list = rows.map(row => ({
      username: String(row.username ?? ''),
      tanggal: String(row.tanggal ?? ''),
      hari: String(row.hari ?? ''),
      jam: String(row.jam ?? ''),
      mapel: String(row.mapel || '-'),
      status: String(row.status ?? ''),
      verifikasi_oleh: String(row.verifikasi_oleh || '-'),
      rowIndex: Number(row.id),
    }));

    list.sort((a, b) => {
      const diff = new Date(b.tanggal).getTime() - new Date(a.tanggal).getTime();
      if (!Number.isNaN(diff) && diff !== 0) return diff;
      return b.rowIndex - a.rowIndex;
    });

    return list;
  } catch (error) {
    console.error('Error reading all absensi:', error);
    throw new Error('Gagal membaca semua data absensi');
  }
}

export async function getRiwayatAbsensiGuru() {
  try {
    const sql = getSql();
    const rows = await sql`
      SELECT
        m.username,
        a.tanggal,
        a.hari,
        a.jam,
        a.status,
        COALESCE(g.username, '-') AS verifikasi_oleh
      FROM absensi a
      JOIN murid m ON a.murid_id = m.id
      LEFT JOIN guru g ON a.verifikasi_oleh_id = g.id
      WHERE a.status <> 'Pending'
      ORDER BY a.id DESC
    `;
    return rows.map(row => ({
      username: String(row.username ?? ''),
      tanggal: String(row.tanggal ?? ''),
      hari: String(row.hari ?? ''),
      jam: String(row.jam ?? ''),
      status: String(row.status ?? ''),
      verifikasi_oleh: String(row.verifikasi_oleh || '-'),
    }));
  } catch (error) {
    console.error('Error reading riwayat absensi guru:', error);
    throw new Error('Gagal membaca riwayat absensi guru');
  }
}

export async function addAbsensi(data: {
  username: string;
  tanggal: string;
  hari: string;
  jam: string;
  mapel: string;
  status: string;
  verifikasi_oleh: string;
}) {
  try {
    const sql = getSql();
    const murid = await resolveMurid(data.username);
    const [mapelId, verifikasiOlehId] = await Promise.all([
      resolveMapelId(murid.program_id, data.mapel),
      resolveGuruId(data.verifikasi_oleh),
    ]);

    await sql`
      INSERT INTO absensi (murid_id, tanggal, hari, jam, mapel_id, status, verifikasi_oleh_id)
      VALUES (
        ${murid.id},
        ${data.tanggal},
        ${data.hari},
        ${data.jam},
        ${mapelId},
        ${data.status},
        ${verifikasiOlehId}
      )
    `;
    return true;
  } catch (error) {
    console.error('Error adding absensi:', error);
    throw new Error('Gagal menambahkan data absensi');
  }
}

export async function updateAbsensiStatus(id: number, status: string, verifikasi_oleh: string) {
  try {
    const sql = getSql();
    const guruId = await resolveGuruId(verifikasi_oleh);
    const updated = await sql`
      UPDATE absensi
      SET status = ${status},
          verifikasi_oleh_id = ${guruId}
      WHERE id = ${id}
      RETURNING id
    `;
    if (updated.length === 0) return null;

    const rows = await sql`
      SELECT
        a.id,
        m.username,
        a.tanggal,
        a.hari,
        a.jam,
        COALESCE(mp.nama, '-') AS mapel,
        a.status,
        COALESCE(g.username, '-') AS verifikasi_oleh
      FROM absensi a
      JOIN murid m ON a.murid_id = m.id
      LEFT JOIN mata_pelajaran mp ON a.mapel_id = mp.id
      LEFT JOIN guru g ON a.verifikasi_oleh_id = g.id
      WHERE a.id = ${id}
      LIMIT 1
    `;
    if (rows.length === 0) return null;

    const row = rows[0];
    return {
      rowIndex: Number(row.id),
      username: String(row.username ?? ''),
      tanggal: String(row.tanggal ?? ''),
      hari: String(row.hari ?? ''),
      jam: String(row.jam ?? ''),
      mapel: String(row.mapel || '-'),
      status: String(row.status ?? ''),
      verifikasi_oleh: String(row.verifikasi_oleh || '-'),
    };
  } catch (error) {
    console.error('Error updating absensi:', error);
    throw new Error('Gagal mengupdate data absensi');
  }
}

// ===== NILAI MURID =====
export async function getNilaiMurid(username?: string) {
  try {
    const sql = getSql();
    const rows = username
      ? await sql`
          SELECT
            m.username,
            n.tanggal,
            n.hari,
            COALESCE(mp.nama, '-') AS mapel,
            COALESCE(g.username, '-') AS pengajar,
            n.nilai,
            n.predikat,
            n.catatan
          FROM nilai_murid n
          JOIN murid m ON n.murid_id = m.id
          LEFT JOIN mata_pelajaran mp ON n.mapel_id = mp.id
          LEFT JOIN guru g ON n.pengajar_id = g.id
          WHERE m.username = ${username}
          ORDER BY n.id ASC
        `
      : await sql`
          SELECT
            m.username,
            n.tanggal,
            n.hari,
            COALESCE(mp.nama, '-') AS mapel,
            COALESCE(g.username, '-') AS pengajar,
            n.nilai,
            n.predikat,
            n.catatan
          FROM nilai_murid n
          JOIN murid m ON n.murid_id = m.id
          LEFT JOIN mata_pelajaran mp ON n.mapel_id = mp.id
          LEFT JOIN guru g ON n.pengajar_id = g.id
          ORDER BY n.id ASC
        `;

    return rows.map(row => ({
      username: String(row.username ?? ''),
      tanggal: String(row.tanggal ?? ''),
      hari: String(row.hari ?? ''),
      mapel: String(row.mapel ?? '-'),
      pengajar: String(row.pengajar || '-'),
      nilai: String(row.nilai || '-'),
      predikat: String(row.predikat || '-'),
      catatan: String(row.catatan || '-'),
    }));
  } catch (error) {
    console.error('Error reading nilai murid:', error);
    throw new Error('Gagal membaca data nilai murid');
  }
}

export async function addNilaiMurid(data: {
  username: string;
  tanggal: string;
  hari: string;
  mapel: string;
  pengajar: string;
  nilai: string;
  predikat: string;
  catatan: string;
}) {
  try {
    const sql = getSql();
    const murid = await resolveMurid(data.username);
    const [mapelId, pengajarId] = await Promise.all([
      resolveMapelId(murid.program_id, data.mapel),
      resolveGuruId(data.pengajar),
    ]);

    await sql`
      INSERT INTO nilai_murid (murid_id, tanggal, hari, mapel_id, pengajar_id, nilai, predikat, catatan)
      VALUES (
        ${murid.id},
        ${data.tanggal},
        ${data.hari},
        ${mapelId},
        ${pengajarId},
        ${data.nilai},
        ${data.predikat},
        ${data.catatan}
      )
    `;
    return true;
  } catch (error) {
    console.error('Error adding nilai murid:', error);
    throw new Error('Gagal menambahkan data nilai murid');
  }
}

export async function findNilaiByKeys(username: string, tanggal: string, mapel: string) {
  try {
    const sql = getSql();
    const rows = await sql`
      SELECT
        n.id,
        m.username,
        n.tanggal,
        n.hari,
        COALESCE(mp.nama, '-') AS mapel,
        COALESCE(g.username, '-') AS pengajar,
        n.nilai,
        n.predikat,
        n.catatan
      FROM nilai_murid n
      JOIN murid m ON n.murid_id = m.id
      LEFT JOIN mata_pelajaran mp ON n.mapel_id = mp.id
      LEFT JOIN guru g ON n.pengajar_id = g.id
      WHERE m.username = ${username}
        AND n.tanggal = ${tanggal}
        AND COALESCE(mp.nama, '-') = ${mapel}
      LIMIT 1
    `;
    if (rows.length === 0) return null;

    const row = rows[0];
    return {
      id: Number(row.id),
      username: String(row.username ?? ''),
      tanggal: String(row.tanggal ?? ''),
      hari: String(row.hari ?? ''),
      mapel: String(row.mapel ?? ''),
      pengajar: String(row.pengajar || '-'),
      nilai: String(row.nilai || '-'),
      predikat: String(row.predikat || '-'),
      catatan: String(row.catatan || '-'),
    };
  } catch (error) {
    console.error('Error finding nilai murid:', error);
    throw new Error('Gagal mencari data nilai murid');
  }
}

export async function updateNilaiMuridById(
  id: number,
  nilai: string,
  predikat: string,
  catatan: string
) {
  try {
    const sql = getSql();
    const rows = await sql`
      UPDATE nilai_murid
      SET nilai = ${nilai},
          predikat = ${predikat},
          catatan = ${catatan}
      WHERE id = ${id}
      RETURNING id
    `;
    return rows.length > 0;
  } catch (error) {
    console.error('Error updating nilai murid:', error);
    throw new Error('Gagal mengupdate data nilai murid');
  }
}

// ===== PENGUMUMAN =====
export async function getPengumuman() {
  try {
    const sql = getSql();
    const rows = await sql`
      SELECT pg.id, pg.timestamp, p.nama AS program, pg.program_id, pg.pengumuman
      FROM pengumuman pg
      JOIN programs p ON pg.program_id = p.id
      ORDER BY pg.id DESC
    `;
    const list = rows.map(row => ({
      timestamp: String(row.timestamp ?? ''),
      program: String(row.program ?? ''),
      program_id: Number(row.program_id),
      pengumuman: String(row.pengumuman ?? ''),
      rowIndex: Number(row.id),
    }));

    list.sort((a, b) => {
      const diff = new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
      if (!Number.isNaN(diff) && diff !== 0) return diff;
      return b.rowIndex - a.rowIndex;
    });

    return list;
  } catch (error) {
    console.error('Error reading pengumuman:', error);
    throw new Error('Gagal membaca data pengumuman');
  }
}

export async function addPengumuman(data: {
  timestamp: string;
  program?: string;
  program_id?: number;
  pengumuman: string;
}) {
  try {
    const sql = getSql();
    let programId = data.program_id;
    if (!programId && data.program) {
      const found = await sql`
        SELECT id FROM programs WHERE nama = ${data.program} LIMIT 1
      `;
      if (found.length === 0) {
        throw new Error(`Program "${data.program}" tidak ditemukan`);
      }
      programId = Number(found[0].id);
    }
    if (!programId) {
      throw new Error('Program wajib dipilih');
    }

    await sql`
      INSERT INTO pengumuman (timestamp, program_id, pengumuman)
      VALUES (${data.timestamp}, ${programId}, ${data.pengumuman})
    `;
    return true;
  } catch (error) {
    console.error('Error adding pengumuman:', error);
    throw new Error('Gagal menambahkan pengumuman');
  }
}

export async function deletePengumuman(id: number) {
  try {
    const sql = getSql();
    const rows = await sql`
      DELETE FROM pengumuman
      WHERE id = ${id}
      RETURNING id
    `;
    return rows.length > 0;
  } catch (error) {
    console.error('Error deleting pengumuman:', error);
    throw new Error('Gagal menghapus pengumuman');
  }
}

export async function deleteAllPengumuman() {
  try {
    const sql = getSql();
    await sql`DELETE FROM pengumuman`;
    return true;
  } catch (error) {
    console.error('Error deleting all pengumuman:', error);
    throw new Error('Gagal menghapus semua pengumuman');
  }
}

// ===== PEMBAYARAN SPP =====
export type StatusPembayaran = 'Pending' | 'Lunas' | 'Ditolak';

export interface PembayaranSummaryRow {
  id: number;
  bulan: string;
  status: StatusPembayaran;
  catatan_murid: string;
  catatan_admin: string;
  konfirmasi_oleh: string;
  created_at: string;
  confirmed_at: string | null;
}

export interface AdminPembayaranRow extends PembayaranSummaryRow {
  murid_id: number;
  username: string;
  nama: string;
  kelas: string;
  program: string;
  no_hp_ortu: string;
}

export interface MuridPaymentInfoRow {
  id: number;
  username: string;
  nama: string;
  kelas: string;
  program: string;
  bergabung: string;
  no_hp_ortu: string;
}

function normalizePembayaranStatus(val: unknown): StatusPembayaran {
  const str = String(val ?? 'Pending');
  if (str === 'Lunas' || str === 'Ditolak') return str;
  return 'Pending';
}

function normalizePembayaranSummary(row: Record<string, unknown>): PembayaranSummaryRow {
  return {
    id: Number(row.id),
    bulan: String(row.bulan ?? ''),
    status: normalizePembayaranStatus(row.status),
    catatan_murid: String(row.catatan_murid ?? ''),
    catatan_admin: String(row.catatan_admin ?? ''),
    konfirmasi_oleh: String(row.konfirmasi_oleh || '-'),
    created_at: row.created_at ? new Date(String(row.created_at)).toISOString() : '',
    confirmed_at: row.confirmed_at ? new Date(String(row.confirmed_at)).toISOString() : null,
  };
}

function normalizeAdminPembayaran(row: Record<string, unknown>): AdminPembayaranRow {
  return {
    ...normalizePembayaranSummary(row),
    murid_id: Number(row.murid_id),
    username: String(row.username ?? ''),
    nama: String(row.nama ?? ''),
    kelas: String(row.kelas ?? ''),
    program: String(row.program ?? ''),
    no_hp_ortu: String(row.no_hp_ortu || '-'),
  };
}

export async function getPembayaranByUsername(
  username: string
): Promise<PembayaranSummaryRow[]> {
  try {
    const sql = getSql();
    const rows = await sql`
      SELECT
        p.id,
        p.bulan,
        p.status,
        p.catatan_murid,
        p.catatan_admin,
        COALESCE(u.username, '-') AS konfirmasi_oleh,
        p.created_at,
        p.confirmed_at
      FROM pembayaran_spp p
      JOIN murid m ON p.murid_id = m.id
      LEFT JOIN users u ON p.konfirmasi_oleh_id = u.id
      WHERE LOWER(m.username) = LOWER(${username})
      ORDER BY p.bulan DESC, p.id DESC
    `;
    return rows.map(normalizePembayaranSummary);
  } catch (error) {
    console.error('Error reading pembayaran by username:', error);
    throw new Error('Gagal membaca riwayat pembayaran');
  }
}

export async function getPembayaranBulanIniStatus(
  username: string,
  currentYm: string
): Promise<'Lunas' | 'Pending' | 'Ditolak' | 'Belum Lunas'> {
  try {
    const sql = getSql();
    const rows = await sql`
      SELECT p.status
      FROM pembayaran_spp p
      JOIN murid m ON p.murid_id = m.id
      WHERE LOWER(m.username) = LOWER(${username})
        AND p.bulan = ${currentYm}
      LIMIT 1
    `;
    if (rows.length === 0) return 'Belum Lunas';
    return normalizePembayaranStatus(rows[0].status);
  } catch (error) {
    console.error('Error checking current month pembayaran:', error);
    throw new Error('Gagal mengecek status pembayaran bulan ini');
  }
}

export async function getAllMuridWithBergabung(): Promise<MuridPaymentInfoRow[]> {
  try {
    const sql = getSql();
    const rows = await sql`
      SELECT
        m.id,
        m.username,
        m.nama,
        m.kelas,
        COALESCE(pr.nama, '') AS program,
        m.bergabung,
        m.no_hp_ortu
      FROM murid m
      LEFT JOIN programs pr ON m.program_id = pr.id
      ORDER BY m.nama ASC, m.id ASC
    `;
    return rows.map((row) => ({
      id: Number(row.id),
      username: String(row.username ?? ''),
      nama: String(row.nama ?? ''),
      kelas: String(row.kelas ?? ''),
      program: String(row.program ?? ''),
      bergabung: String(row.bergabung ?? ''),
      no_hp_ortu: String(row.no_hp_ortu || '-'),
    }));
  } catch (error) {
    console.error('Error reading all murid with bergabung:', error);
    throw new Error('Gagal membaca data murid');
  }
}

export async function getAllPembayaranForAdmin(): Promise<AdminPembayaranRow[]> {
  try {
    const sql = getSql();
    const rows = await sql`
      SELECT
        p.id,
        p.murid_id,
        m.username,
        m.nama,
        m.kelas,
        COALESCE(pr.nama, '') AS program,
        m.no_hp_ortu,
        p.bulan,
        p.status,
        p.catatan_murid,
        p.catatan_admin,
        COALESCE(u.username, '-') AS konfirmasi_oleh,
        p.created_at,
        p.confirmed_at
      FROM pembayaran_spp p
      JOIN murid m ON p.murid_id = m.id
      LEFT JOIN programs pr ON m.program_id = pr.id
      LEFT JOIN users u ON p.konfirmasi_oleh_id = u.id
      ORDER BY p.created_at DESC, p.id DESC
    `;
    return rows.map(normalizeAdminPembayaran);
  } catch (error) {
    console.error('Error reading all pembayaran for admin:', error);
    throw new Error('Gagal membaca daftar pembayaran');
  }
}

export async function getPembayaranBuktiById(
  id: number,
  requester: { username: string; role: string }
) {
  try {
    const sql = getSql();
    const rows = await sql`
      SELECT
        p.id,
        p.bulan,
        p.status,
        p.bukti_bayar,
        p.catatan_murid,
        p.catatan_admin,
        m.username,
        m.nama
      FROM pembayaran_spp p
      JOIN murid m ON p.murid_id = m.id
      WHERE p.id = ${id}
      LIMIT 1
    `;
    if (rows.length === 0) return null;

    const row = rows[0];
    const ownerUsername = String(row.username ?? '');
    if (
      requester.role !== 'Admin' &&
      ownerUsername.toLowerCase() !== requester.username.toLowerCase()
    ) {
      return null;
    }

    return {
      id: Number(row.id),
      bulan: String(row.bulan ?? ''),
      status: normalizePembayaranStatus(row.status),
      bukti_bayar: String(row.bukti_bayar ?? ''),
      catatan_murid: String(row.catatan_murid ?? ''),
      catatan_admin: String(row.catatan_admin ?? ''),
      username: ownerUsername,
      nama: String(row.nama ?? ''),
    };
  } catch (error) {
    console.error('Error reading bukti pembayaran:', error);
    throw new Error('Gagal membaca bukti pembayaran');
  }
}

export async function submitPembayaranSpp(
  username: string,
  bulans: string[],
  buktiBayar: string,
  catatanMurid: string
): Promise<PembayaranSummaryRow[]> {
  const sql = getSql();
  const murid = await resolveMurid(username);

  const existing = await sql`
    SELECT bulan, status
    FROM pembayaran_spp
    WHERE murid_id = ${murid.id}
      AND bulan = ANY(${bulans})
  `;

  for (const row of existing) {
    const st = String(row.status);
    if (st === 'Lunas' || st === 'Pending') {
      throw new Error(
        `Bulan ${String(row.bulan)} sudah berstatus ${st === 'Lunas' ? 'Lunas' : 'Menunggu Konfirmasi'}`
      );
    }
  }

  for (const bulan of bulans) {
    await sql`
      INSERT INTO pembayaran_spp (
        murid_id,
        bulan,
        status,
        bukti_bayar,
        catatan_murid,
        catatan_admin,
        konfirmasi_oleh_id,
        created_at,
        confirmed_at
      )
      VALUES (
        ${murid.id},
        ${bulan},
        'Pending',
        ${buktiBayar},
        ${catatanMurid},
        '',
        NULL,
        NOW(),
        NULL
      )
      ON CONFLICT (murid_id, bulan) DO UPDATE
      SET status = 'Pending',
          bukti_bayar = EXCLUDED.bukti_bayar,
          catatan_murid = EXCLUDED.catatan_murid,
          catatan_admin = '',
          konfirmasi_oleh_id = NULL,
          created_at = NOW(),
          confirmed_at = NULL
    `;
  }

  return getPembayaranByUsername(username);
}

export async function confirmOrRejectPembayaran(
  id: number,
  status: 'Lunas' | 'Ditolak',
  adminUsername: string,
  catatanAdmin: string
): Promise<AdminPembayaranRow | null> {
  const sql = getSql();
  const adminRows = await sql`
    SELECT id FROM users WHERE username = ${adminUsername} LIMIT 1
  `;
  const adminId = adminRows.length > 0 ? Number(adminRows[0].id) : null;

  const updated = await sql`
    UPDATE pembayaran_spp
    SET status = ${status},
        konfirmasi_oleh_id = ${adminId},
        catatan_admin = ${catatanAdmin},
        confirmed_at = NOW()
    WHERE id = ${id}
    RETURNING id
  `;
  if (updated.length === 0) return null;

  const rows = await sql`
    SELECT
      p.id,
      p.murid_id,
      m.username,
      m.nama,
      m.kelas,
      COALESCE(pr.nama, '') AS program,
      m.no_hp_ortu,
      p.bulan,
      p.status,
      p.catatan_murid,
      p.catatan_admin,
      COALESCE(u.username, '-') AS konfirmasi_oleh,
      p.created_at,
      p.confirmed_at
    FROM pembayaran_spp p
    JOIN murid m ON p.murid_id = m.id
    LEFT JOIN programs pr ON m.program_id = pr.id
    LEFT JOIN users u ON p.konfirmasi_oleh_id = u.id
    WHERE p.id = ${id}
    LIMIT 1
  `;
  if (rows.length === 0) return null;
  return normalizeAdminPembayaran(rows[0]);
}
