-- Full Relational Neon PostgreSQL schema for Rimbun Bimbel

CREATE TABLE IF NOT EXISTS programs (
  id SERIAL PRIMARY KEY,
  nama TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS mata_pelajaran (
  id SERIAL PRIMARY KEY,
  program_id INTEGER NOT NULL REFERENCES programs(id) ON DELETE RESTRICT,
  nama TEXT NOT NULL,
  UNIQUE (program_id, nama)
);

CREATE INDEX IF NOT EXISTS idx_mata_pelajaran_program
  ON mata_pelajaran (program_id);

CREATE TABLE IF NOT EXISTS jadwal_mingguan (
  id SERIAL PRIMARY KEY,
  minggu_ke INTEGER NOT NULL CHECK (minggu_ke BETWEEN 1 AND 4),
  hari TEXT NOT NULL,
  program_id INTEGER NOT NULL REFERENCES programs(id) ON DELETE RESTRICT,
  mapel_1_id INTEGER NOT NULL REFERENCES mata_pelajaran(id) ON DELETE RESTRICT,
  mapel_2_id INTEGER REFERENCES mata_pelajaran(id) ON DELETE SET NULL,
  UNIQUE (minggu_ke, hari, program_id)
);

CREATE INDEX IF NOT EXISTS idx_jadwal_mingguan_lookup
  ON jadwal_mingguan (minggu_ke, program_id, hari);

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'Murid'
);

CREATE TABLE IF NOT EXISTS murid (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE RESTRICT,
  username TEXT NOT NULL UNIQUE,
  nama TEXT NOT NULL DEFAULT '',
  kelas TEXT NOT NULL DEFAULT '',
  program_id INTEGER REFERENCES programs(id) ON DELETE RESTRICT,
  jadwal_les TEXT NOT NULL DEFAULT '',
  no_hp_ortu TEXT NOT NULL DEFAULT '-',
  bergabung TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_murid_program
  ON murid (program_id);

CREATE TABLE IF NOT EXISTS guru (
  id SERIAL PRIMARY KEY,
  user_id INTEGER UNIQUE REFERENCES users(id) ON DELETE SET NULL,
  username TEXT NOT NULL UNIQUE,
  nama TEXT NOT NULL DEFAULT '',
  no_hp TEXT NOT NULL DEFAULT '-',
  email TEXT NOT NULL DEFAULT '-',
  bergabung TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS jadwal_murid (
  id SERIAL PRIMARY KEY,
  murid_id INTEGER NOT NULL REFERENCES murid(id) ON DELETE CASCADE,
  hari TEXT NOT NULL,
  jam TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_jadwal_murid_murid
  ON jadwal_murid (murid_id);

CREATE TABLE IF NOT EXISTS absensi (
  id SERIAL PRIMARY KEY,
  murid_id INTEGER NOT NULL REFERENCES murid(id) ON DELETE CASCADE,
  tanggal TEXT NOT NULL,
  hari TEXT NOT NULL,
  jam TEXT NOT NULL,
  mapel_id INTEGER REFERENCES mata_pelajaran(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'Pending',
  verifikasi_oleh_id INTEGER REFERENCES guru(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_absensi_murid
  ON absensi (murid_id);

CREATE INDEX IF NOT EXISTS idx_absensi_mapel
  ON absensi (mapel_id);

CREATE INDEX IF NOT EXISTS idx_absensi_verifikasi_oleh
  ON absensi (verifikasi_oleh_id);

CREATE INDEX IF NOT EXISTS idx_absensi_status
  ON absensi (status);

CREATE TABLE IF NOT EXISTS nilai_murid (
  id SERIAL PRIMARY KEY,
  murid_id INTEGER NOT NULL REFERENCES murid(id) ON DELETE CASCADE,
  tanggal TEXT NOT NULL,
  hari TEXT NOT NULL,
  mapel_id INTEGER REFERENCES mata_pelajaran(id) ON DELETE RESTRICT,
  pengajar_id INTEGER REFERENCES guru(id) ON DELETE SET NULL,
  nilai TEXT NOT NULL DEFAULT '-',
  predikat TEXT NOT NULL DEFAULT '-',
  catatan TEXT NOT NULL DEFAULT '-',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_nilai_murid_murid
  ON nilai_murid (murid_id);

CREATE INDEX IF NOT EXISTS idx_nilai_murid_mapel
  ON nilai_murid (mapel_id);

CREATE INDEX IF NOT EXISTS idx_nilai_murid_pengajar
  ON nilai_murid (pengajar_id);

CREATE TABLE IF NOT EXISTS pengumuman (
  id SERIAL PRIMARY KEY,
  timestamp TEXT NOT NULL,
  program_id INTEGER NOT NULL REFERENCES programs(id) ON DELETE RESTRICT,
  pengumuman TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pengumuman_program
  ON pengumuman (program_id);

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
);

CREATE INDEX IF NOT EXISTS idx_pembayaran_spp_murid
  ON pembayaran_spp (murid_id);

CREATE INDEX IF NOT EXISTS idx_pembayaran_spp_bulan
  ON pembayaran_spp (bulan);

CREATE INDEX IF NOT EXISTS idx_pembayaran_spp_status
  ON pembayaran_spp (status);
