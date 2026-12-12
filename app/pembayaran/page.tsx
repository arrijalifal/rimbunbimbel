'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/app/components/Sidebar';
import Header from '@/app/components/Header';
import { getCachedCurrentUser, getCurrentUser } from '@/lib/clientAuth';
import type { UserRole } from '@/lib/roles';
import MuridPembayaranView from './components/MuridPembayaranView';
import AdminPembayaranView from './components/AdminPembayaranView';

export default function PembayaranPage() {
  const router = useRouter();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const initialUser = getCachedCurrentUser();
  const [userRole, setUserRole] = useState<UserRole | null>(
    initialUser ? ((initialUser.role as UserRole) || 'Murid') : null
  );
  const [isLoading, setIsLoading] = useState(!initialUser);

  useEffect(() => {
    let active = true;

    const checkRole = async () => {
      try {
        const user = getCachedCurrentUser() ?? (await getCurrentUser());
        if (!active) return;

        if (!user) {
          router.push('/login');
          return;
        }
        if (user.role !== 'Murid' && user.role !== 'Admin') {
          router.push('/dashboard');
          return;
        }
        setUserRole(user.role as UserRole);
      } catch {
        if (active) router.push('/login');
      } finally {
        if (active) setIsLoading(false);
      }
    };

    checkRole();
    return () => {
      active = false;
    };
  }, [router]);

  if (isLoading || !userRole) {
    return (
      <div className="flex h-screen overflow-hidden bg-[#f4faf6]">
        <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
        <div className="flex-1 flex flex-col h-screen overflow-hidden lg:ml-0">
          <Header onMenuToggle={() => setIsSidebarOpen(!isSidebarOpen)} />
          <main className="flex-1 p-4 lg:p-8 max-w-6xl w-full mx-auto flex items-center justify-center">
            <div className="text-center">
              <div className="w-12 h-12 border-4 border-green-mid border-t-transparent rounded-full animate-spin mx-auto"></div>
              <p className="mt-4 text-gray-500 text-sm">Memuat halaman pembayaran...</p>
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
        <main className="flex-1 p-3 sm:p-4 lg:p-8 max-w-6xl mx-auto w-full flex flex-col overflow-hidden min-h-0">
          {userRole === 'Admin' ? <AdminPembayaranView /> : <MuridPembayaranView />}
        </main>
      </div>
    </div>
  );
}
