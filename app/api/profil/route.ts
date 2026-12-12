import { NextRequest, NextResponse } from 'next/server';
import {
  getGuruByUsername,
  getProfilByUsername,
  updateGuruContact,
  updateMuridContact,
} from '@/lib/db';
import { verifyToken } from '@/lib/auth';
import { isGuruOrAdmin } from '@/lib/roles';

export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get('token')?.value;
    const { searchParams } = new URL(request.url);
    const username = searchParams.get('username');

    if (username) {
      let profil: Record<string, unknown> | null = await getProfilByUsername(username);

      if (!profil) {
        const guru = await getGuruByUsername(username);
        if (guru) {
          profil = {
            username: guru.username,
            nama: guru.nama,
            kelas: 'Guru',
            program: '-',
            program_id: null,
            jadwal_les: '-',
            no_hp_ortu: '-',
            bergabung: guru.bergabung || '-',
            no_hp: guru.no_hp || '-',
            email: guru.email || '-',
          };
        }
      }

      if (!profil) {
        return NextResponse.json(
          { error: 'Data profil tidak ditemukan' },
          { status: 404 }
        );
      }
      return NextResponse.json({ profil });
    }

    if (!token) {
      return NextResponse.json(
        { error: 'Tidak terautentikasi' },
        { status: 401 }
      );
    }

    const user = verifyToken(token);
    if (!user) {
      return NextResponse.json(
        { error: 'Token tidak valid' },
        { status: 401 }
      );
    }

    let profil: Record<string, unknown> | null = null;
    let isGuru = false;

    if (isGuruOrAdmin(user.role)) {
      const guru = await getGuruByUsername(user.username);
      if (guru) {
        isGuru = true;
        profil = {
          username: guru.username,
          nama: guru.nama,
          kelas: user.role,
          program: '-',
          program_id: null,
          jadwal_les: '-',
          no_hp_ortu: '-',
          bergabung: guru.bergabung || '-',
          no_hp: guru.no_hp || '-',
          email: guru.email || '-',
        };
      } else {
        profil = await getProfilByUsername(user.username);
      }
    } else {
      profil = await getProfilByUsername(user.username);
      if (!profil) {
        const guru = await getGuruByUsername(user.username);
        if (guru) {
          isGuru = true;
          profil = {
            username: guru.username,
            nama: guru.nama,
            kelas: user.role,
            program: '-',
            program_id: null,
            jadwal_les: '-',
            no_hp_ortu: '-',
            bergabung: guru.bergabung || '-',
            no_hp: guru.no_hp || '-',
            email: guru.email || '-',
          };
        }
      }
    }

    if (!profil) {
      return NextResponse.json(
        { error: 'Data profil tidak ditemukan' },
        { status: 404 }
      );
    }

    return NextResponse.json({ profil, isGuru, role: user.role });
  } catch (error) {
    console.error('Error fetching profil:', error);
    return NextResponse.json(
      { error: 'Terjadi kesalahan pada server' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const token = request.cookies.get('token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Tidak terautentikasi' }, { status: 401 });
    }

    const user = verifyToken(token);
    if (!user) {
      return NextResponse.json({ error: 'Token tidak valid' }, { status: 401 });
    }

    const body = (await request.json()) as Record<string, unknown>;

    if (isGuruOrAdmin(user.role)) {
      const noHp = typeof body.no_hp === 'string' ? body.no_hp.trim() || '-' : '-';
      const email = typeof body.email === 'string' ? body.email.trim() || '-' : '-';
      const updated = await updateGuruContact(user.username, noHp, email);
      if (!updated) {
        return NextResponse.json({ error: 'Profil tidak ditemukan' }, { status: 404 });
      }
      return NextResponse.json({
        message: 'Kontak berhasil diperbarui',
        no_hp: noHp,
        email,
      });
    }

    const noHpOrtu = typeof body.no_hp_ortu === 'string' ? body.no_hp_ortu.trim() || '-' : '-';
    const updated = await updateMuridContact(user.username, noHpOrtu);
    if (!updated) {
      return NextResponse.json({ error: 'Profil tidak ditemukan' }, { status: 404 });
    }

    return NextResponse.json({
      message: 'Kontak orang tua berhasil diperbarui',
      no_hp_ortu: noHpOrtu,
    });
  } catch (error) {
    console.error('Error updating profil contact:', error);
    return NextResponse.json(
      { error: 'Terjadi kesalahan pada server' },
      { status: 500 }
    );
  }
}
