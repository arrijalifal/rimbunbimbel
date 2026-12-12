import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import {
  confirmOrRejectPembayaran,
  getAllMuridWithBergabung,
  getAllPembayaranForAdmin,
  getPembayaranBuktiById,
  getPembayaranByUsername,
  getProfilByUsername,
  submitPembayaranSpp,
  type StatusPembayaran,
} from '@/lib/db';
import {
  getCurrentYearMonth,
  isValidYearMonth,
  listMonthsRange,
  listUpcomingMonths,
  parseBergabungToYearMonth,
} from '@/lib/paymentUtils';

function requireAuth(request: NextRequest) {
  const token = request.cookies.get('token')?.value;
  if (!token) {
    return { error: NextResponse.json({ error: 'Tidak terautentikasi' }, { status: 401 }) };
  }
  const user = verifyToken(token);
  if (!user) {
    return { error: NextResponse.json({ error: 'Token tidak valid' }, { status: 401 }) };
  }
  if (user.role !== 'Murid' && user.role !== 'Admin') {
    return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 403 }) };
  }
  return { user };
}

export async function GET(request: NextRequest) {
  const auth = requireAuth(request);
  if (auth.error) return auth.error;
  const { user } = auth;

  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action');

    if (action === 'bukti') {
      const id = parseInt(searchParams.get('id') || '0', 10);
      if (!id || id <= 0) {
        return NextResponse.json({ error: 'ID pembayaran tidak valid' }, { status: 400 });
      }
      const bukti = await getPembayaranBuktiById(id, user);
      if (!bukti) {
        return NextResponse.json({ error: 'Bukti pembayaran tidak ditemukan' }, { status: 404 });
      }
      return NextResponse.json({ bukti });
    }

    const currentMonth = getCurrentYearMonth();

    if (user.role === 'Murid') {
      const [profil, history] = await Promise.all([
        getProfilByUsername(user.username),
        getPembayaranByUsername(user.username),
      ]);

      const startMonth = parseBergabungToYearMonth(profil?.bergabung, currentMonth);
      const statusMap = new Map<string, StatusPembayaran>();
      for (const item of history) {
        statusMap.set(item.bulan, item.status);
      }

      const currentMonthStatus = statusMap.get(currentMonth) ?? 'Belum Lunas';
      const allMonthsUpToNow = listMonthsRange(startMonth, currentMonth);

      const unpaidPreviousMonths = allMonthsUpToNow.filter((m) => {
        if (m === currentMonth) return false;
        const st = statusMap.get(m);
        return st !== 'Lunas' && st !== 'Pending';
      });

      const unpaidUpToNow = allMonthsUpToNow.filter((m) => {
        const st = statusMap.get(m);
        return st !== 'Lunas' && st !== 'Pending';
      });

      const isCurrentAndPreviousPaid = allMonthsUpToNow.every(
        (m) => statusMap.get(m) === 'Lunas'
      );

      const upcomingMonths = listUpcomingMonths(currentMonth, 6).filter((m) => {
        const st = statusMap.get(m);
        return st !== 'Lunas' && st !== 'Pending';
      });

      const selectableMonths = isCurrentAndPreviousPaid
        ? upcomingMonths.map((bulan) => ({ bulan, type: 'upcoming' as const }))
        : unpaidUpToNow.map((bulan) => ({
            bulan,
            type: bulan === currentMonth ? ('current' as const) : ('previous' as const),
          }));

      return NextResponse.json({
        role: 'Murid',
        currentMonth,
        currentMonthStatus,
        isCurrentAndPreviousPaid,
        unpaidPreviousMonths,
        selectableMonths,
        history,
      });
    }

    // Admin view
    const requestedMonth = searchParams.get('bulan') || '';
    const selectedMonth = isValidYearMonth(requestedMonth)
      ? requestedMonth
      : currentMonth;

    const [allMurid, allPayments] = await Promise.all([
      getAllMuridWithBergabung(),
      getAllPembayaranForAdmin(),
    ]);

    const pendingRequests = allPayments.filter((p) => p.status === 'Pending');
    const lunasList = allPayments.filter(
      (p) => p.bulan === selectedMonth && p.status === 'Lunas'
    );

    // Map murid_id -> (bulan -> status)
    const paymentByMurid = new Map<number, Map<string, StatusPembayaran>>();
    for (const pay of allPayments) {
      let map = paymentByMurid.get(pay.murid_id);
      if (!map) {
        map = new Map<string, StatusPembayaran>();
        paymentByMurid.set(pay.murid_id, map);
      }
      map.set(pay.bulan, pay.status);
    }

    const belumLunasList = allMurid
      .map((m) => {
        const startMonth = parseBergabungToYearMonth(m.bergabung, currentMonth);
        const monthsUpToNow = listMonthsRange(startMonth, currentMonth);
        const muridPayments = paymentByMurid.get(m.id);

        const currentStatus = muridPayments?.get(currentMonth) ?? 'Belum Lunas';
        const unpaidCurrentMonth = currentStatus !== 'Lunas';
        const unpaidPreviousMonths = monthsUpToNow.filter(
          (bulan) => bulan !== currentMonth && muridPayments?.get(bulan) !== 'Lunas'
        );

        return {
          murid_id: m.id,
          username: m.username,
          nama: m.nama,
          kelas: m.kelas,
          program: m.program,
          no_hp_ortu: m.no_hp_ortu,
          bergabung: m.bergabung,
          currentMonthStatus: currentStatus,
          unpaidCurrentMonth,
          unpaidPreviousMonths,
        };
      })
      .filter((item) => item.unpaidCurrentMonth || item.unpaidPreviousMonths.length > 0);

    return NextResponse.json({
      role: 'Admin',
      currentMonth,
      selectedMonth,
      pendingRequests,
      lunasList,
      belumLunasList,
      allPayments,
    });
  } catch (error) {
    console.error('Error fetching pembayaran:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = requireAuth(request);
  if (auth.error) return auth.error;
  if (auth.user.role !== 'Murid') {
    return NextResponse.json(
      { error: 'Hanya murid yang dapat mengirim bukti pembayaran' },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const rawBulans = body.bulans;
    const buktiBayar = typeof body.bukti_bayar === 'string' ? body.bukti_bayar.trim() : '';
    const catatan = typeof body.catatan === 'string' ? body.catatan.trim() : '';

    if (!Array.isArray(rawBulans) || rawBulans.length === 0) {
      return NextResponse.json(
        { error: 'Pilih minimal satu bulan yang akan dibayar' },
        { status: 400 }
      );
    }

    const bulans = Array.from(
      new Set(
        rawBulans
          .filter((b): b is string => typeof b === 'string')
          .map((b) => b.trim())
      )
    );

    if (bulans.length === 0 || bulans.length > 12 || !bulans.every(isValidYearMonth)) {
      return NextResponse.json(
        { error: 'Format bulan tidak valid (maksimal 12 bulan)' },
        { status: 400 }
      );
    }

    const isValidImage = /^data:image\/(jpeg|jpg|png|webp);base64,/.test(buktiBayar);
    if (!isValidImage) {
      return NextResponse.json(
        { error: 'Bukti pembayaran harus berupa gambar (JPG, PNG, atau WebP)' },
        { status: 400 }
      );
    }
    if (buktiBayar.length > 2_500_000) {
      return NextResponse.json(
        { error: 'Ukuran gambar terlalu besar (maksimal ~2MB)' },
        { status: 400 }
      );
    }

    const history = await submitPembayaranSpp(
      auth.user.username,
      bulans,
      buktiBayar,
      catatan
    );

    return NextResponse.json({
      message: 'Bukti pembayaran berhasil dikirim. Menunggu konfirmasi dari admin.',
      history,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Terjadi kesalahan server';
    if (message.includes('sudah berstatus')) {
      return NextResponse.json({ error: message }, { status: 409 });
    }
    console.error('Error submitting pembayaran:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const auth = requireAuth(request);
  if (auth.error) return auth.error;
  if (auth.user.role !== 'Admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const id = Number(body.id);
    const action = body.action;
    const catatanAdmin =
      typeof body.catatan_admin === 'string' ? body.catatan_admin.trim() : '';

    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: 'ID pembayaran tidak valid' }, { status: 400 });
    }
    if (action !== 'confirm' && action !== 'reject') {
      return NextResponse.json({ error: 'Aksi tidak valid' }, { status: 400 });
    }

    const status = action === 'confirm' ? 'Lunas' : 'Ditolak';
    const updated = await confirmOrRejectPembayaran(
      id,
      status,
      auth.user.username,
      catatanAdmin
    );

    if (!updated) {
      return NextResponse.json({ error: 'Data pembayaran tidak ditemukan' }, { status: 404 });
    }

    return NextResponse.json({
      message:
        status === 'Lunas'
          ? 'Pembayaran berhasil dikonfirmasi Lunas'
          : 'Pembayaran ditolak',
      pembayaran: updated,
    });
  } catch (error) {
    console.error('Error updating pembayaran:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}
