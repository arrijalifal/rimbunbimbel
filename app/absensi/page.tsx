'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/app/components/Sidebar';
import Header from '@/app/components/Header';
import GuruAbsensiView from './components/GuruAbsensiView';
import MuridAbsensiView from './components/MuridAbsensiView';
import { getCachedCurrentUser, getCurrentUser } from '@/lib/clientAuth';
import { isGuruOrAdmin, type UserRole } from '@/lib/roles';

export default function AbsensiPage() {
  const router = useRouter();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const initialUser = getCachedCurrentUser();
  const [userRole, setUserRole] = useState<UserRole>(
    initialUser?.role === 'Admin'
      ? 'Admin'
      : initialUser?.role === 'Guru'
        ? 'Guru'
        : 'Murid'
  );
  const [isLoading, setIsLoading] = useState(!initialUser);

  useEffect(() => {
    if (getCachedCurrentUser()) return;

    let active = true;
    const fetchUserRole = async () => {
      try {
        const user = await getCurrentUser();
        if (!active) return;
        if (!user) {
          router.push('/login');
          return;
        }
        setUserRole((user.role as UserRole) || 'Murid');
      } catch (error) {
        console.error('Error fetching user role:', error);
        router.push('/login');
      } finally {
        if (active) setIsLoading(false);
      }
    };

    fetchUserRole();
    return () => {
      active = false;
    };
  }, [router]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen bg-[#f4faf6]">
        <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
        <div className="flex-1 lg:ml-0 min-h-screen">
          <Header onMenuToggle={() => setIsSidebarOpen(!isSidebarOpen)} />
          <main className="p-4 lg:p-8 max-w-6xl mx-auto">
            <div className="flex items-center justify-center h-64">
              <div className="text-center">
                <div className="w-12 h-12 border-4 border-green-mid border-t-transparent rounded-full animate-spin mx-auto"></div>
                <p className="mt-4 text-gray-500 text-sm">Memuat data...</p>
              </div>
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
        <main className="p-3 sm:p-4 lg:p-8 max-w-6xl mx-auto w-full">
          {isGuruOrAdmin(userRole) ? (
            <GuruAbsensiView />
          ) : (
            <MuridAbsensiView />
          )}
        </main>
      </div>
    </div>
  );
}