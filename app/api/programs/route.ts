import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import {
  addProgram,
  deleteProgram,
  getAllPrograms,
  updateProgram,
} from '@/lib/db';

function requireAuth(request: NextRequest) {
  const token = request.cookies.get('token')?.value;
  if (!token) {
    return { error: NextResponse.json({ error: 'Tidak terautentikasi' }, { status: 401 }) };
  }
  const user = verifyToken(token);
  if (!user) {
    return { error: NextResponse.json({ error: 'Token tidak valid' }, { status: 401 }) };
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
  const auth = requireAuth(request);
  if (auth.error) return auth.error;

  try {
    const programs = await getAllPrograms();
    return NextResponse.json({ programs });
  } catch (error) {
    console.error('Error fetching programs:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = requireAuth(request);
  if (auth.error) return auth.error;
  if (auth.user.role !== 'Admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const nama = typeof body.nama === 'string' ? body.nama.trim() : '';
    if (!nama) {
      return NextResponse.json({ error: 'Nama program wajib diisi' }, { status: 400 });
    }

    const program = await addProgram(nama);
    return NextResponse.json({ message: 'Program berhasil ditambahkan', program });
  } catch (error) {
    if (getPgCode(error) === '23505') {
      return NextResponse.json({ error: 'Nama program sudah ada' }, { status: 409 });
    }
    console.error('Error adding program:', error);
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
    const nama = typeof body.nama === 'string' ? body.nama.trim() : '';

    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: 'ID program tidak valid' }, { status: 400 });
    }
    if (!nama) {
      return NextResponse.json({ error: 'Nama program wajib diisi' }, { status: 400 });
    }

    const program = await updateProgram(id, nama);
    if (!program) {
      return NextResponse.json({ error: 'Program tidak ditemukan' }, { status: 404 });
    }

    return NextResponse.json({ message: 'Program berhasil diperbarui', program });
  } catch (error) {
    if (getPgCode(error) === '23505') {
      return NextResponse.json({ error: 'Nama program sudah ada' }, { status: 409 });
    }
    console.error('Error updating program:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const auth = requireAuth(request);
  if (auth.error) return auth.error;
  if (auth.user.role !== 'Admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = parseInt(searchParams.get('id') || '0', 10);
    if (!id || id <= 0) {
      return NextResponse.json({ error: 'ID program diperlukan' }, { status: 400 });
    }

    const deleted = await deleteProgram(id);
    if (!deleted) {
      return NextResponse.json({ error: 'Program tidak ditemukan' }, { status: 404 });
    }

    return NextResponse.json({ message: 'Program berhasil dihapus' });
  } catch (error) {
    if (getPgCode(error) === '23503') {
      return NextResponse.json(
        { error: 'Program masih digunakan oleh murid, mata pelajaran, jadwal, atau pengumuman' },
        { status: 409 }
      );
    }
    console.error('Error deleting program:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}
