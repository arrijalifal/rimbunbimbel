import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { isGuruOrAdmin } from '@/lib/roles';
import {
  getAbsensiByUsername,
  getAllAbsensi,
  getAllMurid,
  getJadwalMurid,
  getNilaiMurid,
  getPembayaranBulanIniStatus,
  getPengumuman,
  getProfilByUsername,
} from '@/lib/db';
import { formatYearMonthIndo, getCurrentYearMonth } from '@/lib/paymentUtils';

const HARI_INDO = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get('token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Tidak terautentikasi' }, { status: 401 });
    }

    const user = verifyToken(token);
    if (!user) {
      return NextResponse.json({ error: 'Token tidak valid' }, { status: 401 });
    }

    if (isGuruOrAdmin(user.role)) {
      const [allAbsensi, allNilai, allMurid, allPengumuman] = await Promise.all([
        getAllAbsensi(),
        getNilaiMurid(),
        getAllMurid(),
        getPengumuman(),
      ]);

      const stats = {
        totalMurid: allMurid.length,
        totalPertemuanGuru: allAbsensi.filter(
          (a) => a.verifikasi_oleh === user.username
        ).length,
        pendingAbsensi: allAbsensi.filter((a) => a.status === 'Pending').length,
        totalNilaiDiisi: allNilai.filter(
          (n) => n.pengajar === user.username && n.nilai && n.nilai !== '-'
        ).length,
      };

      return NextResponse.json({
        user: { username: user.username, role: user.role },
        stats,
        pengumuman: allPengumuman.slice(0, 3),
      });
    }

    const currentMonth = getCurrentYearMonth();
    const [absensiMurid, nilaiRows, jadwalMurid, profil, allPengumuman, statusSppBulanIni] =
      await Promise.all([
        getAbsensiByUsername(user.username),
        getNilaiMurid(user.username),
        getJadwalMurid(user.username),
        getProfilByUsername(user.username),
        getPengumuman(),
        getPembayaranBulanIniStatus(user.username, currentMonth),
      ]);

    const totalPertemuan = absensiMurid.length;
    const nilaiMurid = nilaiRows.filter((n) => n.nilai && n.nilai !== '-');
    const rataRataNilai =
      nilaiMurid.length > 0
        ? Math.round(
            nilaiMurid.reduce((acc, n) => acc + parseInt(n.nilai, 10), 0) /
              nilaiMurid.length
          )
        : 0;

    const today = new Date().getDay();
    let jadwalMendatang = 0;
    for (let i = 1; i <= 7; i++) {
      const dayName = HARI_INDO[(today + i) % 7];
      if (jadwalMurid.some((j) => j.hari === dayName)) {
        jadwalMendatang++;
        break;
      }
    }

    let nilaiTerbaik = '-';
    if (nilaiMurid.length > 0) {
      const terbaik = nilaiMurid.reduce((a, b) =>
        parseInt(a.nilai, 10) > parseInt(b.nilai, 10) ? a : b
      );
      nilaiTerbaik = `${terbaik.mapel} (${terbaik.nilai})`;
    }

    const userProgram = profil?.program || '';
    const filteredPengumuman = userProgram
      ? allPengumuman.filter((p) => p.program === userProgram)
      : allPengumuman;

    return NextResponse.json({
      user: { username: user.username, role: user.role },
      stats: {
        totalPertemuan,
        rataRataNilai,
        jadwalMendatang,
        nilaiTerbaik,
        statusSppBulanIni,
        bulanIniLabel: formatYearMonthIndo(currentMonth),
      },
      pengumuman: filteredPengumuman.slice(0, 3),
    });
  } catch (error) {
    console.error('Error fetching dashboard:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}
