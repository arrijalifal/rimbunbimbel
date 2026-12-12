'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { 
  CalendarCheck, 
  Award, 
  TrendingUp, 
  Users, 
  BookOpen, 
  Clock, 
  CheckCircle, 
  FileText,
  UserCheck,
  Star,
  BarChart3,
  Megaphone
} from 'lucide-react';
import Sidebar from '@/app/components/Sidebar';
import Header from '@/app/components/Header';
import { setCurrentUserCache } from '@/lib/clientAuth';
import { isGuruOrAdmin } from '@/lib/roles';

interface DashboardStats {
  // Untuk Murid
  totalPertemuan?: number;
  rataRataNilai?: number;
  jadwalMendatang?: number;
  nilaiTerbaik?: string;
  // Untuk Guru
  totalMurid?: number;
  totalPertemuanGuru?: number;
  pendingAbsensi?: number;
  totalNilaiDiisi?: number;
}

interface Pengumuman {
  timestamp: string;
  program: string;
  pengumuman: string;
  rowIndex: number;
}

export default function DashboardPage() {
  const router = useRouter();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [currentDate, setCurrentDate] = useState('');
  const [user, setUser] = useState<{ username: string; role: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<DashboardStats>({});
  const [pengumuman, setPengumuman] = useState<Pengumuman[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const res = await fetch('/api/dashboard');
        if (res.status === 401) {
          router.push('/login');
          return;
        }
        if (!res.ok) {
          throw new Error('Gagal mengambil data dashboard');
        }
        const data = await res.json();
        if (data.user?.username) {
          setCurrentUserCache(data.user);
        }
        setUser(data.user || null);
        setStats(data.stats || {});
        setPengumuman(data.pengumuman || []);
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };

    // Set tanggal
    const now = new Date();
    setCurrentDate(
      now.toLocaleDateString('id-ID', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    );

    fetchData();
  }, [router]);

  // Format tanggal untuk pengumuman
  const formatDate = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  if (loading) {
    return (
      <div className="flex h-screen overflow-hidden bg-[#f4faf6]">
        <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
        <div className="flex-1 flex flex-col h-screen overflow-hidden lg:ml-0">
          <Header onMenuToggle={() => setIsSidebarOpen(!isSidebarOpen)} />
          <main className="flex-1 p-4 lg:p-8 max-w-6xl w-full mx-auto flex items-center justify-center">
            <div className="text-center">
              <div className="w-12 h-12 border-4 border-green-mid border-t-transparent rounded-full animate-spin mx-auto"></div>
              <p className="mt-4 text-gray-500">Memuat data...</p>
            </div>
          </main>
        </div>
      </div>
    );
  }

  // ==================== TAMPILAN GURU / ADMIN ====================
  if (isGuruOrAdmin(user?.role)) {
    return (
      <div className="flex min-h-screen bg-[#f4faf6]">
        <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
        <div className="flex-1 flex flex-col min-h-screen overflow-hidden lg:ml-0">
          <Header onMenuToggle={() => setIsSidebarOpen(!isSidebarOpen)} />
          <main className="flex-1 p-4 lg:p-8 max-w-6xl w-full mx-auto flex flex-col overflow-y-auto">
            <div className="flex flex-col h-full gap-5">
              {/* Header */}
              <div className="mb-4 shrink-0">
                <div className="flex items-center justify-center mb-6">
                  <div className="w-16 h-16 bg-green-mid/20 rounded-full flex items-center justify-center">
                    <span className="text-3xl font-bold text-green-dark">RB</span>
                  </div>
                </div>
                <h1 className="text-center text-3xl font-bold text-[#1a4731] mb-2">
                  Halo, {user?.username || 'Guru'} 👋
                </h1>
                <p className="text-center text-lg text-[#74a892] font-medium mb-2">
                  {user?.role === 'Admin' ? 'Selamat datang, Admin!' : 'Selamat datang, Guru!'}
                </p>
                <p className="text-center text-sm text-gray-500">{currentDate}</p>
              </div>

              {/* Statistik Cards Guru */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 shrink-0">
                <div className="bg-white rounded-xl p-5 shadow-sm hover:shadow-md transition-all duration-200">
                  <div className="flex items-center justify-between mb-2">
                    <div className="p-2 bg-blue-50 rounded-lg">
                      <Users className="w-5 h-5 text-blue-600" />
                    </div>
                    <span className="text-2xl font-bold text-blue-600">{stats.totalMurid || 0}</span>
                  </div>
                  <p className="text-sm text-gray-600 font-medium">Total Murid</p>
                  <p className="text-xs text-gray-400 mt-1">Murid yang terdaftar</p>
                </div>

                <div className="bg-white rounded-xl p-5 shadow-sm hover:shadow-md transition-all duration-200">
                  <div className="flex items-center justify-between mb-2">
                    <div className="p-2 bg-green-50 rounded-lg">
                      <CheckCircle className="w-5 h-5 text-green-mid" />
                    </div>
                    <span className="text-2xl font-bold text-green-mid">{stats.totalPertemuanGuru || 0}</span>
                  </div>
                  <p className="text-sm text-gray-600 font-medium">Total Pertemuan</p>
                  <p className="text-xs text-gray-400 mt-1">Yang telah diverifikasi</p>
                </div>

                <div className="bg-white rounded-xl p-5 shadow-sm hover:shadow-md transition-all duration-200">
                  <div className="flex items-center justify-between mb-2">
                    <div className="p-2 bg-yellow-50 rounded-lg">
                      <Clock className="w-5 h-5 text-yellow-600" />
                    </div>
                    <span className="text-2xl font-bold text-yellow-600">{stats.pendingAbsensi || 0}</span>
                  </div>
                  <p className="text-sm text-gray-600 font-medium">Pending Absensi</p>
                  <p className="text-xs text-gray-400 mt-1">Menunggu verifikasi</p>
                </div>

                <div className="bg-white rounded-xl p-5 shadow-sm hover:shadow-md transition-all duration-200">
                  <div className="flex items-center justify-between mb-2">
                    <div className="p-2 bg-purple-50 rounded-lg">
                      <FileText className="w-5 h-5 text-purple-600" />
                    </div>
                    <span className="text-2xl font-bold text-purple-600">{stats.totalNilaiDiisi || 0}</span>
                  </div>
                  <p className="text-sm text-gray-600 font-medium">Total Nilai Diisi</p>
                  <p className="text-xs text-gray-400 mt-1">Nilai yang sudah diberikan</p>
                </div>
              </div>

              {/* Tombol Cepat Guru */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 shrink-0">
                <button
                  onClick={() => router.push('/absensi')}
                  className="bg-green-50 hover:bg-green-100 border border-green-200 rounded-xl p-4 transition-all duration-200 flex items-center gap-3 group"
                >
                  <div className="p-2 bg-green-mid rounded-lg text-white group-hover:scale-105 transition">
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div className="text-left">
                    <p className="font-semibold text-[#1a4731] text-sm">Verifikasi Absensi</p>
                    <p className="text-xs text-gray-500">Konfirmasi kehadiran murid</p>
                  </div>
                </button>

                <button
                  onClick={() => router.push('/laporan')}
                  className="bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-xl p-4 transition-all duration-200 flex items-center gap-3 group"
                >
                  <div className="p-2 bg-blue-500 rounded-lg text-white group-hover:scale-105 transition">
                    <BarChart3 className="w-5 h-5" />
                  </div>
                  <div className="text-left">
                    <p className="font-semibold text-[#1a4731] text-sm">Kelola Nilai</p>
                    <p className="text-xs text-gray-500">Input dan edit nilai murid</p>
                  </div>
                </button>

                <button
                  onClick={() => router.push('/pengumuman')}
                  className="bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded-xl p-4 transition-all duration-200 flex items-center gap-3 group"
                >
                  <div className="p-2 bg-purple-500 rounded-lg text-white group-hover:scale-105 transition">
                    <Megaphone className="w-5 h-5" />
                  </div>
                  <div className="text-left">
                    <p className="font-semibold text-[#1a4731] text-sm">Pengumuman</p>
                    <p className="text-xs text-gray-500">Lihat pengumuman terbaru</p>
                  </div>
                </button>
              </div>

              {/* Pengumuman Terbaru */}
              <div className="mt-auto shrink-0">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-[#1a4731] text-[19px]">📢 Pengumuman Terbaru</h3>
                  <button
                    type="button"
                    onClick={() => router.push('/pengumuman')}
                    className="text-xs text-[#2d6a4f] hover:text-[#1a4731] font-medium transition"
                  >
                    Lihat Semua →
                  </button>
                </div>
                <div className="rounded-xl p-4 shadow-sm space-y-2 bg-white">
                  {pengumuman.length > 0 ? (
                    pengumuman.map((item, index) => (
                      <div key={index} className="flex gap-3 items-start pb-2 border-b border-gray-100 last:border-0 last:pb-0">
                        <div className="w-2 h-2 mt-1.5 rounded-full flex-shrink-0 bg-[#2d6a4f]" />
                        <div className="flex-1">
                          <p className="text-sm font-medium text-[#1a4731]">{item.pengumuman}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-xs text-gray-400">{formatDate(item.timestamp)}</span>
                            <span className="text-xs text-[#2d6a4f] bg-green-50 px-2 py-0.5 rounded-full">
                              {item.program}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-4 text-gray-400 text-sm">
                      <Megaphone className="w-8 h-8 mx-auto mb-2 opacity-30" />
                      <p>Belum ada pengumuman</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>
    );
  }

  // ==================== TAMPILAN MURID ====================
  return (
    <div className="flex min-h-screen bg-[#f4faf6]">
      <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
      <div className="flex-1 flex flex-col min-h-screen overflow-hidden lg:ml-0">
        <Header onMenuToggle={() => setIsSidebarOpen(!isSidebarOpen)} />
        <main className="flex-1 p-4 lg:p-8 max-w-6xl w-full mx-auto flex flex-col overflow-y-auto">
          <div className="flex flex-col h-full gap-5">
            {/* Header */}
            <div className="mb-4 shrink-0">
              <div className="flex items-center justify-center mb-6">
                <div className="w-16 h-16 bg-green-mid/20 rounded-full flex items-center justify-center">
                  <span className="text-3xl font-bold text-green-dark">RB</span>
                </div>
              </div>
              <h1 className="text-center text-3xl font-bold text-[#1a4731] mb-2">
                Halo, {user?.username || 'Pengguna'} 👋
              </h1>
              <p className="text-center text-lg text-[#74a892] font-medium mb-2">
                Belajar Tumbuh Bersama
              </p>
              <p className="text-center text-sm text-gray-500">{currentDate}</p>
            </div>

            {/* Statistik Cards Murid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 shrink-0">
              <div className="bg-white rounded-xl p-5 shadow-sm hover:shadow-md transition-all duration-200">
                <div className="flex items-center justify-between mb-2">
                  <div className="p-2 bg-green-50 rounded-lg">
                    <BookOpen className="w-5 h-5 text-green-mid" />
                  </div>
                  <span className="text-2xl font-bold text-green-dark">{stats.totalPertemuan || 0}</span>
                </div>
                <p className="text-sm text-gray-600 font-medium">Total Pertemuan</p>
                <p className="text-xs text-gray-400 mt-1">Pertemuan yang telah diikuti</p>
              </div>

              <div className="bg-white rounded-xl p-5 shadow-sm hover:shadow-md transition-all duration-200">
                <div className="flex items-center justify-between mb-2">
                  <div className="p-2 bg-blue-50 rounded-lg">
                    <Award className="w-5 h-5 text-blue-600" />
                  </div>
                  <span className="text-2xl font-bold text-blue-600">{stats.rataRataNilai || 0}</span>
                </div>
                <p className="text-sm text-gray-600 font-medium">Rata-rata Nilai</p>
                <p className="text-xs text-gray-400 mt-1">Dari semua mata pelajaran</p>
              </div>

              <div className="bg-white rounded-xl p-5 shadow-sm hover:shadow-md transition-all duration-200">
                <div className="flex items-center justify-between mb-2">
                  <div className="p-2 bg-orange-50 rounded-lg">
                    <TrendingUp className="w-5 h-5 text-orange-500" />
                  </div>
                  <span className="text-2xl font-bold text-orange-500">{stats.jadwalMendatang || 0}</span>
                </div>
                <p className="text-sm text-gray-600 font-medium">Jadwal Mendatang</p>
                <p className="text-xs text-gray-400 mt-1">Pertemuan berikutnya</p>
              </div>

              <div className="bg-white rounded-xl p-5 shadow-sm hover:shadow-md transition-all duration-200">
                <div className="flex items-center justify-between mb-2">
                  <div className="p-2 bg-yellow-50 rounded-lg">
                    <Star className="w-5 h-5 text-yellow-500" />
                  </div>
                  <span className="text-sm font-bold text-yellow-600 truncate max-w-[200px]">
                    {stats.nilaiTerbaik || '-'}
                  </span>
                </div>
                <p className="text-sm text-gray-600 font-medium">Nilai Terbaik</p>
                <p className="text-xs text-gray-400 mt-1">Mapel dengan nilai tertinggi</p>
              </div>
            </div>

            {/* Pengumuman Terbaru */}
            <div className="mt-auto shrink-0">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold text-[#1a4731] text-[19px]">📢 Pengumuman Terbaru</h3>
                <button
                  type="button"
                  onClick={() => router.push('/pengumuman')}
                  className="text-xs text-[#2d6a4f] hover:text-[#1a4731] font-medium transition"
                >
                  Lihat Semua →
                </button>
              </div>
              <div className="rounded-xl p-4 shadow-sm space-y-2 bg-white">
                {pengumuman.length > 0 ? (
                  pengumuman.map((item, index) => (
                    <div key={index} className="flex gap-3 items-start pb-2 border-b border-gray-100 last:border-0 last:pb-0">
                      <div className="w-2 h-2 mt-1.5 rounded-full flex-shrink-0 bg-[#2d6a4f]" />
                      <div className="flex-1">
                        <p className="text-sm font-medium text-[#1a4731]">{item.pengumuman}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-xs text-gray-400">{formatDate(item.timestamp)}</span>
                          <span className="text-xs text-[#2d6a4f] bg-green-50 px-2 py-0.5 rounded-full">
                            {item.program}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-4 text-gray-400 text-sm">
                    <Megaphone className="w-8 h-8 mx-auto mb-2 opacity-30" />
                    <p>Belum ada pengumuman</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}