import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import {
  deleteJadwalMapel,
  getAllJadwalMapel,
  getAllMataPelajaran,
  getAllPrograms,
  updateJadwalMapel,
  upsertJadwalMapel,
} from '@/lib/db';

function requireAdmin(request: NextRequest) {
  const token = request.cookies.get('token')?.value;
  if (!token) {
    return { error: NextResponse.json({ error: 'Tidak terautentikasi' }, { status: 401 }) };
  }

  const user = verifyToken(token);
  if (!user) {
    return { error: NextResponse.json({ error: 'Token tidak valid' }, { status: 401 }) };
  }

  if (user.role !== 'Admin') {
    return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 403 }) };
  }

  return { user };
}

function getPgCode(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    return String((error as { code?: unknown }).code);
  }
  return undefined;
}

function parseJadwalPayload(body: Record<string, unknown>) {
  const mingguKe = Number(body.minggu_ke);
  const hari = typeof body.hari === 'string' ? body.hari.trim() : '';
  const programId = Number(body.program_id);
  const mapel1Id = Number(body.mapel_1_id);
  const rawMapel2 = body.mapel_2_id;
  const mapel2Id =
    rawMapel2 === null || rawMapel2 === undefined || rawMapel2 === ''
      ? null
      : Number(rawMapel2);

  if (!Number.isInteger(mingguKe) || mingguKe < 1 || mingguKe > 4) {
    return { error: 'Minggu ke harus antara 1 sampai 4' };
  }
  if (!hari) {
    return { error: 'Hari wajib dipilih' };
  }
  if (!Number.isInteger(programId) || programId <= 0) {
    return { error: 'Program wajib dipilih' };
  }
  if (!Number.isInteger(mapel1Id) || mapel1Id <= 0) {
    return { error: 'Mata pelajaran 1 wajib dipilih' };
  }
  if (mapel2Id !== null && (!Number.isInteger(mapel2Id) || mapel2Id <= 0)) {
    return { error: 'Mata pelajaran 2 tidak valid' };
  }

  return {
    data: {
      minggu_ke: mingguKe,
      hari,
      program_id: programId,
      mapel_1_id: mapel1Id,
      mapel_2_id: mapel2Id,
    },
  };
}

export async function GET(request: NextRequest) {
  const auth = requireAdmin(request);
  if (auth.error) return auth.error;

  try {
    const [jadwal, programs, mataPelajaran] = await Promise.all([
      getAllJadwalMapel(),
      getAllPrograms(),
      getAllMataPelajaran(),
    ]);
    return NextResponse.json({ jadwal, programs, mataPelajaran });
  } catch (error) {
    console.error('Error fetching jadwal mapel:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = requireAdmin(request);
  if (auth.error) return auth.error;

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const parsed = parseJadwalPayload(body);
    if (parsed.error || !parsed.data) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const jadwal = await upsertJadwalMapel(parsed.data);
    return NextResponse.json({
      message: 'Jadwal berhasil disimpan',
      jadwal,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Terjadi kesalahan server';
    if (message.includes('tidak sesuai dengan program')) {
      return NextResponse.json({ error: message }, { status: 400 });
    }
    if (getPgCode(error) === '23505') {
      return NextResponse.json(
        { error: 'Jadwal untuk minggu, hari, dan program ini sudah ada' },
        { status: 409 }
      );
    }
    console.error('Error saving jadwal mapel:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const auth = requireAdmin(request);
  if (auth.error) return auth.error;

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const id = Number(body.id);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: 'ID jadwal tidak valid' }, { status: 400 });
    }

    const parsed = parseJadwalPayload(body);
    if (parsed.error || !parsed.data) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const jadwal = await updateJadwalMapel(id, parsed.data);
    if (!jadwal) {
      return NextResponse.json({ error: 'Jadwal tidak ditemukan' }, { status: 404 });
    }

    return NextResponse.json({
      message: 'Jadwal berhasil diperbarui',
      jadwal,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Terjadi kesalahan server';
    if (message.includes('tidak sesuai dengan program')) {
      return NextResponse.json({ error: message }, { status: 400 });
    }
    if (getPgCode(error) === '23505') {
      return NextResponse.json(
        { error: 'Jadwal untuk minggu, hari, dan program ini sudah ada' },
        { status: 409 }
      );
    }
    console.error('Error updating jadwal mapel:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const auth = requireAdmin(request);
  if (auth.error) return auth.error;

  try {
    const { searchParams } = new URL(request.url);
    const id = parseInt(searchParams.get('id') || '0', 10);

    if (!id || id <= 0) {
      return NextResponse.json({ error: 'ID jadwal diperlukan' }, { status: 400 });
    }

    const deleted = await deleteJadwalMapel(id);
    if (!deleted) {
      return NextResponse.json({ error: 'Jadwal tidak ditemukan' }, { status: 404 });
    }

    return NextResponse.json({ message: 'Jadwal berhasil dihapus' });
  } catch (error) {
    console.error('Error deleting jadwal mapel:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}
