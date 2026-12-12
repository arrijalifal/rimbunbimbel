import { NextRequest, NextResponse } from 'next/server';
import { getAllMurid } from '@/lib/db';
import { verifyToken } from '@/lib/auth';
import { isGuruOrAdmin } from '@/lib/roles';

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

    // Hanya guru & admin yang bisa akses
    if (!isGuruOrAdmin(user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const murid = await getAllMurid();

    return NextResponse.json({ murid });
  } catch (error) {
    console.error('Error fetching murid:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}