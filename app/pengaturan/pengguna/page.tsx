'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  Users,
  Plus,
  Search,
  Eye,
  Edit,
  X,
  Check,
  AlertCircle,
  ShieldAlert,
  Calendar,
  Phone,
  Mail,
} from 'lucide-react';
import Sidebar from '@/app/components/Sidebar';
import Header from '@/app/components/Header';
import { getCachedCurrentUser, getCurrentUser } from '@/lib/clientAuth';
import type { UserRole } from '@/lib/roles';

interface ProgramOption {
  id: number;
  nama: string;
}

interface ManagedUser {
  id: number;
  username: string;
  role: UserRole;
  nama: string;
  bergabung: string;
  kelas: string;
  program_id: number | null;
  program: string;
  jadwal_les: string;
  no_hp_ortu: string;
  no_hp: string;
  email: string;
}

export default function KelolaPenggunaPage() {
  const router = useRouter();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [programs, setPrograms] = useState<ProgramOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<'Semua' | UserRole>('Semua');

  // View detail modal
  const [viewingUser, setViewingUser] = useState<ManagedUser | null>(null);

  // Create user modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createRole, setCreateRole] = useState<UserRole>('Murid');
  const [createUsername, setCreateUsername] = useState('');
  const [createPassword, setCreatePassword] = useState('');
  const [createNama, setCreateNama] = useState('');
  const [createKelas, setCreateKelas] = useState('');
  const [createProgramId, setCreateProgramId] = useState<number | ''>('');
  const [createJadwalLes, setCreateJadwalLes] = useState('');
  const [createNoHpOrtu, setCreateNoHpOrtu] = useState('');
  const [createNoHp, setCreateNoHp] = useState('');
  const [createEmail, setCreateEmail] = useState('');
  const [createError, setCreateError] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  // Edit user modal + 2-step confirmation
  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null);
  const [editRole, setEditRole] = useState<UserRole>('Murid');
  const [editNama, setEditNama] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editKelas, setEditKelas] = useState('');
  const [editProgramId, setEditProgramId] = useState<number | ''>('');
  const [editJadwalLes, setEditJadwalLes] = useState('');
  const [editNoHpOrtu, setEditNoHpOrtu] = useState('');
  const [editNoHp, setEditNoHp] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editError, setEditError] = useState('');
  const [confirmStep, setConfirmStep] = useState<0 | 1 | 2>(0);
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    let active = true;

    const loadData = async () => {
      try {
        const currentUser = getCachedCurrentUser() ?? (await getCurrentUser());
        if (!active) return;

        if (!currentUser) {
          router.push('/login');
          return;
        }
        if (currentUser.role !== 'Admin') {
          router.push('/dashboard');
          return;
        }

        const res = await fetch('/api/users');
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
          throw new Error('Gagal mengambil daftar pengguna');
        }

        const data = (await res.json()) as {
          users?: ManagedUser[];
          programs?: ProgramOption[];
        };
        const loadedPrograms = data.programs || [];
        setUsers(data.users || []);
        setPrograms(loadedPrograms);
        if (loadedPrograms.length > 0) {
          setCreateProgramId(loadedPrograms[0].id);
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
    }, 3500);
  };

  const roleCounts = useMemo(() => {
    return {
      Semua: users.length,
      Murid: users.filter((u) => u.role === 'Murid').length,
      Guru: users.filter((u) => u.role === 'Guru').length,
      Admin: users.filter((u) => u.role === 'Admin').length,
    };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'Semua' && u.role !== roleFilter) return false;
      if (q) {
        const matchName = u.nama.toLowerCase().includes(q);
        const matchUser = u.username.toLowerCase().includes(q);
        if (!matchName && !matchUser) return false;
      }
      return true;
    });
  }, [users, roleFilter, searchTerm]);

  const getRoleBadgeClass = (role: UserRole) => {
    if (role === 'Admin') return 'bg-purple-100 text-purple-700';
    if (role === 'Guru') return 'bg-blue-100 text-blue-700';
    return 'bg-green-100 text-green-700';
  };

  const openCreateModal = () => {
    setCreateError('');
    setCreateRole('Murid');
    setCreateUsername('');
    setCreatePassword('');
    setCreateNama('');
    setCreateKelas('');
    setCreateProgramId(programs[0]?.id ?? '');
    setCreateJadwalLes('');
    setCreateNoHpOrtu('');
    setCreateNoHp('');
    setCreateEmail('');
    setShowCreateModal(true);
  };

  const handleCreateSubmit = async () => {
    setCreateError('');
    if (!createUsername.trim() || /\s/.test(createUsername.trim())) {
      setCreateError('Username wajib diisi tanpa spasi');
      return;
    }
    if (createPassword.length < 3) {
      setCreateError('Password minimal 3 karakter');
      return;
    }
    if (!createNama.trim()) {
      setCreateError('Nama lengkap wajib diisi');
      return;
    }
    if (createRole === 'Murid' && !createProgramId) {
      setCreateError('Program wajib dipilih untuk murid');
      return;
    }

    setIsCreating(true);
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: createUsername.trim(),
          password: createPassword,
          role: createRole,
          nama: createNama.trim(),
          kelas: createKelas.trim(),
          program_id: createRole === 'Murid' ? createProgramId : null,
          jadwal_les: createJadwalLes.trim(),
          no_hp_ortu: createNoHpOrtu.trim() || '-',
          no_hp: createNoHp.trim() || '-',
          email: createEmail.trim() || '-',
        }),
      });

      const data = (await res.json()) as { error?: string; user?: ManagedUser };
      if (!res.ok || !data.user) {
        throw new Error(data.error || 'Gagal menambah pengguna');
      }

      const created = data.user;
      setUsers((prev) => [...prev, created]);
      setShowCreateModal(false);
      showTempSuccess(
        `Pengguna "${created.nama}" (${created.role}) berhasil ditambahkan. Tanggal bergabung: ${created.bergabung}.`
      );
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Gagal menambah pengguna');
    } finally {
      setIsCreating(false);
    }
  };

  const openEditModal = (user: ManagedUser) => {
    setEditError('');
    setConfirmStep(0);
    setEditingUser(user);
    setEditRole(user.role);
    setEditNama(user.nama);
    setEditPassword('');
    setEditKelas(user.kelas);
    setEditProgramId(user.program_id ?? programs[0]?.id ?? '');
    setEditJadwalLes(user.jadwal_les);
    setEditNoHpOrtu(user.no_hp_ortu === '-' ? '' : user.no_hp_ortu);
    setEditNoHp(user.no_hp === '-' ? '' : user.no_hp);
    setEditEmail(user.email === '-' ? '' : user.email);
  };

  const handleRequestEditSave = () => {
    setEditError('');
    if (!editNama.trim()) {
      setEditError('Nama lengkap wajib diisi');
      return;
    }
    if (editPassword.trim() && editPassword.trim().length < 3) {
      setEditError('Password baru minimal 3 karakter');
      return;
    }
    if (editRole === 'Murid' && !editProgramId) {
      setEditError('Program wajib dipilih untuk murid');
      return;
    }
    setConfirmStep(1);
  };

  const handleConfirmUpdate = async () => {
    if (!editingUser) return;
    setIsUpdating(true);
    setEditError('');

    try {
      const res = await fetch('/api/users', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingUser.id,
          role: editRole,
          nama: editNama.trim(),
          password: editPassword.trim() || undefined,
          kelas: editKelas.trim(),
          program_id: editRole === 'Murid' ? editProgramId : null,
          jadwal_les: editJadwalLes.trim(),
          no_hp_ortu: editNoHpOrtu.trim() || '-',
          no_hp: editNoHp.trim() || '-',
          email: editEmail.trim() || '-',
        }),
      });

      const data = (await res.json()) as { error?: string; user?: ManagedUser };
      if (!res.ok || !data.user) {
        throw new Error(data.error || 'Gagal memperbarui pengguna');
      }

      const updated = data.user;
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      setConfirmStep(0);
      setEditingUser(null);
      showTempSuccess(`Data pengguna "${updated.nama}" berhasil diperbarui.`);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Gagal memperbarui pengguna');
      setConfirmStep(0);
    } finally {
      setIsUpdating(false);
    }
  };

  const selectedEditProgramName =
    programs.find((p) => p.id === editProgramId)?.nama || '-';

  if (isLoading) {
    return (
      <div className="flex h-screen overflow-hidden bg-[#f4faf6]">
        <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
        <div className="flex-1 flex flex-col h-screen overflow-hidden lg:ml-0">
          <Header onMenuToggle={() => setIsSidebarOpen(!isSidebarOpen)} />
          <main className="flex-1 p-4 lg:p-8 max-w-6xl w-full mx-auto flex items-center justify-center">
            <div className="text-center">
              <div className="w-12 h-12 border-4 border-green-mid border-t-transparent rounded-full animate-spin mx-auto"></div>
              <p className="mt-4 text-gray-500">Memuat daftar pengguna...</p>
            </div>
          </main>
        </div>
      </div>
    );
  }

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
                  <Users className="w-7 h-7 text-green-mid" />
                  Kelola Pengguna
                </h1>
                <p className="text-sm text-gray-500 mt-1">
                  Pengaturan • Kelola akun Murid, Guru, dan Admin
                </p>
              </div>
              <button
                type="button"
                onClick={openCreateModal}
                className="flex items-center justify-center gap-2 px-4 py-2.5 bg-green-mid text-white rounded-xl text-sm font-medium hover:bg-green-dark transition"
              >
                <Plus className="w-4 h-4" />
                Tambah Pengguna
              </button>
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

            {/* Search & Filter */}
            <div className="bg-white rounded-2xl shadow-sm p-4 space-y-3 shrink-0">
              <div className="relative">
                <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Cari nama atau username..."
                  className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-mid"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(['Semua', 'Murid', 'Guru', 'Admin'] as const).map((r) => {
                  const active = roleFilter === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRoleFilter(r)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition ${
                        active
                          ? 'bg-[#1a4731] text-white'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      {r} ({roleCounts[r]})
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Users Table / Cards */}
            <div className="bg-white rounded-2xl shadow-md flex flex-col flex-1 overflow-hidden">
              <div className="overflow-auto flex-1">
                {filteredUsers.length === 0 ? (
                  <div className="text-center py-12 px-4">
                    <Users className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                    <p className="text-gray-500 text-sm">Tidak ada pengguna ditemukan.</p>
                  </div>
                ) : (
                  <>
                    {/* Desktop Table */}
                    <table className="hidden md:table w-full text-left border-collapse">
                      <thead className="bg-[#f4faf6] sticky top-0 z-10 border-b border-gray-100">
                        <tr>
                          <th className="py-3.5 px-5 text-xs font-semibold text-[#1a4731] uppercase">Pengguna</th>
                          <th className="py-3.5 px-5 text-xs font-semibold text-[#1a4731] uppercase">Role</th>
                          <th className="py-3.5 px-5 text-xs font-semibold text-[#1a4731] uppercase">Detail / Kontak</th>
                          <th className="py-3.5 px-5 text-xs font-semibold text-[#1a4731] uppercase">Bergabung</th>
                          <th className="py-3.5 px-5 text-xs font-semibold text-[#1a4731] uppercase text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {filteredUsers.map((u) => (
                          <tr key={u.id} className="hover:bg-[#f9fcf9] transition">
                            <td className="py-3.5 px-5">
                              <div className="font-semibold text-sm text-[#1a4731]">{u.nama}</div>
                              <div className="text-xs text-gray-400">@{u.username}</div>
                            </td>
                            <td className="py-3.5 px-5">
                              <span
                                className={`inline-block px-2.5 py-1 rounded-full text-xs font-medium ${getRoleBadgeClass(
                                  u.role
                                )}`}
                              >
                                {u.role}
                              </span>
                            </td>
                            <td className="py-3.5 px-5 text-xs text-gray-600">
                              {u.role === 'Murid' ? (
                                <div className="space-y-0.5">
                                  <div>
                                    <span className="font-medium text-gray-800">{u.program || '-'}</span>
                                    {u.kelas ? ` • Kelas ${u.kelas}` : ''}
                                  </div>
                                  <div className="text-gray-400">
                                    Ortu: {u.no_hp_ortu || '-'}
                                  </div>
                                </div>
                              ) : (
                                <div className="space-y-0.5">
                                  <div>HP: {u.no_hp || '-'}</div>
                                  <div className="text-gray-400">{u.email || '-'}</div>
                                </div>
                              )}
                            </td>
                            <td className="py-3.5 px-5 text-xs text-gray-600">
                              {u.bergabung || '-'}
                            </td>
                            <td className="py-3.5 px-5 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setViewingUser(u)}
                                  className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                                  title="Lihat Detail"
                                >
                                  <Eye className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditModal(u)}
                                  className="p-2 text-gray-500 hover:text-green-dark hover:bg-[#edf7f0] rounded-lg transition"
                                  title="Edit Pengguna"
                                >
                                  <Edit className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {/* Mobile Cards */}
                    <div className="md:hidden p-4 space-y-3">
                      {filteredUsers.map((u) => (
                        <div
                          key={u.id}
                          className="p-4 rounded-xl bg-[#f4faf6] border border-green-100 space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-semibold text-sm text-[#1a4731]">{u.nama}</div>
                              <div className="text-xs text-gray-400">@{u.username}</div>
                            </div>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${getRoleBadgeClass(
                                u.role
                              )}`}
                            >
                              {u.role}
                            </span>
                          </div>

                          <div className="text-xs text-gray-600 bg-white p-2.5 rounded-lg space-y-1">
                            {u.role === 'Murid' ? (
                              <>
                                <div>Program: <strong>{u.program || '-'}</strong></div>
                                <div>Kelas: {u.kelas || '-'}</div>
                                <div>Kontak Ortu: {u.no_hp_ortu || '-'}</div>
                              </>
                            ) : (
                              <>
                                <div>No. HP: {u.no_hp || '-'}</div>
                                <div>Email: {u.email || '-'}</div>
                              </>
                            )}
                            <div>Bergabung: {u.bergabung || '-'}</div>
                          </div>

                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setViewingUser(u)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 bg-white text-gray-700 rounded-lg text-xs font-medium border border-gray-200"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Detail
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(u)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 bg-green-mid text-white rounded-lg text-xs font-medium"
                            >
                              <Edit className="w-3.5 h-3.5" />
                              Edit
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* View Detail Modal */}
      {viewingUser && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-[#1a4731]">Detail Pengguna</h3>
              <button
                type="button"
                onClick={() => setViewingUser(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex justify-between py-1.5 border-b border-gray-100">
                <span className="text-gray-500">Nama Lengkap</span>
                <span className="font-semibold text-[#1a4731]">{viewingUser.nama}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-gray-100">
                <span className="text-gray-500">Username</span>
                <span className="font-medium">@{viewingUser.username}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-gray-100">
                <span className="text-gray-500">Role</span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${getRoleBadgeClass(
                    viewingUser.role
                  )}`}
                >
                  {viewingUser.role}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-gray-100">
                <span className="text-gray-500 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" /> Bergabung
                </span>
                <span className="font-medium">{viewingUser.bergabung || '-'}</span>
              </div>

              {viewingUser.role === 'Murid' ? (
                <>
                  <div className="flex justify-between py-1.5 border-b border-gray-100">
                    <span className="text-gray-500">Program</span>
                    <span className="font-medium">{viewingUser.program || '-'}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-gray-100">
                    <span className="text-gray-500">Kelas</span>
                    <span className="font-medium">{viewingUser.kelas || '-'}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-gray-100">
                    <span className="text-gray-500">Jadwal Les</span>
                    <span className="font-medium">{viewingUser.jadwal_les || '-'}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-gray-100">
                    <span className="text-gray-500 flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5" /> Kontak Orang Tua
                    </span>
                    <span className="font-medium">{viewingUser.no_hp_ortu || '-'}</span>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex justify-between py-1.5 border-b border-gray-100">
                    <span className="text-gray-500 flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5" /> No. HP
                    </span>
                    <span className="font-medium">{viewingUser.no_hp || '-'}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-gray-100">
                    <span className="text-gray-500 flex items-center gap-1">
                      <Mail className="w-3.5 h-3.5" /> Email
                    </span>
                    <span className="font-medium">{viewingUser.email || '-'}</span>
                  </div>
                </>
              )}
            </div>

            <div className="flex justify-end gap-2 mt-6">
              <button
                type="button"
                onClick={() => setViewingUser(null)}
                className="px-4 py-2 text-sm font-medium text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200 transition"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = viewingUser;
                  setViewingUser(null);
                  openEditModal(target);
                }}
                className="px-4 py-2 text-sm font-medium text-white bg-green-mid rounded-xl hover:bg-green-dark transition"
              >
                Edit Pengguna
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create User Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl my-8">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-[#1a4731]">Tambah Pengguna Baru</h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Role</label>
                <select
                  value={createRole}
                  onChange={(e) => setCreateRole(e.target.value as UserRole)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-mid"
                >
                  <option value="Murid">Murid</option>
                  <option value="Guru">Guru</option>
                  <option value="Admin">Admin</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    Username <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={createUsername}
                    onChange={(e) => setCreateUsername(e.target.value)}
                    placeholder="tanpa spasi"
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-mid"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    Password <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="password"
                    value={createPassword}
                    onChange={(e) => setCreatePassword(e.target.value)}
                    placeholder="min. 3 karakter"
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-mid"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  Nama Lengkap <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={createNama}
                  onChange={(e) => setCreateNama(e.target.value)}
                  placeholder="Nama lengkap pengguna"
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-mid"
                />
              </div>

              {createRole === 'Murid' ? (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">
                        Program <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={createProgramId}
                        onChange={(e) => setCreateProgramId(Number(e.target.value))}
                        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-mid"
                      >
                        {programs.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nama}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">Kelas</label>
                      <input
                        type="text"
                        value={createKelas}
                        onChange={(e) => setCreateKelas(e.target.value)}
                        placeholder="Contoh: 5 / TK-B"
                        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-mid"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Jadwal Les</label>
                    <input
                      type="text"
                      value={createJadwalLes}
                      onChange={(e) => setCreateJadwalLes(e.target.value)}
                      placeholder="Contoh: Senin, Rabu, Jumat"
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-mid"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      Kontak Orang Tua
                    </label>
                    <input
                      type="text"
                      value={createNoHpOrtu}
                      onChange={(e) => setCreateNoHpOrtu(e.target.value)}
                      placeholder="No. HP / WhatsApp Orang Tua"
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-mid"
                    />
                  </div>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">No. HP</label>
                    <input
                      type="text"
                      value={createNoHp}
                      onChange={(e) => setCreateNoHp(e.target.value)}
                      placeholder="08123456789"
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-mid"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Email</label>
                    <input
                      type="email"
                      value={createEmail}
                      onChange={(e) => setCreateEmail(e.target.value)}
                      placeholder="email@rimbun.id"
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-mid"
                    />
                  </div>
                </div>
              )}

              <p className="text-xs text-gray-400">
                Tanggal bergabung akan otomatis tercatat pada database sesuai bulan & tahun saat ini.
              </p>

              {createError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{createError}</span>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  disabled={isCreating}
                  className="px-4 py-2 text-sm font-medium text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200 transition"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleCreateSubmit}
                  disabled={isCreating}
                  className="px-4 py-2 text-sm font-medium text-white bg-green-mid rounded-xl hover:bg-green-dark transition disabled:opacity-50"
                >
                  {isCreating ? 'Menyimpan...' : 'Buat Pengguna'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {editingUser && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl my-8">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-[#1a4731]">
                Edit Pengguna (@{editingUser.username})
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditingUser(null);
                  setConfirmStep(0);
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Role</label>
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as UserRole)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-mid"
                >
                  <option value="Murid">Murid</option>
                  <option value="Guru">Guru</option>
                  <option value="Admin">Admin</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  Nama Lengkap <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={editNama}
                  onChange={(e) => setEditNama(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-mid"
                />
              </div>

              {editRole === 'Murid' ? (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">
                        Program <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={editProgramId}
                        onChange={(e) => setEditProgramId(Number(e.target.value))}
                        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-mid"
                      >
                        {programs.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nama}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">Kelas</label>
                      <input
                        type="text"
                        value={editKelas}
                        onChange={(e) => setEditKelas(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-mid"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Jadwal Les</label>
                    <input
                      type="text"
                      value={editJadwalLes}
                      onChange={(e) => setEditJadwalLes(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-mid"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      Kontak Orang Tua
                    </label>
                    <input
                      type="text"
                      value={editNoHpOrtu}
                      onChange={(e) => setEditNoHpOrtu(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-mid"
                    />
                  </div>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">No. HP</label>
                    <input
                      type="text"
                      value={editNoHp}
                      onChange={(e) => setEditNoHp(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-mid"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Email</label>
                    <input
                      type="email"
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-mid"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  Password Baru (opsional)
                </label>
                <input
                  type="password"
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  placeholder="Kosongkan jika tidak ingin mengubah password"
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-mid"
                />
              </div>

              {editError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{editError}</span>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingUser(null);
                    setConfirmStep(0);
                  }}
                  className="px-4 py-2 text-sm font-medium text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200 transition"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleRequestEditSave}
                  className="px-4 py-2 text-sm font-medium text-white bg-green-mid rounded-xl hover:bg-green-dark transition"
                >
                  Simpan Perubahan
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2-Step Confirmation Modal */}
      {editingUser && confirmStep > 0 && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[60] p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-gray-100">
            <div className="flex items-center gap-2.5 mb-3">
              <div
                className={`p-2 rounded-full ${
                  confirmStep === 1 ? 'bg-blue-50 text-blue-600' : 'bg-amber-50 text-amber-600'
                }`}
              >
                <ShieldAlert className="w-5 h-5" />
              </div>
              <h4 className="text-base font-bold text-[#1a4731]">
                Konfirmasi {confirmStep} dari 2
              </h4>
            </div>

            {confirmStep === 1 ? (
              <div className="space-y-3 text-sm text-gray-600">
                <p>Apakah Anda yakin ingin mengubah data pengguna berikut?</p>
                <div className="bg-[#f4faf6] p-3 rounded-xl text-xs space-y-1">
                  <div>
                    Nama: <strong className="text-[#1a4731]">{editNama}</strong> (@{editingUser.username})
                  </div>
                  <div>Role: <strong>{editRole}</strong></div>
                  {editRole === 'Murid' ? (
                    <>
                      <div>Program: <strong>{selectedEditProgramName}</strong></div>
                      <div>Kontak Ortu: {editNoHpOrtu || '-'}</div>
                    </>
                  ) : (
                    <div>No. HP: {editNoHp || '-'}</div>
                  )}
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setConfirmStep(0)}
                    className="px-4 py-2 text-xs font-medium text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200 transition"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmStep(2)}
                    className="px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-xl hover:bg-blue-700 transition"
                  >
                    Lanjutkan (1/2)
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-sm text-gray-600">
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
                  Konfirmasi kedua: perubahan data pengguna akan langsung disimpan ke database. Apakah Anda benar-benar yakin?
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setConfirmStep(1)}
                    disabled={isUpdating}
                    className="px-4 py-2 text-xs font-medium text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200 transition"
                  >
                    Kembali
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmUpdate}
                    disabled={isUpdating}
                    className="px-4 py-2 text-xs font-medium text-white bg-amber-600 rounded-xl hover:bg-amber-700 transition disabled:opacity-50"
                  >
                    {isUpdating ? 'Menyimpan...' : 'Ya, Simpan Perubahan (2/2)'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
