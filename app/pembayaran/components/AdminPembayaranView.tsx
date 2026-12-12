'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  CreditCard,
  Clock,
  CheckCircle,
  AlertCircle,
  BellRing,
  Search,
  Eye,
  X,
  Check,
  XCircle,
} from 'lucide-react';
import { formatYearMonthIndo, getCurrentYearMonth } from '@/lib/paymentUtils';

interface AdminPaymentItem {
  id: number;
  murid_id: number;
  username: string;
  nama: string;
  kelas: string;
  program: string;
  no_hp_ortu: string;
  bulan: string;
  status: 'Pending' | 'Lunas' | 'Ditolak';
  catatan_murid: string;
  catatan_admin: string;
  konfirmasi_oleh: string;
  created_at: string;
  confirmed_at: string | null;
}

interface BelumLunasItem {
  murid_id: number;
  username: string;
  nama: string;
  kelas: string;
  program: string;
  no_hp_ortu: string;
  bergabung: string;
  currentMonthStatus: 'Lunas' | 'Pending' | 'Ditolak' | 'Belum Lunas';
  unpaidCurrentMonth: boolean;
  unpaidPreviousMonths: string[];
}

interface AdminPembayaranResponse {
  currentMonth: string;
  selectedMonth: string;
  pendingRequests: AdminPaymentItem[];
  lunasList: AdminPaymentItem[];
  belumLunasList: BelumLunasItem[];
}

type AdminTab = 'pending' | 'belum' | 'lunas';

export default function AdminPembayaranView() {
  const [selectedMonth, setSelectedMonth] = useState(getCurrentYearMonth());
  const [data, setData] = useState<AdminPembayaranResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [activeTab, setActiveTab] = useState<AdminTab>('belum');
  const [searchTerm, setSearchTerm] = useState('');
  const [programFilter, setProgramFilter] = useState('Semua');

  // Inspect & verify modal
  const [inspectItem, setInspectItem] = useState<AdminPaymentItem | null>(null);
  const [inspectBuktiUrl, setInspectBuktiUrl] = useState<string | null>(null);
  const [isLoadingBukti, setIsLoadingBukti] = useState(false);
  const [catatanAdmin, setCatatanAdmin] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  const loadData = async (bulan: string) => {
    try {
      const res = await fetch(`/api/pembayaran?bulan=${encodeURIComponent(bulan)}`);
      if (!res.ok) throw new Error('Gagal memuat data pembayaran');
      const json = (await res.json()) as AdminPembayaranResponse;
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    const fetchInitial = async () => {
      try {
        const res = await fetch(`/api/pembayaran?bulan=${encodeURIComponent(selectedMonth)}`);
        if (!active) return;
        if (!res.ok) throw new Error('Gagal memuat data pembayaran');
        const json = (await res.json()) as AdminPembayaranResponse;
        setData(json);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Terjadi kesalahan');
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };
    fetchInitial();
    return () => {
      active = false;
    };
  }, [selectedMonth]);

  const showTempSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(''), 3500);
  };

  const openInspectModal = async (item: AdminPaymentItem) => {
    setInspectItem(item);
    setInspectBuktiUrl(null);
    setCatatanAdmin(item.catatan_admin || '');
    setIsLoadingBukti(true);
    setError('');

    try {
      const res = await fetch(`/api/pembayaran?action=bukti&id=${item.id}`);
      const json = (await res.json()) as {
        error?: string;
        bukti?: { bukti_bayar: string };
      };
      if (!res.ok || !json.bukti?.bukti_bayar) {
        throw new Error(json.error || 'Gagal memuat bukti pembayaran');
      }
      setInspectBuktiUrl(json.bukti.bukti_bayar);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat bukti');
    } finally {
      setIsLoadingBukti(false);
    }
  };

  const handleAction = async (action: 'confirm' | 'reject') => {
    if (!inspectItem) return;
    setIsProcessing(true);
    setError('');

    try {
      const res = await fetch('/api/pembayaran', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: inspectItem.id,
          action,
          catatan_admin: catatanAdmin.trim(),
        }),
      });

      const json = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        throw new Error(json.error || 'Gagal memproses pembayaran');
      }

      setInspectItem(null);
      setInspectBuktiUrl(null);
      showTempSuccess(
        json.message ||
          (action === 'confirm'
            ? 'Pembayaran dikonfirmasi Lunas'
            : 'Pembayaran ditolak')
      );
      await loadData(selectedMonth);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses pembayaran');
    } finally {
      setIsProcessing(false);
    }
  };

  const programOptions = useMemo(() => {
    const set = new Set<string>();
    data?.belumLunasList.forEach((b) => b.program && set.add(b.program));
    data?.lunasList.forEach((l) => l.program && set.add(l.program));
    data?.pendingRequests.forEach((p) => p.program && set.add(p.program));
    return ['Semua', ...Array.from(set).sort()];
  }, [data]);

  const filterBySearchAndProgram = <
    T extends { nama: string; username: string; program: string }
  >(
    list: T[]
  ) => {
    const q = searchTerm.trim().toLowerCase();
    return list.filter((item) => {
      if (programFilter !== 'Semua' && item.program !== programFilter) return false;
      if (q) {
        return (
          item.nama.toLowerCase().includes(q) ||
          item.username.toLowerCase().includes(q)
        );
      }
      return true;
    });
  };

  const filteredPending = filterBySearchAndProgram(data?.pendingRequests || []);
  const filteredBelum = filterBySearchAndProgram(data?.belumLunasList || []);
  const filteredLunas = filterBySearchAndProgram(data?.lunasList || []);

  const formatDateTime = (iso: string | null) => {
    if (!iso) return '-';
    return new Date(iso).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const pendingCount = data?.pendingRequests.length || 0;

  return (
    <div className="flex flex-col h-full min-h-0 gap-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0">
        <div>
          <h1 className="text-2xl font-bold text-[#1a4731] flex items-center gap-2">
            <CreditCard className="w-7 h-7 text-green-mid" />
            Pembayaran SPP
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Kelola konfirmasi bukti transfer dan pantau status pelunasan murid
          </p>
        </div>

        <div className="flex items-center gap-2 bg-white px-3.5 py-2 rounded-xl shadow-sm border border-gray-100">
          <span className="text-xs font-medium text-gray-500">Bulan Lunas:</span>
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
            className="text-sm font-semibold text-[#1a4731] outline-none bg-transparent"
          />
        </div>
      </div>

      {/* Prominent Pending Request Banner */}
      {pendingCount > 0 && (
        <button
          type="button"
          onClick={() => setActiveTab('pending')}
          className="w-full text-left p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-lg hover:shadow-xl transition flex items-center justify-between gap-4 cursor-pointer shrink-0"
        >
          <div className="flex items-center gap-3.5">
            <div className="p-2.5 bg-white/20 rounded-xl shrink-0 animate-pulse">
              <BellRing className="w-6 h-6 text-white" />
            </div>
            <div>
              <p className="font-bold text-base">
                Ada {pendingCount} Permintaan Pembayaran SPP Menunggu Konfirmasi!
              </p>
              <p className="text-xs sm:text-sm text-white/90 mt-0.5">
                Klik banner ini untuk memeriksa bukti transfer murid dan mengkonfirmasi pelunasan.
              </p>
            </div>
          </div>
          <span className="px-4 py-2 bg-white text-amber-700 rounded-xl text-xs font-bold shrink-0">
            Cek Sekarang →
          </span>
        </button>
      )}

      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm flex items-center gap-2 shrink-0">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 bg-green-50 border border-green-200 text-green-700 rounded-xl text-sm flex items-center gap-2 shrink-0">
          <Check className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 shrink-0">
        <button
          type="button"
          onClick={() => setActiveTab('pending')}
          className={`bg-white rounded-2xl p-5 shadow-sm text-left border transition ${
            activeTab === 'pending' ? 'border-amber-400 ring-2 ring-amber-200' : 'border-transparent hover:shadow-md'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <div className="p-2 bg-amber-50 rounded-lg">
              <Clock className="w-5 h-5 text-amber-600" />
            </div>
            <span className="text-2xl font-bold text-amber-600">{pendingCount}</span>
          </div>
          <p className="text-sm font-semibold text-gray-700">Menunggu Konfirmasi</p>
          <p className="text-xs text-gray-400 mt-0.5">Perlu cek bukti transfer</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('belum')}
          className={`bg-white rounded-2xl p-5 shadow-sm text-left border transition ${
            activeTab === 'belum' ? 'border-red-400 ring-2 ring-red-200' : 'border-transparent hover:shadow-md'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <div className="p-2 bg-red-50 rounded-lg">
              <AlertCircle className="w-5 h-5 text-red-600" />
            </div>
            <span className="text-2xl font-bold text-red-600">
              {data?.belumLunasList.length || 0}
            </span>
          </div>
          <p className="text-sm font-semibold text-gray-700">Belum Lunas</p>
          <p className="text-xs text-gray-400 mt-0.5">
            Bulan ini & tunggakan sebelumnya
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('lunas')}
          className={`bg-white rounded-2xl p-5 shadow-sm text-left border transition ${
            activeTab === 'lunas' ? 'border-green-400 ring-2 ring-green-200' : 'border-transparent hover:shadow-md'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <div className="p-2 bg-green-50 rounded-lg">
              <CheckCircle className="w-5 h-5 text-green-600" />
            </div>
            <span className="text-2xl font-bold text-green-600">
              {data?.lunasList.length || 0}
            </span>
          </div>
          <p className="text-sm font-semibold text-gray-700">
            Lunas ({formatYearMonthIndo(selectedMonth)})
          </p>
          <p className="text-xs text-gray-400 mt-0.5">Sudah dikonfirmasi</p>
        </button>
      </div>

      {/* Tabs + Filters */}
      <div className="bg-white rounded-2xl shadow-sm p-4 space-y-3 shrink-0">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'pending' as const, label: `Permintaan Pending (${pendingCount})` },
            { id: 'belum' as const, label: `Belum Lunas (${data?.belumLunasList.length || 0})` },
            { id: 'lunas' as const, label: `Lunas (${data?.lunasList.length || 0})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition ${
                activeTab === t.id
                  ? 'bg-[#1a4731] text-white'
                  : 'bg-[#f4faf6] text-[#1a4731] hover:bg-[#e3f3e8]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-2 border-t border-gray-100">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari nama atau username murid..."
              className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-mid"
            />
          </div>
          <select
            value={programFilter}
            onChange={(e) => setProgramFilter(e.target.value)}
            className="px-3.5 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-mid"
          >
            {programOptions.map((prog) => (
              <option key={prog} value={prog}>
                {prog === 'Semua' ? 'Semua Program' : prog}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Content List */}
      <div className="bg-white rounded-2xl shadow-md flex flex-col flex-1 min-h-0 overflow-hidden">
        <div className="overflow-auto flex-1">
          {isLoading ? (
          <div className="py-12 text-center text-gray-500 text-sm">Memuat data...</div>
        ) : activeTab === 'pending' ? (
          filteredPending.length === 0 ? (
            <div className="py-12 text-center text-gray-500 text-sm">
              Tidak ada permintaan pembayaran yang menunggu konfirmasi.
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {filteredPending.map((item) => (
                <div
                  key={item.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#f9fcf9]"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-[#1a4731]">{item.nama}</span>
                      <span className="text-xs text-gray-400">@{item.username}</span>
                      <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-[#edf7f0] text-[#2d6a4f]">
                        {item.program || '-'}
                      </span>
                    </div>
                    <div className="text-xs text-gray-600">
                      Bulan dibayar: <strong>{formatYearMonthIndo(item.bulan)}</strong> • Dikirim{' '}
                      {formatDateTime(item.created_at)}
                    </div>
                    {item.catatan_murid && (
                      <div className="text-xs text-gray-500">
                        Catatan murid: {item.catatan_murid}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => openInspectModal(item)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-semibold shrink-0 transition"
                  >
                    <Eye className="w-4 h-4" />
                    Cek Bukti Bayar
                  </button>
                </div>
              ))}
            </div>
          )
        ) : activeTab === 'belum' ? (
          filteredBelum.length === 0 ? (
            <div className="py-12 text-center text-gray-500 text-sm">
              Semua murid sudah lunas hingga bulan ini!
            </div>
          ) : (
            <div>
              <table className="w-full text-left border-collapse">
                <thead className="bg-[#f4faf6] sticky top-0 z-10 border-b border-gray-100">
                  <tr>
                    <th className="py-3.5 px-5 text-xs font-semibold text-[#1a4731] uppercase">Murid</th>
                    <th className="py-3.5 px-5 text-xs font-semibold text-[#1a4731] uppercase">Program</th>
                    <th className="py-3.5 px-5 text-xs font-semibold text-[#1a4731] uppercase">Status Bulan Ini</th>
                    <th className="py-3.5 px-5 text-xs font-semibold text-[#1a4731] uppercase">Tunggakan Sebelumnya</th>
                    <th className="py-3.5 px-5 text-xs font-semibold text-[#1a4731] uppercase">Kontak Ortu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredBelum.map((item) => (
                    <tr key={item.murid_id} className="hover:bg-[#f9fcf9]">
                      <td className="py-3.5 px-5">
                        <div className="font-semibold text-sm text-[#1a4731]">{item.nama}</div>
                        <div className="text-xs text-gray-400">
                          @{item.username} • Kelas {item.kelas || '-'}
                        </div>
                      </td>
                      <td className="py-3.5 px-5">
                        <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-[#edf7f0] text-[#2d6a4f]">
                          {item.program || '-'}
                        </span>
                      </td>
                      <td className="py-3.5 px-5">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-full text-xs font-medium ${
                            item.currentMonthStatus === 'Lunas'
                              ? 'bg-green-100 text-green-700'
                              : item.currentMonthStatus === 'Pending'
                                ? 'bg-amber-100 text-amber-700'
                                : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {item.currentMonthStatus === 'Pending'
                            ? 'Menunggu Konfirmasi'
                            : item.currentMonthStatus}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-xs text-gray-600">
                        {item.unpaidPreviousMonths.length === 0 ? (
                          <span className="text-gray-400">Tidak ada</span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {item.unpaidPreviousMonths.map((b) => (
                              <span
                                key={b}
                                className="px-2 py-0.5 rounded bg-red-50 text-red-700 font-medium"
                              >
                                {formatYearMonthIndo(b)}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-5 text-xs text-gray-600">
                        {item.no_hp_ortu || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : filteredLunas.length === 0 ? (
          <div className="py-12 text-center text-gray-500 text-sm">
            Belum ada pembayaran lunas untuk {formatYearMonthIndo(selectedMonth)}.
          </div>
        ) : (
          <div>
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#f4faf6] sticky top-0 z-10 border-b border-gray-100">
                <tr>
                  <th className="py-3.5 px-5 text-xs font-semibold text-[#1a4731] uppercase">Murid</th>
                  <th className="py-3.5 px-5 text-xs font-semibold text-[#1a4731] uppercase">Program</th>
                  <th className="py-3.5 px-5 text-xs font-semibold text-[#1a4731] uppercase">Dikonfirmasi</th>
                  <th className="py-3.5 px-5 text-xs font-semibold text-[#1a4731] uppercase">Oleh</th>
                  <th className="py-3.5 px-5 text-xs font-semibold text-[#1a4731] uppercase text-right">Bukti</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredLunas.map((item) => (
                  <tr key={item.id} className="hover:bg-[#f9fcf9]">
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-sm text-[#1a4731]">{item.nama}</div>
                      <div className="text-xs text-gray-400">@{item.username}</div>
                    </td>
                    <td className="py-3.5 px-5">
                      <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-[#edf7f0] text-[#2d6a4f]">
                        {item.program || '-'}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-xs text-gray-600">
                      {formatDateTime(item.confirmed_at)}
                    </td>
                    <td className="py-3.5 px-5 text-xs text-gray-600">
                      {item.konfirmasi_oleh}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => openInspectModal(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#edf7f0] text-[#1a4731] hover:bg-[#dcefe2] rounded-lg text-xs font-medium transition"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Lihat Bukti
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        </div>
      </div>

      {/* Inspect & Confirm Modal */}
      {inspectItem && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl my-8 space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-lg font-bold text-[#1a4731]">
                  Bukti Pembayaran — {inspectItem.nama}
                </h3>
                <p className="text-xs text-gray-500">
                  @{inspectItem.username} • {formatYearMonthIndo(inspectItem.bulan)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setInspectItem(null);
                  setInspectBuktiUrl(null);
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {inspectItem.catatan_murid && (
              <div className="p-3 bg-[#f4faf6] rounded-xl text-xs text-gray-700">
                <strong>Catatan Murid:</strong> {inspectItem.catatan_murid}
              </div>
            )}

            <div className="rounded-xl bg-gray-50 border border-gray-200 p-2 min-h-[160px] flex items-center justify-center max-h-[55vh] overflow-auto">
              {isLoadingBukti ? (
                <span className="text-xs text-gray-500">Memuat gambar bukti...</span>
              ) : inspectBuktiUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={inspectBuktiUrl}
                  alt={`Bukti ${inspectItem.nama}`}
                  className="max-w-full h-auto rounded-lg object-contain"
                />
              ) : (
                <span className="text-xs text-red-500">Gambar bukti tidak tersedia</span>
              )}
            </div>

            {inspectItem.status === 'Pending' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    Catatan Admin (Opsional)
                  </label>
                  <input
                    type="text"
                    value={catatanAdmin}
                    onChange={(e) => setCatatanAdmin(e.target.value)}
                    placeholder="Contoh: Transfer diterima / Bukti kurang jelas"
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-mid"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => handleAction('reject')}
                    disabled={isProcessing}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 rounded-xl transition disabled:opacity-50"
                  >
                    <XCircle className="w-4 h-4" />
                    Tolak
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAction('confirm')}
                    disabled={isProcessing}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-green-mid hover:bg-green-dark rounded-xl transition disabled:opacity-50"
                  >
                    <Check className="w-4 h-4" />
                    {isProcessing ? 'Memproses...' : 'Konfirmasi Lunas'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
