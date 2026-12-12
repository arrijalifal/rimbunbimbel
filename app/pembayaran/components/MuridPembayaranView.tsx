'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  CreditCard,
  CheckCircle,
  Clock,
  AlertCircle,
  Eye,
  X,
  Calendar,
  ArrowRight,
} from 'lucide-react';
import { formatYearMonthIndo } from '@/lib/paymentUtils';

interface HistoryItem {
  id: number;
  bulan: string;
  status: 'Pending' | 'Lunas' | 'Ditolak';
  catatan_murid: string;
  catatan_admin: string;
  konfirmasi_oleh: string;
  created_at: string;
  confirmed_at: string | null;
}

interface MuridPembayaranResponse {
  currentMonth: string;
  currentMonthStatus: 'Lunas' | 'Pending' | 'Ditolak' | 'Belum Lunas';
  isCurrentAndPreviousPaid: boolean;
  unpaidPreviousMonths: string[];
  selectableMonths: { bulan: string; type: 'current' | 'previous' | 'upcoming' }[];
  history: HistoryItem[];
}

export default function MuridPembayaranView() {
  const router = useRouter();
  const [data, setData] = useState<MuridPembayaranResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  // Receipt preview modal
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewTitle, setPreviewTitle] = useState('');
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);

  useEffect(() => {
    let active = true;

    const loadPembayaran = async () => {
      try {
        const res = await fetch('/api/pembayaran');
        if (!active) return;

        if (!res.ok) {
          throw new Error('Gagal memuat data pembayaran');
        }
        const json = (await res.json()) as MuridPembayaranResponse;
        setData(json);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Terjadi kesalahan');
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };

    loadPembayaran();
    return () => {
      active = false;
    };
  }, []);

  const handleOpenBukti = async (item: HistoryItem) => {
    setPreviewTitle(`Bukti Pembayaran ${formatYearMonthIndo(item.bulan)}`);
    setPreviewUrl(null);
    setIsLoadingPreview(true);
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
      setPreviewUrl(json.bukti.bukti_bayar);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat bukti');
      setIsLoadingPreview(false);
    } finally {
      setIsLoadingPreview(false);
    }
  };

  const formatDateTime = (iso: string) => {
    if (!iso) return '-';
    return new Date(iso).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-green-mid border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="mt-4 text-gray-500 text-sm">Memuat riwayat pembayaran...</p>
        </div>
      </div>
    );
  }

  const currentLabel = data ? formatYearMonthIndo(data.currentMonth) : '';
  const canPayMore = (data?.selectableMonths?.length || 0) > 0;

  return (
    <div className="flex flex-col h-full min-h-0 gap-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0">
        <div>
          <h1 className="text-2xl font-bold text-[#1a4731] flex items-center gap-2">
            <CreditCard className="w-7 h-7 text-green-mid" />
            Pembayaran SPP
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Pantau status pembayaran dan riwayat pelunasan SPP bulanan Anda
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm flex items-center gap-2 shrink-0">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Current Month Status Banner */}
      {data && (
        <div
          className={`rounded-2xl p-5 border shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0 ${
            data.isCurrentAndPreviousPaid
              ? 'bg-green-50 border-green-200'
              : data.currentMonthStatus === 'Pending'
                ? 'bg-amber-50 border-amber-200'
                : 'bg-red-50 border-red-200'
          }`}
        >
          <div className="flex items-start gap-3.5">
            <div
              className={`p-3 rounded-xl shrink-0 ${
                data.isCurrentAndPreviousPaid
                  ? 'bg-green-100 text-green-700'
                  : data.currentMonthStatus === 'Pending'
                    ? 'bg-amber-100 text-amber-700'
                    : 'bg-red-100 text-red-700'
              }`}
            >
              {data.isCurrentAndPreviousPaid ? (
                <CheckCircle className="w-6 h-6" />
              ) : data.currentMonthStatus === 'Pending' ? (
                <Clock className="w-6 h-6" />
              ) : (
                <AlertCircle className="w-6 h-6" />
              )}
            </div>
            <div>
              <h2
                className={`text-base font-bold ${
                  data.isCurrentAndPreviousPaid
                    ? 'text-green-800'
                    : data.currentMonthStatus === 'Pending'
                      ? 'text-amber-800'
                      : 'text-red-800'
                }`}
              >
                {data.isCurrentAndPreviousPaid
                  ? `SPP Bulan ${currentLabel} & Sebelumnya Sudah Lunas`
                  : data.currentMonthStatus === 'Pending'
                    ? `Pembayaran SPP ${currentLabel} Menunggu Konfirmasi dari Admin`
                    : data.currentMonthStatus === 'Ditolak'
                      ? `Pembayaran SPP ${currentLabel} Ditolak — Silakan Kirim Ulang`
                      : `Anda bulan ini belum membayar SPP (${currentLabel})`}
              </h2>
              <p className="text-xs sm:text-sm text-gray-600 mt-1">
                {data.isCurrentAndPreviousPaid
                  ? 'Anda dapat melunasi SPP untuk bulan yang akan datang jika diinginkan.'
                  : data.unpaidPreviousMonths.length > 0
                    ? `Terdapat ${data.unpaidPreviousMonths.length} bulan sebelumnya yang juga belum lunas (${data.unpaidPreviousMonths
                        .slice(0, 3)
                        .map(formatYearMonthIndo)
                        .join(', ')}${data.unpaidPreviousMonths.length > 3 ? ', ...' : ''}).`
                    : data.currentMonthStatus === 'Pending'
                      ? 'Admin akan segera memverifikasi bukti transfer Anda.'
                      : 'Klik tombol Bayar SPP untuk memilih bulan dan mengunggah bukti transfer.'}
              </p>
            </div>
          </div>

          {canPayMore && (
            <button
              type="button"
              onClick={() => router.push('/pembayaran/bayar')}
              className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white shrink-0 transition ${
                data.isCurrentAndPreviousPaid
                  ? 'bg-green-mid hover:bg-green-dark'
                  : 'bg-[#1a4731] hover:bg-green-dark'
              }`}
            >
              {data.isCurrentAndPreviousPaid ? 'Bayar Bulan Berikutnya' : 'Bayar SPP'}
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* Payment History */}
      <div className="bg-white rounded-2xl shadow-md flex flex-col flex-1 min-h-0 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-gray-100 flex items-center justify-between shrink-0">
          <h3 className="font-bold text-[#1a4731] flex items-center gap-2">
            <Calendar className="w-5 h-5 text-green-mid" />
            Riwayat Pembayaran SPP
          </h3>
          <span className="text-xs text-gray-400">
            {data?.history.length || 0} catatan
          </span>
        </div>

        <div className="overflow-auto flex-1">
          {!data || data.history.length === 0 ? (
            <div className="text-center py-12 px-4">
              <CreditCard className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500 text-sm">Belum ada riwayat pembayaran SPP.</p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <table className="hidden md:table w-full text-left border-collapse">
                <thead className="bg-[#f4faf6] sticky top-0 z-10 border-b border-gray-100">
                <tr>
                  <th className="py-3.5 px-5 text-xs font-semibold text-[#1a4731] uppercase">Bulan</th>
                  <th className="py-3.5 px-5 text-xs font-semibold text-[#1a4731] uppercase">Tanggal Kirim</th>
                  <th className="py-3.5 px-5 text-xs font-semibold text-[#1a4731] uppercase">Status</th>
                  <th className="py-3.5 px-5 text-xs font-semibold text-[#1a4731] uppercase">Catatan</th>
                  <th className="py-3.5 px-5 text-xs font-semibold text-[#1a4731] uppercase text-right">Bukti</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {data.history.map((item) => (
                  <tr key={item.id} className="hover:bg-[#f9fcf9] transition">
                    <td className="py-3.5 px-5 text-sm font-semibold text-[#1a4731]">
                      {formatYearMonthIndo(item.bulan)}
                    </td>
                    <td className="py-3.5 px-5 text-xs text-gray-600">
                      {formatDateTime(item.created_at)}
                    </td>
                    <td className="py-3.5 px-5">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${
                          item.status === 'Lunas'
                            ? 'bg-green-100 text-green-700'
                            : item.status === 'Pending'
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {item.status === 'Pending'
                          ? 'Menunggu konfirmasi dari admin'
                          : item.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-xs text-gray-600 max-w-xs">
                      {item.catatan_admin ? (
                        <span className="text-gray-700">Admin: {item.catatan_admin}</span>
                      ) : item.catatan_murid ? (
                        <span className="text-gray-500">{item.catatan_murid}</span>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => handleOpenBukti(item)}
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

            {/* Mobile Cards */}
            <div className="md:hidden p-4 space-y-3">
              {data.history.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-xl bg-[#f4faf6] border border-green-100 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-[#1a4731]">
                      {formatYearMonthIndo(item.bulan)}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                        item.status === 'Lunas'
                          ? 'bg-green-100 text-green-700'
                          : item.status === 'Pending'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {item.status === 'Pending'
                        ? 'Menunggu konfirmasi dari admin'
                        : item.status}
                    </span>
                  </div>
                  <div className="text-xs text-gray-500">
                    Dikirim: {formatDateTime(item.created_at)}
                  </div>
                  {(item.catatan_admin || item.catatan_murid) && (
                    <div className="text-xs bg-white p-2 rounded-lg text-gray-600">
                      {item.catatan_admin ? `Admin: ${item.catatan_admin}` : item.catatan_murid}
                    </div>
                  )}
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleOpenBukti(item)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white text-[#1a4731] border border-green-200 rounded-lg text-xs font-medium"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Lihat Bukti
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
        </div>
      </div>

      {/* Receipt Preview Modal */}
      {(isLoadingPreview || previewUrl) && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-base font-bold text-[#1a4731]">{previewTitle}</h3>
              <button
                type="button"
                onClick={() => {
                  setPreviewUrl(null);
                  setIsLoadingPreview(false);
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {isLoadingPreview ? (
              <div className="py-12 text-center text-sm text-gray-500">
                Memuat gambar bukti pembayaran...
              </div>
            ) : (
              previewUrl && (
                <div className="max-h-[70vh] overflow-auto rounded-xl bg-gray-50 flex items-center justify-center p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewUrl}
                    alt={previewTitle}
                    className="max-w-full h-auto rounded-lg object-contain"
                  />
                </div>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}
