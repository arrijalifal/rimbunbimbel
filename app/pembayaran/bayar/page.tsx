'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  CreditCard,
  Upload,
  Check,
  AlertCircle,
  Calendar,
} from 'lucide-react';
import Sidebar from '@/app/components/Sidebar';
import Header from '@/app/components/Header';
import { getCachedCurrentUser, getCurrentUser } from '@/lib/clientAuth';
import { formatYearMonthIndo } from '@/lib/paymentUtils';

interface SelectableMonth {
  bulan: string;
  type: 'current' | 'previous' | 'upcoming';
}

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File bukan gambar yang valid'));
      img.onload = () => {
        const maxWidth = 1200;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Gagal memproses gambar'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function BayarSppPage() {
  const router = useRouter();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [selectableMonths, setSelectableMonths] = useState<SelectableMonth[]>([]);
  const [isCurrentAndPreviousPaid, setIsCurrentAndPreviousPaid] = useState(false);

  const [selectedMonths, setSelectedMonths] = useState<string[]>([]);
  const [buktiBayar, setBuktiBayar] = useState('');
  const [catatan, setCatatan] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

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
        if (user.role !== 'Murid') {
          router.push('/pembayaran');
          return;
        }

        const res = await fetch('/api/pembayaran');
        if (!active) return;

        if (!res.ok) {
          throw new Error('Gagal mengambil daftar bulan pembayaran');
        }
        const data = (await res.json()) as {
          currentMonth: string;
          isCurrentAndPreviousPaid: boolean;
          selectableMonths: SelectableMonth[];
        };

        const months = data.selectableMonths || [];
        setSelectableMonths(months);
        setIsCurrentAndPreviousPaid(Boolean(data.isCurrentAndPreviousPaid));

        if (months.length > 0) {
          const current = months.find((m) => m.bulan === data.currentMonth);
          setSelectedMonths([current ? current.bulan : months[0].bulan]);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Terjadi kesalahan');
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };

    loadData();
    return () => {
      active = false;
    };
  }, [router]);

  const toggleMonth = (bulan: string) => {
    setSelectedMonths((prev) =>
      prev.includes(bulan) ? prev.filter((b) => b !== bulan) : [...prev, bulan]
    );
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');

    if (!file.type.startsWith('image/')) {
      setError('File harus berupa gambar (JPG, PNG, WebP)');
      return;
    }

    try {
      const compressed = await compressImageToDataUrl(file);
      setBuktiBayar(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses gambar');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (selectedMonths.length === 0) {
      setError('Pilih minimal satu bulan yang ingin dibayar');
      return;
    }
    if (!buktiBayar) {
      setError('Silakan upload bukti pembayaran terlebih dahulu');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/pembayaran', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bulans: selectedMonths,
          bukti_bayar: buktiBayar,
          catatan: catatan.trim(),
        }),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mengirim bukti pembayaran');
      }

      router.push('/pembayaran');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim bukti pembayaran');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-screen overflow-hidden bg-[#f4faf6]">
        <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
        <div className="flex-1 flex flex-col h-screen overflow-hidden lg:ml-0">
          <Header onMenuToggle={() => setIsSidebarOpen(!isSidebarOpen)} />
          <main className="flex-1 p-4 lg:p-8 max-w-3xl w-full mx-auto flex items-center justify-center">
            <div className="text-center">
              <div className="w-12 h-12 border-4 border-green-mid border-t-transparent rounded-full animate-spin mx-auto"></div>
              <p className="mt-4 text-gray-500 text-sm">Memuat form pembayaran...</p>
            </div>
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#f4faf6] overflow-x-hidden">
      <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
      <div className="flex-1 lg:ml-0 min-h-screen w-full max-w-full overflow-x-hidden">
        <Header onMenuToggle={() => setIsSidebarOpen(!isSidebarOpen)} />
        <main className="p-4 lg:p-8 max-w-3xl mx-auto w-full space-y-6">
          <button
            type="button"
            onClick={() => router.push('/pembayaran')}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#1a4731] hover:text-green-mid transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Riwayat Pembayaran
          </button>

          <div className="bg-white rounded-2xl shadow-md p-5 sm:p-7 space-y-6">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#1a4731] flex items-center gap-2">
                <CreditCard className="w-6 h-6 text-green-mid" />
                Bayar SPP Manual
              </h1>
              <p className="text-sm text-gray-500 mt-1">
                {isCurrentAndPreviousPaid
                  ? 'Semua tagihan hingga bulan ini sudah lunas. Anda dapat memilih bulan yang akan datang.'
                  : 'Pilih bulan yang ingin dilunasi dan unggah foto/screenshot bukti transfer.'}
              </p>
            </div>

            {error && (
              <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {selectableMonths.length === 0 ? (
              <div className="p-6 text-center bg-[#f4faf6] rounded-xl text-sm text-gray-600">
                Tidak ada bulan yang tersedia untuk dibayar saat ini.
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Month Selection */}
                <div>
                  <label className="block text-sm font-semibold text-[#1a4731] mb-2.5 flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-green-mid" />
                    Pilih Bulan Pembayaran ({selectedMonths.length} dipilih)
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {selectableMonths.map((item) => {
                      const checked = selectedMonths.includes(item.bulan);
                      return (
                        <button
                          key={item.bulan}
                          type="button"
                          onClick={() => toggleMonth(item.bulan)}
                          className={`flex items-center justify-between p-3.5 rounded-xl border text-left transition ${
                            checked
                              ? 'bg-[#edf7f0] border-green-mid text-[#1a4731]'
                              : 'bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100'
                          }`}
                        >
                          <div>
                            <div className="text-sm font-semibold">
                              {formatYearMonthIndo(item.bulan)}
                            </div>
                            <span
                              className={`inline-block text-[10px] font-semibold mt-0.5 px-2 py-0.5 rounded-full ${
                                item.type === 'current'
                                  ? 'bg-blue-100 text-blue-700'
                                  : item.type === 'previous'
                                    ? 'bg-red-100 text-red-700'
                                    : 'bg-green-100 text-green-700'
                              }`}
                            >
                              {item.type === 'current'
                                ? 'Bulan Ini'
                                : item.type === 'previous'
                                  ? 'Bulan Sebelumnya'
                                  : 'Bulan Mendatang'}
                            </span>
                          </div>
                          <div
                            className={`w-5 h-5 rounded-md flex items-center justify-center border ${
                              checked
                                ? 'bg-green-mid border-green-mid text-white'
                                : 'bg-white border-gray-300'
                            }`}
                          >
                            {checked && <Check className="w-3.5 h-3.5" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Upload Proof */}
                <div>
                  <label className="block text-sm font-semibold text-[#1a4731] mb-2">
                    Upload Bukti Pembayaran <span className="text-red-500">*</span>
                  </label>
                  <label className="flex flex-col items-center justify-center w-full p-6 border-2 border-dashed border-green-300 rounded-2xl bg-[#f4faf6] hover:bg-[#e8f5ec] cursor-pointer transition">
                    <Upload className="w-8 h-8 text-green-mid mb-2" />
                    <span className="text-sm font-medium text-[#1a4731]">
                      {buktiBayar ? 'Ganti gambar bukti pembayaran' : 'Klik untuk pilih gambar bukti transfer'}
                    </span>
                    <span className="text-xs text-gray-400 mt-1">
                      Format JPG, PNG, atau WebP
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>

                  {buktiBayar && (
                    <div className="mt-3 p-3 bg-gray-50 rounded-xl border border-gray-200">
                      <p className="text-xs font-medium text-gray-500 mb-2">Preview Bukti:</p>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={buktiBayar}
                        alt="Preview bukti pembayaran"
                        className="max-h-64 rounded-lg mx-auto object-contain"
                      />
                    </div>
                  )}
                </div>

                {/* Note */}
                <div>
                  <label className="block text-sm font-semibold text-[#1a4731] mb-1.5">
                    Catatan (Opsional)
                  </label>
                  <textarea
                    rows={2}
                    value={catatan}
                    onChange={(e) => setCatatan(e.target.value)}
                    placeholder="Contoh: Transfer a.n. Ibu Budi via BCA"
                    className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-mid"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => router.push('/pembayaran')}
                    disabled={isSubmitting}
                    className="px-5 py-2.5 text-sm font-medium text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200 transition"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting || !buktiBayar || selectedMonths.length === 0}
                    className="px-5 py-2.5 text-sm font-semibold text-white bg-green-mid rounded-xl hover:bg-green-dark transition disabled:opacity-50"
                  >
                    {isSubmitting ? 'Mengirim...' : 'Kirim Bukti Pembayaran'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
