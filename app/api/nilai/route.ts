import { NextRequest, NextResponse } from 'next/server';
import { findNilaiByKeys, getNilaiMurid, updateNilaiMuridById } from '@/lib/db';
import { verifyToken } from '@/lib/auth';
import { isGuruOrAdmin } from '@/lib/roles';

// GET: Ambil data nilai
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

        const nilaiData = await getNilaiMurid(
            user.role === 'Murid' ? user.username : undefined
        );

        return NextResponse.json({ nilai: nilaiData });
    } catch (error) {
        console.error('Error fetching nilai:', error);
        return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
    }
}

// PUT: Update nilai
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

        // Hanya guru & admin yang bisa update nilai
        if (!isGuruOrAdmin(user.role)) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
        }

        const { username, tanggal, mapel, nilai, catatan } = await request.json();

        // ✅ Hitung predikat dari nilai
        const getPredikat = (nilai: number) => {
            if (nilai >= 90) return 'A';
            if (nilai >= 80) return 'B';
            if (nilai >= 70) return 'C';
            return 'D';
        };

        const nilaiNum = parseInt(nilai);
        const predikat = nilai && !isNaN(nilaiNum) ? getPredikat(nilaiNum) : '-';

        // Cari data yang sesuai
        const existing = await findNilaiByKeys(username, tanggal, mapel);

        if (!existing) {
            return NextResponse.json({ error: 'Data tidak ditemukan' }, { status: 404 });
        }

        // ✅ CEK APAKAH GURU INI YANG MENGAJAR MAPEL TERSEBUT
        const pengajar = existing.pengajar;
        if (pengajar !== user.username) {
            return NextResponse.json({
                error: `Anda tidak memiliki akses untuk mengedit nilai ini. Nilai diajar oleh ${pengajar}`
            }, { status: 403 });
        }

        await updateNilaiMuridById(existing.id, nilai, predikat, catatan);

        return NextResponse.json({
            message: 'Nilai berhasil diupdate',
            data: { username, tanggal, mapel, nilai, catatan }
        });
    } catch (error) {
        console.error('Error updating nilai:', error);
        return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
    }
}