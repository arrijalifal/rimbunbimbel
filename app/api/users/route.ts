import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import {
  createUserWithProfile,
  getAllPrograms,
  getAllUsersWithDetails,
  updateUserWithProfile,
} from '@/lib/db';
import type { UserRole } from '@/lib/roles';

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

function isValidRole(role: unknown): role is UserRole {
  return role === 'Murid' || role === 'Guru' || role === 'Admin';
}

export async function GET(request: NextRequest) {
  const auth = requireAdmin(request);
  if (auth.error) return auth.error;

  try {
    const [users, programs] = await Promise.all([
      getAllUsersWithDetails(),
      getAllPrograms(),
    ]);
    return NextResponse.json({ users, programs });
  } catch (error) {
    console.error('Error fetching users:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = requireAdmin(request);
  if (auth.error) return auth.error;

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const role = body.role;
    const nama = typeof body.nama === 'string' ? body.nama.trim() : '';

    if (!username || /\s/.test(username)) {
      return NextResponse.json(
        { error: 'Username wajib diisi dan tidak boleh mengandung spasi' },
        { status: 400 }
      );
    }
    if (!password || password.length < 3) {
      return NextResponse.json(
        { error: 'Password minimal 3 karakter' },
        { status: 400 }
      );
    }
    if (!isValidRole(role)) {
      return NextResponse.json({ error: 'Role tidak valid' }, { status: 400 });
    }
    if (!nama) {
      return NextResponse.json({ error: 'Nama lengkap wajib diisi' }, { status: 400 });
    }

    const programId =
      body.program_id !== null && body.program_id !== undefined && body.program_id !== ''
        ? Number(body.program_id)
        : null;

    if (role === 'Murid' && (!programId || !Number.isInteger(programId) || programId <= 0)) {
      return NextResponse.json({ error: 'Program wajib dipilih untuk murid' }, { status: 400 });
    }

    const created = await createUserWithProfile({
      username,
      password,
      role,
      nama,
      kelas: typeof body.kelas === 'string' ? body.kelas.trim() : '',
      program_id: programId,
      jadwal_les: typeof body.jadwal_les === 'string' ? body.jadwal_les.trim() : '',
      no_hp_ortu: typeof body.no_hp_ortu === 'string' ? body.no_hp_ortu.trim() || '-' : '-',
      no_hp: typeof body.no_hp === 'string' ? body.no_hp.trim() || '-' : '-',
      email: typeof body.email === 'string' ? body.email.trim() || '-' : '-',
    });

    return NextResponse.json({
      message: 'Pengguna berhasil ditambahkan',
      user: created,
    });
  } catch (error) {
    if (getPgCode(error) === '23505') {
      return NextResponse.json({ error: 'Username sudah digunakan' }, { status: 409 });
    }
    console.error('Error creating user:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const auth = requireAdmin(request);
  if (auth.error) return auth.error;

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const id = Number(body.id);
    const role = body.role;
    const nama = typeof body.nama === 'string' ? body.nama.trim() : '';
    const password = typeof body.password === 'string' ? body.password.trim() : '';

    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: 'ID pengguna tidak valid' }, { status: 400 });
    }
    if (!isValidRole(role)) {
      return NextResponse.json({ error: 'Role tidak valid' }, { status: 400 });
    }
    if (!nama) {
      return NextResponse.json({ error: 'Nama lengkap wajib diisi' }, { status: 400 });
    }
    if (password && password.length < 3) {
      return NextResponse.json(
        { error: 'Password baru minimal 3 karakter' },
        { status: 400 }
      );
    }

    const programId =
      body.program_id !== null && body.program_id !== undefined && body.program_id !== ''
        ? Number(body.program_id)
        : null;

    if (role === 'Murid' && (!programId || !Number.isInteger(programId) || programId <= 0)) {
      return NextResponse.json({ error: 'Program wajib dipilih untuk murid' }, { status: 400 });
    }

    const updated = await updateUserWithProfile(id, {
      role,
      nama,
      password: password || undefined,
      kelas: typeof body.kelas === 'string' ? body.kelas.trim() : '',
      program_id: programId,
      jadwal_les: typeof body.jadwal_les === 'string' ? body.jadwal_les.trim() : '',
      no_hp_ortu: typeof body.no_hp_ortu === 'string' ? body.no_hp_ortu.trim() || '-' : '-',
      no_hp: typeof body.no_hp === 'string' ? body.no_hp.trim() || '-' : '-',
      email: typeof body.email === 'string' ? body.email.trim() || '-' : '-',
    });

    if (!updated) {
      return NextResponse.json({ error: 'Pengguna tidak ditemukan' }, { status: 404 });
    }

    return NextResponse.json({
      message: 'Data pengguna berhasil diperbarui',
      user: updated,
    });
  } catch (error) {
    console.error('Error updating user:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}
