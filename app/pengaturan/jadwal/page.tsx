'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  Settings,
  Plus,
  Edit,
  Trash2,
  Save,
  X,
  Calendar,
  BookOpen,
  Layers,
  Check,
  AlertCircle,
} from 'lucide-react';
import Sidebar from '@/app/components/Sidebar';
import Header from '@/app/components/Header';
import { getCachedCurrentUser, getCurrentUser } from '@/lib/clientAuth';
import { getMingguKe } from '@/lib/utils';

interface ProgramItem {
  id: number;
  nama: string;
  jumlah_mapel: number;
  jumlah_murid: number;
}

interface MataPelajaranItem {
  id: number;
  program_id: number;
  program: string;
  nama: string;
}

interface JadwalMapelItem {
  id: number;
  minggu_ke: number;
  hari: string;
  program_id: number;
  program: string;
  mapel_1_id: number;
  mapel_1: string;
  mapel_2_id: number | null;
  mapel_2: string;
}

type SectionTab = 'jadwal' | 'mapel' | 'program';

const HARI_OPTIONS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export default function PengaturanPage() {
  const router = useRouter();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const initialWeek = useMemo(() => getMingguKe(new Date()), []);
  const [activeTab, setActiveTab] = useState<SectionTab>('jadwal');

  const [programs, setPrograms] = useState<ProgramItem[]>([]);
  const [mataPelajaran, setMataPelajaran] = useState<MataPelajaranItem[]>([]);
  const [jadwalList, setJadwalList] = useState<JadwalMapelItem[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // ===== Tab 1: Jadwal Mingguan state =====
  const [selectedMinggu, setSelectedMinggu] = useState<number>(initialWeek);
  const [selectedProgramId, setSelectedProgramId] = useState<number | 'all'>('all');

  const [editingJadwalId, setEditingJadwalId] = useState<number | null>(null);
  const [editMapel1Id, setEditMapel1Id] = useState<number | ''>('');
  const [editMapel2Id, setEditMapel2Id] = useState<number | ''>('');
  const [isSavingJadwal, setIsSavingJadwal] = useState(false);

  const [showJadwalModal, setShowJadwalModal] = useState(false);
  const [formMinggu, setFormMinggu] = useState<number>(initialWeek);
  const [formProgramId, setFormProgramId] = useState<number | ''>('');
  const [formHari, setFormHari] = useState<string>(HARI_OPTIONS[0]);
  const [formMapel1Id, setFormMapel1Id] = useState<number | ''>('');
  const [formMapel2Id, setFormMapel2Id] = useState<number | ''>('');
  const [isSubmittingJadwal, setIsSubmittingJadwal] = useState(false);

  // ===== Tab 2: Mata Pelajaran state =====
  const [mapelProgramFilter, setMapelProgramFilter] = useState<number | 'all'>('all');
  const [newMapelProgramId, setNewMapelProgramId] = useState<number | ''>('');
  const [newMapelNama, setNewMapelNama] = useState('');
  const [isAddingMapel, setIsAddingMapel] = useState(false);

  const [editingMapelId, setEditingMapelId] = useState<number | null>(null);
  const [editMapelProgramId, setEditMapelProgramId] = useState<number | ''>('');
  const [editMapelNama, setEditMapelNama] = useState('');
  const [isSavingMapel, setIsSavingMapel] = useState(false);

  // ===== Tab 3: Program state =====
  const [newProgramNama, setNewProgramNama] = useState('');
  const [isAddingProgram, setIsAddingProgram] = useState(false);

  const [editingProgramId, setEditingProgramId] = useState<number | null>(null);
  const [editProgramNama, setEditProgramNama] = useState('');
  const [isSavingProgram, setIsSavingProgram] = useState(false);

  useEffect(() => {
    let active = true;

    const loadData = async () => {
      try {
        const user = getCachedCurrentUser() ?? (await getCurrentUser());
        if (!active) return;

        if (!user) {
          router.push('/login');
          return;
        }
        if (user.role !== 'Admin') {
          router.push('/dashboard');
          return;
        }

        const res = await fetch('/api/jadwal-mapel');
        if (!active) return;

        if (res.status === 401) {
          router.push('/login');
          return;
        }
        if (res.status === 403) {
          router.push('/dashboard');
          return;
        }
        if (!res.ok) {
          throw new Error('Gagal mengambil data pengaturan');
        }

        const data = (await res.json()) as {
          jadwal?: JadwalMapelItem[];
          programs?: ProgramItem[];
          mataPelajaran?: MataPelajaranItem[];
        };

        const loadedPrograms = data.programs || [];
        setJadwalList(data.jadwal || []);
        setPrograms(loadedPrograms);
        setMataPelajaran(data.mataPelajaran || []);

        if (loadedPrograms.length > 0) {
          setNewMapelProgramId(loadedPrograms[0].id);
          setFormProgramId(loadedPrograms[0].id);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Terjadi kesalahan');
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };

    loadData();
    return () => {
      active = false;
    };
  }, [router]);

  const showTempSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => {
      setSuccessMsg('');
    }, 3000);
  };

  // Subjects filtered by program for dropdowns
  const getMapelForProgram = (programId: number | '') => {
    if (!programId) return [];
    return mataPelajaran.filter((m) => m.program_id === programId);
  };

  const filteredJadwal = useMemo(() => {
    return jadwalList
      .filter((item) => {
        if (item.minggu_ke !== selectedMinggu) return false;
        if (selectedProgramId !== 'all' && item.program_id !== selectedProgramId) return false;
        return true;
      })
      .sort((a, b) => {
        const progCmp = a.program.localeCompare(b.program);
        if (progCmp !== 0) return progCmp;
        const dayA = HARI_OPTIONS.indexOf(a.hari);
        const dayB = HARI_OPTIONS.indexOf(b.hari);
        return (dayA === -1 ? 99 : dayA) - (dayB === -1 ? 99 : dayB);
      });
  }, [jadwalList, selectedMinggu, selectedProgramId]);

  const filteredMapelList = useMemo(() => {
    return mataPelajaran.filter(
      (m) => mapelProgramFilter === 'all' || m.program_id === mapelProgramFilter
    );
  }, [mataPelajaran, mapelProgramFilter]);

  // ===== Jadwal Handlers =====
  const openAddJadwalModal = () => {
    setError('');
    const targetProgId =
      selectedProgramId !== 'all'
        ? selectedProgramId
        : programs[0]?.id ?? '';
    const progSubjects = getMapelForProgram(targetProgId);

    setFormMinggu(selectedMinggu);
    setFormProgramId(targetProgId);
    setFormHari(HARI_OPTIONS[0]);
    setFormMapel1Id(progSubjects[0]?.id ?? '');
    setFormMapel2Id('');
    setShowJadwalModal(true);
  };

  const handleModalProgramChange = (programId: number) => {
    setFormProgramId(programId);
    const progSubjects = getMapelForProgram(programId);
    setFormMapel1Id(progSubjects[0]?.id ?? '');
    setFormMapel2Id('');
  };

  const handleAddJadwalSubmit = async () => {
    if (!formProgramId || !formMapel1Id) {
      setError('Program dan Mata Pelajaran 1 wajib dipilih');
      return;
    }

    setIsSubmittingJadwal(true);
    setError('');

    try {
      const res = await fetch('/api/jadwal-mapel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          minggu_ke: formMinggu,
          hari: formHari,
          program_id: formProgramId,
          mapel_1_id: formMapel1Id,
          mapel_2_id: formMapel2Id || null,
        }),
      });

      const data = (await res.json()) as { error?: string; jadwal?: JadwalMapelItem };
      if (!res.ok || !data.jadwal) {
        throw new Error(data.error || 'Gagal menyimpan jadwal');
      }

      const saved = data.jadwal;
      setJadwalList((prev) => {
        const exists = prev.some((item) => item.id === saved.id);
        if (exists) {
          return prev.map((item) => (item.id === saved.id ? saved : item));
        }
        return [...prev, saved];
      });

      setSelectedMinggu(saved.minggu_ke);
      setShowJadwalModal(false);
      showTempSuccess(`Jadwal ${saved.program} (${saved.hari}, Minggu ${saved.minggu_ke}) berhasil disimpan.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan jadwal');
    } finally {
      setIsSubmittingJadwal(false);
    }
  };

  const startEditJadwal = (item: JadwalMapelItem) => {
    setError('');
    setEditingJadwalId(item.id);
    setEditMapel1Id(item.mapel_1_id);
    setEditMapel2Id(item.mapel_2_id ?? '');
  };

  const cancelEditJadwal = () => {
    setEditingJadwalId(null);
    setEditMapel1Id('');
    setEditMapel2Id('');
  };

  const saveEditJadwal = async (item: JadwalMapelItem) => {
    if (!editMapel1Id) {
      setError('Mata pelajaran 1 wajib dipilih');
      return;
    }

    setIsSavingJadwal(true);
    setError('');

    try {
      const res = await fetch('/api/jadwal-mapel', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: item.id,
          minggu_ke: item.minggu_ke,
          hari: item.hari,
          program_id: item.program_id,
          mapel_1_id: editMapel1Id,
          mapel_2_id: editMapel2Id || null,
        }),
      });

      const data = (await res.json()) as { error?: string; jadwal?: JadwalMapelItem };
      if (!res.ok || !data.jadwal) {
        throw new Error(data.error || 'Gagal memperbarui jadwal');
      }

      const updated = data.jadwal;
      setJadwalList((prev) => prev.map((row) => (row.id === updated.id ? updated : row)));
      setEditingJadwalId(null);
      showTempSuccess(`Jadwal ${updated.program} (${updated.hari}) berhasil diperbarui.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui jadwal');
    } finally {
      setIsSavingJadwal(false);
    }
  };

  const handleDeleteJadwal = async (item: JadwalMapelItem) => {
    if (!confirm(`Hapus jadwal ${item.program} hari ${item.hari} (Minggu ${item.minggu_ke})?`)) {
      return;
    }

    setError('');
    try {
      const res = await fetch(`/api/jadwal-mapel?id=${item.id}`, {
        method: 'DELETE',
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menghapus jadwal');
      }

      setJadwalList((prev) => prev.filter((row) => row.id !== item.id));
      showTempSuccess(`Jadwal ${item.program} (${item.hari}) berhasil dihapus.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus jadwal');
    }
  };

  // ===== Mata Pelajaran Handlers =====
  const handleAddMapel = async () => {
    if (!newMapelProgramId || !newMapelNama.trim()) {
      setError('Program dan nama mata pelajaran wajib diisi');
      return;
    }

    setIsAddingMapel(true);
    setError('');

    try {
      const res = await fetch('/api/mata-pelajaran', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          program_id: newMapelProgramId,
          nama: newMapelNama.trim(),
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        mataPelajaran?: MataPelajaranItem;
      };
      if (!res.ok || !data.mataPelajaran) {
        throw new Error(data.error || 'Gagal menambah mata pelajaran');
      }

      const created = data.mataPelajaran;
      setMataPelajaran((prev) =>
        [...prev, created].sort(
          (a, b) => a.program.localeCompare(b.program) || a.nama.localeCompare(b.nama)
        )
      );
      setPrograms((prev) =>
        prev.map((p) =>
          p.id === created.program_id ? { ...p, jumlah_mapel: p.jumlah_mapel + 1 } : p
        )
      );
      setNewMapelNama('');
      showTempSuccess(`Mata pelajaran "${created.nama}" berhasil ditambahkan.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah mata pelajaran');
    } finally {
      setIsAddingMapel(false);
    }
  };

  const startEditMapel = (item: MataPelajaranItem) => {
    setError('');
    setEditingMapelId(item.id);
    setEditMapelProgramId(item.program_id);
    setEditMapelNama(item.nama);
  };

  const cancelEditMapel = () => {
    setEditingMapelId(null);
    setEditMapelProgramId('');
    setEditMapelNama('');
  };

  const saveEditMapel = async (item: MataPelajaranItem) => {
    if (!editMapelProgramId || !editMapelNama.trim()) {
      setError('Program dan nama mata pelajaran wajib diisi');
      return;
    }

    setIsSavingMapel(true);
    setError('');

    try {
      const res = await fetch('/api/mata-pelajaran', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: item.id,
          program_id: editMapelProgramId,
          nama: editMapelNama.trim(),
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        mataPelajaran?: MataPelajaranItem;
      };
      if (!res.ok || !data.mataPelajaran) {
        throw new Error(data.error || 'Gagal memperbarui mata pelajaran');
      }

      const updated = data.mataPelajaran;
      setMataPelajaran((prev) =>
        prev
          .map((m) => (m.id === updated.id ? updated : m))
          .sort((a, b) => a.program.localeCompare(b.program) || a.nama.localeCompare(b.nama))
      );
      // Sync renamed subject in jadwalList local state
      setJadwalList((prev) =>
        prev.map((j) => ({
          ...j,
          mapel_1: j.mapel_1_id === updated.id ? updated.nama : j.mapel_1,
          mapel_2: j.mapel_2_id === updated.id ? updated.nama : j.mapel_2,
        }))
      );
      setEditingMapelId(null);
      showTempSuccess(`Mata pelajaran "${updated.nama}" berhasil diperbarui.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui mata pelajaran');
    } finally {
      setIsSavingMapel(false);
    }
  };

  const handleDeleteMapel = async (item: MataPelajaranItem) => {
    if (!confirm(`Hapus mata pelajaran "${item.nama}" (${item.program})?`)) {
      return;
    }

    setError('');
    try {
      const res = await fetch(`/api/mata-pelajaran?id=${item.id}`, {
        method: 'DELETE',
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menghapus mata pelajaran');
      }

      setMataPelajaran((prev) => prev.filter((m) => m.id !== item.id));
      setPrograms((prev) =>
        prev.map((p) =>
          p.id === item.program_id
            ? { ...p, jumlah_mapel: Math.max(0, p.jumlah_mapel - 1) }
            : p
        )
      );
      showTempSuccess(`Mata pelajaran "${item.nama}" berhasil dihapus.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus mata pelajaran');
    }
  };

  // ===== Program Handlers =====
  const handleAddProgram = async () => {
    if (!newProgramNama.trim()) {
      setError('Nama program wajib diisi');
      return;
    }

    setIsAddingProgram(true);
    setError('');

    try {
      const res = await fetch('/api/programs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nama: newProgramNama.trim() }),
      });

      const data = (await res.json()) as { error?: string; program?: ProgramItem };
      if (!res.ok || !data.program) {
        throw new Error(data.error || 'Gagal menambah program');
      }

      const created = data.program;
      setPrograms((prev) => [...prev, created].sort((a, b) => a.nama.localeCompare(b.nama)));
      setNewProgramNama('');
      showTempSuccess(`Program "${created.nama}" berhasil ditambahkan.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah program');
    } finally {
      setIsAddingProgram(false);
    }
  };

  const startEditProgram = (item: ProgramItem) => {
    setError('');
    setEditingProgramId(item.id);
    setEditProgramNama(item.nama);
  };

  const cancelEditProgram = () => {
    setEditingProgramId(null);
    setEditProgramNama('');
  };

  const saveEditProgram = async (item: ProgramItem) => {
    if (!editProgramNama.trim()) {
      setError('Nama program tidak boleh kosong');
      return;
    }

    setIsSavingProgram(true);
    setError('');

    try {
      const res = await fetch('/api/programs', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, nama: editProgramNama.trim() }),
      });

      const data = (await res.json()) as {
        error?: string;
        program?: { id: number; nama: string };
      };
      if (!res.ok || !data.program) {
        throw new Error(data.error || 'Gagal memperbarui program');
      }

      const updated = data.program;
      setPrograms((prev) =>
        prev
          .map((p) => (p.id === updated.id ? { ...p, nama: updated.nama } : p))
          .sort((a, b) => a.nama.localeCompare(b.nama))
      );
      setMataPelajaran((prev) =>
        prev.map((m) => (m.program_id === updated.id ? { ...m, program: updated.nama } : m))
      );
      setJadwalList((prev) =>
        prev.map((j) => (j.program_id === updated.id ? { ...j, program: updated.nama } : j))
      );
      setEditingProgramId(null);
      showTempSuccess(`Program berhasil diubah menjadi "${updated.nama}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui program');
    } finally {
      setIsSavingProgram(false);
    }
  };

  const handleDeleteProgram = async (item: ProgramItem) => {
    if (!confirm(`Hapus program "${item.nama}"?`)) {
      return;
    }

    setError('');
    try {
      const res = await fetch(`/api/programs?id=${item.id}`, {
        method: 'DELETE',
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menghapus program');
      }

      setPrograms((prev) => prev.filter((p) => p.id !== item.id));
      showTempSuccess(`Program "${item.nama}" berhasil dihapus.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus program');
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-screen overflow-hidden bg-[#f4faf6]">
        <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
        <div className="flex-1 flex flex-col h-screen overflow-hidden lg:ml-0">
          <Header onMenuToggle={() => setIsSidebarOpen(!isSidebarOpen)} />
          <main className="flex-1 p-4 lg:p-8 max-w-6xl w-full mx-auto flex items-center justify-center">
            <div className="text-center">
              <div className="w-12 h-12 border-4 border-green-mid border-t-transparent rounded-full animate-spin mx-auto"></div>
              <p className="mt-4 text-gray-500">Memuat pengaturan...</p>
            </div>
          </main>
        </div>
      </div>
    );
  }

  const modalSubjects = getMapelForProgram(formProgramId);

  return (
    <div className="flex h-screen overflow-hidden bg-[#f4faf6]">
      <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
      <div className="flex-1 flex flex-col h-screen overflow-hidden lg:ml-0">
        <Header onMenuToggle={() => setIsSidebarOpen(!isSidebarOpen)} />

        <main className="flex-1 p-4 lg:p-8 max-w-6xl w-full mx-auto flex flex-col overflow-hidden">
          <div className="flex flex-col h-full gap-5">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0">
              <div>
                <h1 className="text-2xl font-bold text-[#1a4731] flex items-center gap-2">
                  <Settings className="w-7 h-7 text-green-mid" />
                  Kelola Jadwal
                </h1>
                <p className="text-sm text-gray-500 mt-1">
                  Pengaturan • Kelola Program, Mata Pelajaran, dan Jadwal Mingguan
                </p>
              </div>
              {activeTab === 'jadwal' && (
                <button
                  type="button"
                  onClick={openAddJadwalModal}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 bg-green-mid text-white rounded-xl text-sm font-medium hover:bg-green-dark transition"
                >
                  <Plus className="w-4 h-4" />
                  Tambah / Atur Jadwal
                </button>
              )}
            </div>

            {/* Section Tabs */}
            <div className="flex flex-wrap gap-2 shrink-0">
              {[
                { id: 'jadwal' as const, label: 'Jadwal Mingguan', icon: Calendar },
                { id: 'mapel' as const, label: 'Mata Pelajaran', icon: BookOpen },
                { id: 'program' as const, label: 'Program', icon: Layers },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      setError('');
                    }}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition ${
                      active
                        ? 'bg-[#1a4731] text-white shadow-sm'
                        : 'bg-white text-[#1a4731] hover:bg-[#e3f3e8]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Alerts */}
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm flex items-center gap-2 shrink-0">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {successMsg && (
              <div className="p-3 bg-green-50 border border-green-200 text-green-700 rounded-xl text-sm flex items-center gap-2 shrink-0">
                <Check className="w-4 h-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* ===== TAB 1: JADWAL MINGGUAN ===== */}
            {activeTab === 'jadwal' && (
              <>
                <div className="bg-white rounded-2xl shadow-sm p-4 space-y-4 shrink-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {[1, 2, 3, 4].map((week) => {
                      const isSelected = selectedMinggu === week;
                      const isCurrentWeek = initialWeek === week;
                      return (
                        <button
                          key={week}
                          type="button"
                          onClick={() => {
                            setSelectedMinggu(week);
                            cancelEditJadwal();
                          }}
                          className={`px-4 py-2 rounded-xl text-sm font-medium transition flex items-center gap-2 ${
                            isSelected
                              ? 'bg-[#1a4731] text-white shadow-sm'
                              : 'bg-[#f4faf6] text-[#1a4731] hover:bg-[#e3f3e8]'
                          }`}
                        >
                          <Calendar className="w-4 h-4" />
                          Minggu {week}
                          {isCurrentWeek && (
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                                isSelected
                                  ? 'bg-white/20 text-white'
                                  : 'bg-green-mid/15 text-green-dark'
                              }`}
                            >
                              Minggu Ini
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-100">
                    <span className="text-xs font-medium text-gray-500 mr-1">Program:</span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedProgramId('all');
                        cancelEditJadwal();
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                        selectedProgramId === 'all'
                          ? 'bg-green-mid text-white'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      Semua Program
                    </button>
                    {programs.map((prog) => (
                      <button
                        key={prog.id}
                        type="button"
                        onClick={() => {
                          setSelectedProgramId(prog.id);
                          cancelEditJadwal();
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                          selectedProgramId === prog.id
                            ? 'bg-green-mid text-white'
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}
                      >
                        {prog.nama}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-white rounded-2xl shadow-md flex flex-col flex-1 overflow-hidden">
                  <div className="overflow-auto flex-1">
                    {filteredJadwal.length === 0 ? (
                      <div className="text-center py-12 px-4">
                        <BookOpen className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                        <p className="text-gray-500 text-sm">
                          Belum ada jadwal untuk Minggu {selectedMinggu}.
                        </p>
                      </div>
                    ) : (
                      <>
                        {/* Desktop Table */}
                        <table className="hidden md:table w-full text-left border-collapse">
                          <thead className="bg-[#f4faf6] sticky top-0 z-10 border-b border-gray-100">
                            <tr>
                              <th className="py-3.5 px-5 text-xs font-semibold text-[#1a4731] uppercase">Hari</th>
                              <th className="py-3.5 px-5 text-xs font-semibold text-[#1a4731] uppercase">Program</th>
                              <th className="py-3.5 px-5 text-xs font-semibold text-[#1a4731] uppercase">Mata Pelajaran 1</th>
                              <th className="py-3.5 px-5 text-xs font-semibold text-[#1a4731] uppercase">Mata Pelajaran 2</th>
                              <th className="py-3.5 px-5 text-xs font-semibold text-[#1a4731] uppercase text-right">Aksi</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100">
                            {filteredJadwal.map((item) => {
                              const isEditing = editingJadwalId === item.id;
                              const rowSubjects = getMapelForProgram(item.program_id);
                              return (
                                <tr key={item.id} className="hover:bg-[#f9fcf9] transition">
                                  <td className="py-3.5 px-5 text-sm font-semibold text-[#1a4731]">
                                    {item.hari}
                                  </td>
                                  <td className="py-3.5 px-5 text-sm">
                                    <span className="inline-block px-2.5 py-1 rounded-full text-xs font-medium bg-[#edf7f0] text-[#2d6a4f]">
                                      {item.program}
                                    </span>
                                  </td>
                                  <td className="py-3.5 px-5 text-sm text-gray-700">
                                    {isEditing ? (
                                      <select
                                        value={editMapel1Id}
                                        onChange={(e) => setEditMapel1Id(Number(e.target.value))}
                                        className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-mid"
                                      >
                                        {rowSubjects.map((m) => (
                                          <option key={m.id} value={m.id}>
                                            {m.nama}
                                          </option>
                                        ))}
                                      </select>
                                    ) : (
                                      item.mapel_1 || '-'
                                    )}
                                  </td>
                                  <td className="py-3.5 px-5 text-sm text-gray-700">
                                    {isEditing ? (
                                      <select
                                        value={editMapel2Id}
                                        onChange={(e) =>
                                          setEditMapel2Id(e.target.value ? Number(e.target.value) : '')
                                        }
                                        className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-mid"
                                      >
                                        <option value="">-- Tidak ada --</option>
                                        {rowSubjects.map((m) => (
                                          <option key={m.id} value={m.id}>
                                            {m.nama}
                                          </option>
                                        ))}
                                      </select>
                                    ) : (
                                      item.mapel_2 || '-'
                                    )}
                                  </td>
                                  <td className="py-3.5 px-5 text-right">
                                    {isEditing ? (
                                      <div className="inline-flex items-center gap-2">
                                        <button
                                          type="button"
                                          onClick={() => saveEditJadwal(item)}
                                          disabled={isSavingJadwal}
                                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-green-mid text-white rounded-lg text-xs font-medium hover:bg-green-dark transition disabled:opacity-50"
                                        >
                                          <Save className="w-3.5 h-3.5" />
                                          Simpan
                                        </button>
                                        <button
                                          type="button"
                                          onClick={cancelEditJadwal}
                                          disabled={isSavingJadwal}
                                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-gray-100 text-gray-600 rounded-lg text-xs font-medium hover:bg-gray-200 transition"
                                        >
                                          <X className="w-3.5 h-3.5" />
                                          Batal
                                        </button>
                                      </div>
                                    ) : (
                                      <div className="inline-flex items-center gap-2">
                                        <button
                                          type="button"
                                          onClick={() => startEditJadwal(item)}
                                          className="p-2 text-gray-500 hover:text-green-dark hover:bg-[#edf7f0] rounded-lg transition"
                                          title="Edit jadwal"
                                        >
                                          <Edit className="w-4 h-4" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteJadwal(item)}
                                          className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition"
                                          title="Hapus jadwal"
                                        >
                                          <Trash2 className="w-4 h-4" />
                                        </button>
                                      </div>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>

                        {/* Mobile Cards */}
                        <div className="md:hidden p-4 space-y-3">
                          {filteredJadwal.map((item) => {
                            const isEditing = editingJadwalId === item.id;
                            const rowSubjects = getMapelForProgram(item.program_id);
                            return (
                              <div
                                key={item.id}
                                className="p-4 rounded-xl bg-[#f4faf6] border border-green-100 space-y-3"
                              >
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <span className="font-semibold text-sm text-[#1a4731]">
                                      {item.hari}
                                    </span>
                                    <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-white text-[#2d6a4f]">
                                      {item.program}
                                    </span>
                                  </div>
                                  {!isEditing && (
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => startEditJadwal(item)}
                                        className="p-1.5 text-gray-500 hover:text-green-dark rounded-lg"
                                      >
                                        <Edit className="w-4 h-4" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteJadwal(item)}
                                        className="p-1.5 text-gray-400 hover:text-red-500 rounded-lg"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    </div>
                                  )}
                                </div>

                                {isEditing ? (
                                  <div className="space-y-2">
                                    <select
                                      value={editMapel1Id}
                                      onChange={(e) => setEditMapel1Id(Number(e.target.value))}
                                      className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-sm"
                                    >
                                      {rowSubjects.map((m) => (
                                        <option key={m.id} value={m.id}>
                                          {m.nama}
                                        </option>
                                      ))}
                                    </select>
                                    <select
                                      value={editMapel2Id}
                                      onChange={(e) =>
                                        setEditMapel2Id(e.target.value ? Number(e.target.value) : '')
                                      }
                                      className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-sm"
                                    >
                                      <option value="">-- Tidak ada --</option>
                                      {rowSubjects.map((m) => (
                                        <option key={m.id} value={m.id}>
                                          {m.nama}
                                        </option>
                                      ))}
                                    </select>
                                    <div className="flex justify-end gap-2 pt-1">
                                      <button
                                        type="button"
                                        onClick={cancelEditJadwal}
                                        disabled={isSavingJadwal}
                                        className="px-3 py-1.5 bg-white text-gray-600 rounded-lg text-xs font-medium border border-gray-200"
                                      >
                                        Batal
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => saveEditJadwal(item)}
                                        disabled={isSavingJadwal}
                                        className="px-3 py-1.5 bg-green-mid text-white rounded-lg text-xs font-medium"
                                      >
                                        Simpan
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="grid grid-cols-2 gap-2 text-xs">
                                    <div className="bg-white p-2.5 rounded-lg">
                                      <span className="text-gray-400 block mb-0.5">Mapel 1</span>
                                      <span className="font-medium text-gray-800">{item.mapel_1 || '-'}</span>
                                    </div>
                                    <div className="bg-white p-2.5 rounded-lg">
                                      <span className="text-gray-400 block mb-0.5">Mapel 2</span>
                                      <span className="font-medium text-gray-800">{item.mapel_2 || '-'}</span>
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </>
            )}

            {/* ===== TAB 2: MATA PELAJARAN ===== */}
            {activeTab === 'mapel' && (
              <>
                <div className="bg-white rounded-2xl shadow-sm p-4 space-y-4 shrink-0">
                  <div className="flex flex-col sm:flex-row gap-3">
                    <select
                      value={newMapelProgramId}
                      onChange={(e) => setNewMapelProgramId(Number(e.target.value))}
                      className="px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-mid"
                    >
                      {programs.map((prog) => (
                        <option key={prog.id} value={prog.id}>
                          {prog.nama}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={newMapelNama}
                      onChange={(e) => setNewMapelNama(e.target.value)}
                      placeholder="Nama mata pelajaran baru..."
                      className="flex-1 px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-mid"
                    />
                    <button
                      type="button"
                      onClick={handleAddMapel}
                      disabled={isAddingMapel}
                      className="flex items-center justify-center gap-2 px-4 py-2 bg-green-mid text-white rounded-xl text-sm font-medium hover:bg-green-dark transition disabled:opacity-50"
                    >
                      <Plus className="w-4 h-4" />
                      {isAddingMapel ? 'Menambah...' : 'Tambah Mapel'}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-100">
                    <span className="text-xs font-medium text-gray-500 mr-1">Filter:</span>
                    <button
                      type="button"
                      onClick={() => setMapelProgramFilter('all')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                        mapelProgramFilter === 'all'
                          ? 'bg-green-mid text-white'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      Semua Program
                    </button>
                    {programs.map((prog) => (
                      <button
                        key={prog.id}
                        type="button"
                        onClick={() => setMapelProgramFilter(prog.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                          mapelProgramFilter === prog.id
                            ? 'bg-green-mid text-white'
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}
                      >
                        {prog.nama}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-white rounded-2xl shadow-md flex flex-col flex-1 overflow-hidden">
                  <div className="overflow-auto flex-1">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-[#f4faf6] sticky top-0 z-10 border-b border-gray-100">
                        <tr>
                          <th className="py-3.5 px-5 text-xs font-semibold text-[#1a4731] uppercase">Mata Pelajaran</th>
                          <th className="py-3.5 px-5 text-xs font-semibold text-[#1a4731] uppercase">Program</th>
                          <th className="py-3.5 px-5 text-xs font-semibold text-[#1a4731] uppercase text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {filteredMapelList.map((item) => {
                          const isEditing = editingMapelId === item.id;
                          return (
                            <tr key={item.id} className="hover:bg-[#f9fcf9] transition">
                              <td className="py-3.5 px-5 text-sm font-medium text-[#1a4731]">
                                {isEditing ? (
                                  <input
                                    type="text"
                                    value={editMapelNama}
                                    onChange={(e) => setEditMapelNama(e.target.value)}
                                    className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm"
                                  />
                                ) : (
                                  item.nama
                                )}
                              </td>
                              <td className="py-3.5 px-5 text-sm">
                                {isEditing ? (
                                  <select
                                    value={editMapelProgramId}
                                    onChange={(e) => setEditMapelProgramId(Number(e.target.value))}
                                    className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm"
                                  >
                                    {programs.map((prog) => (
                                      <option key={prog.id} value={prog.id}>
                                        {prog.nama}
                                      </option>
                                    ))}
                                  </select>
                                ) : (
                                  <span className="inline-block px-2.5 py-1 rounded-full text-xs font-medium bg-[#edf7f0] text-[#2d6a4f]">
                                    {item.program}
                                  </span>
                                )}
                              </td>
                              <td className="py-3.5 px-5 text-right">
                                {isEditing ? (
                                  <div className="inline-flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => saveEditMapel(item)}
                                      disabled={isSavingMapel}
                                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-green-mid text-white rounded-lg text-xs font-medium hover:bg-green-dark"
                                    >
                                      <Save className="w-3.5 h-3.5" />
                                      Simpan
                                    </button>
                                    <button
                                      type="button"
                                      onClick={cancelEditMapel}
                                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-gray-100 text-gray-600 rounded-lg text-xs font-medium"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                      Batal
                                    </button>
                                  </div>
                                ) : (
                                  <div className="inline-flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => startEditMapel(item)}
                                      className="p-2 text-gray-500 hover:text-green-dark hover:bg-[#edf7f0] rounded-lg transition"
                                    >
                                      <Edit className="w-4 h-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteMapel(item)}
                                      className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}

            {/* ===== TAB 3: PROGRAM ===== */}
            {activeTab === 'program' && (
              <>
                <div className="bg-white rounded-2xl shadow-sm p-4 shrink-0">
                  <div className="flex flex-col sm:flex-row gap-3">
                    <input
                      type="text"
                      value={newProgramNama}
                      onChange={(e) => setNewProgramNama(e.target.value)}
                      placeholder="Nama program baru (misal: Olimpiade)..."
                      className="flex-1 px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-mid"
                    />
                    <button
                      type="button"
                      onClick={handleAddProgram}
                      disabled={isAddingProgram}
                      className="flex items-center justify-center gap-2 px-4 py-2 bg-green-mid text-white rounded-xl text-sm font-medium hover:bg-green-dark transition disabled:opacity-50"
                    >
                      <Plus className="w-4 h-4" />
                      {isAddingProgram ? 'Menambah...' : 'Tambah Program'}
                    </button>
                  </div>
                </div>

                <div className="bg-white rounded-2xl shadow-md flex flex-col flex-1 overflow-hidden">
                  <div className="overflow-auto flex-1">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-[#f4faf6] sticky top-0 z-10 border-b border-gray-100">
                        <tr>
                          <th className="py-3.5 px-5 text-xs font-semibold text-[#1a4731] uppercase">Nama Program</th>
                          <th className="py-3.5 px-5 text-xs font-semibold text-[#1a4731] uppercase">Mata Pelajaran</th>
                          <th className="py-3.5 px-5 text-xs font-semibold text-[#1a4731] uppercase">Murid</th>
                          <th className="py-3.5 px-5 text-xs font-semibold text-[#1a4731] uppercase text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {programs.map((item) => {
                          const isEditing = editingProgramId === item.id;
                          return (
                            <tr key={item.id} className="hover:bg-[#f9fcf9] transition">
                              <td className="py-3.5 px-5 text-sm font-semibold text-[#1a4731]">
                                {isEditing ? (
                                  <input
                                    type="text"
                                    value={editProgramNama}
                                    onChange={(e) => setEditProgramNama(e.target.value)}
                                    className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm"
                                  />
                                ) : (
                                  item.nama
                                )}
                              </td>
                              <td className="py-3.5 px-5 text-sm text-gray-600">
                                {item.jumlah_mapel} mapel
                              </td>
                              <td className="py-3.5 px-5 text-sm text-gray-600">
                                {item.jumlah_murid} murid
                              </td>
                              <td className="py-3.5 px-5 text-right">
                                {isEditing ? (
                                  <div className="inline-flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => saveEditProgram(item)}
                                      disabled={isSavingProgram}
                                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-green-mid text-white rounded-lg text-xs font-medium hover:bg-green-dark"
                                    >
                                      <Save className="w-3.5 h-3.5" />
                                      Simpan
                                    </button>
                                    <button
                                      type="button"
                                      onClick={cancelEditProgram}
                                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-gray-100 text-gray-600 rounded-lg text-xs font-medium"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                      Batal
                                    </button>
                                  </div>
                                ) : (
                                  <div className="inline-flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => startEditProgram(item)}
                                      className="p-2 text-gray-500 hover:text-green-dark hover:bg-[#edf7f0] rounded-lg transition"
                                    >
                                      <Edit className="w-4 h-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteProgram(item)}
                                      className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>
        </main>
      </div>

      {/* Add / Upsert Jadwal Modal */}
      {showJadwalModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-[#1a4731]">Atur Jadwal Mingguan</h3>
              <button
                type="button"
                onClick={() => setShowJadwalModal(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    Minggu ke
                  </label>
                  <select
                    value={formMinggu}
                    onChange={(e) => setFormMinggu(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-mid"
                  >
                    {[1, 2, 3, 4].map((w) => (
                      <option key={w} value={w}>
                        Minggu {w}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    Hari
                  </label>
                  <select
                    value={formHari}
                    onChange={(e) => setFormHari(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-mid"
                  >
                    {HARI_OPTIONS.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  Program
                </label>
                <select
                  value={formProgramId}
                  onChange={(e) => handleModalProgramChange(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-mid"
                >
                  {programs.map((prog) => (
                    <option key={prog.id} value={prog.id}>
                      {prog.nama}
                    </option>
                  ))}
                </select>
              </div>

              {modalSubjects.length === 0 ? (
                <div className="p-3 bg-yellow-50 border border-yellow-200 text-yellow-800 rounded-xl text-xs">
                  Program ini belum memiliki mata pelajaran. Silakan tambahkan terlebih dahulu di tab <strong>Mata Pelajaran</strong>.
                </div>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      Mata Pelajaran 1
                    </label>
                    <select
                      value={formMapel1Id}
                      onChange={(e) => setFormMapel1Id(Number(e.target.value))}
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-mid"
                    >
                      {modalSubjects.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.nama}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      Mata Pelajaran 2 (Opsional)
                    </label>
                    <select
                      value={formMapel2Id}
                      onChange={(e) =>
                        setFormMapel2Id(e.target.value ? Number(e.target.value) : '')
                      }
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-mid"
                    >
                      <option value="">-- Tidak ada --</option>
                      {modalSubjects.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.nama}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              <p className="text-xs text-gray-400">
                Jika jadwal untuk minggu, hari, dan program tersebut sudah ada, data akan diperbarui otomatis.
              </p>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowJadwalModal(false)}
                  className="px-4 py-2 text-sm font-medium text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200 transition"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleAddJadwalSubmit}
                  disabled={isSubmittingJadwal || modalSubjects.length === 0}
                  className="px-4 py-2 text-sm font-medium text-white bg-green-mid rounded-xl hover:bg-green-dark transition disabled:opacity-50"
                >
                  {isSubmittingJadwal ? 'Menyimpan...' : 'Simpan Jadwal'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
