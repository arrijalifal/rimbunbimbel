import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import {
  addMataPelajaran,
  deleteMataPelajaran,
  getAllMataPelajaran,
  updateMataPelajaran,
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

export async function GET(request: NextRequest) {
  const auth = requireAdmin(request);
  if (auth.error) return auth.error;

  try {
    const { searchParams } = new URL(request.url);
    const programIdParam = searchParams.get('programId');
    const programId = programIdParam ? parseInt(programIdParam, 10) : undefined;
    const mataPelajaran = await getAllMataPelajaran(
      programId && !Number.isNaN(programId) ? programId : undefined
    );
    return NextResponse.json({ mataPelajaran });
  } catch (error) {
    console.error('Error fetching mata pelajaran:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = requireAdmin(request);
  if (auth.error) return auth.error;

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const programId = Number(body.program_id);
    const nama = typeof body.nama === 'string' ? body.nama.trim() : '';

    if (!Number.isInteger(programId) || programId <= 0) {
      return NextResponse.json({ error: 'Program wajib dipilih' }, { status: 400 });
    }
    if (!nama) {
      return NextResponse.json({ error: 'Nama mata pelajaran wajib diisi' }, { status: 400 });
    }

    const mataPelajaran = await addMataPelajaran(programId, nama);
    return NextResponse.json({
      message: 'Mata pelajaran berhasil ditambahkan',
      mataPelajaran,
    });
  } catch (error) {
    if (getPgCode(error) === '23505') {
      return NextResponse.json(
        { error: 'Mata pelajaran sudah ada di program ini' },
        { status: 409 }
      );
    }
    console.error('Error adding mata pelajaran:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const auth = requireAdmin(request);
  if (auth.error) return auth.error;

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const id = Number(body.id);
    const programId = Number(body.program_id);
    const nama = typeof body.nama === 'string' ? body.nama.trim() : '';

    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: 'ID mata pelajaran tidak valid' }, { status: 400 });
    }
    if (!Number.isInteger(programId) || programId <= 0) {
      return NextResponse.json({ error: 'Program wajib dipilih' }, { status: 400 });
    }
    if (!nama) {
      return NextResponse.json({ error: 'Nama mata pelajaran wajib diisi' }, { status: 400 });
    }

    const mataPelajaran = await updateMataPelajaran(id, programId, nama);
    if (!mataPelajaran) {
      return NextResponse.json({ error: 'Mata pelajaran tidak ditemukan' }, { status: 404 });
    }

    return NextResponse.json({
      message: 'Mata pelajaran berhasil diperbarui',
      mataPelajaran,
    });
  } catch (error) {
    if (getPgCode(error) === '23505') {
      return NextResponse.json(
        { error: 'Mata pelajaran sudah ada di program ini' },
        { status: 409 }
      );
    }
    console.error('Error updating mata pelajaran:', error);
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
      return NextResponse.json({ error: 'ID mata pelajaran diperlukan' }, { status: 400 });
    }

    const deleted = await deleteMataPelajaran(id);
    if (!deleted) {
      return NextResponse.json({ error: 'Mata pelajaran tidak ditemukan' }, { status: 404 });
    }

    return NextResponse.json({ message: 'Mata pelajaran berhasil dihapus' });
  } catch (error) {
    if (getPgCode(error) === '23503') {
      return NextResponse.json(
        { error: 'Mata pelajaran masih digunakan pada jadwal mingguan, absensi, atau nilai murid' },
        { status: 409 }
      );
    }
    console.error('Error deleting mata pelajaran:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}
