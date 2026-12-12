'use client';

import { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  CalendarCheck,
  Clock,
  User,
  Megaphone,
  Settings,
  LogOut,
  BarChart3,
  CreditCard,
  ChevronDown,
  ChevronRight,
  Calendar,
  Users,
} from 'lucide-react';
import { useRouter, usePathname } from 'next/navigation';
import { clearCurrentUserCache, getCachedCurrentUser, getCurrentUser } from '@/lib/clientAuth';
import { isGuruOrAdmin, type UserRole } from '@/lib/roles';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

const mainMenuItems = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, path: '/dashboard' },
  { id: 'absensi', label: 'Absensi', icon: CalendarCheck, path: '/absensi' },
  { id: 'jadwal', label: 'Jadwal', icon: Clock, path: '/jadwal' },
  { id: 'laporan', label: 'Laporan Belajar', icon: BarChart3, path: '/laporan' },
  { id: 'profil', label: 'Profil', icon: User, path: '/profil' },
  { id: 'pengumuman', label: 'Pengumuman', icon: Megaphone, path: '/pengumuman' },
  { id: 'pembayaran', label: 'Pembayaran', icon: CreditCard, path: '/pembayaran' },
];

const pengaturanSubmenu = [
  { id: 'pengaturan-jadwal', label: 'Kelola Jadwal', icon: Calendar, path: '/pengaturan/jadwal' },
  { id: 'pengaturan-pengguna', label: 'Kelola Pengguna', icon: Users, path: '/pengaturan/pengguna' },
];

const muridOnlyMenu = ['jadwal'];

export default function Sidebar({ isOpen, onClose }: SidebarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const initialUser = getCachedCurrentUser();
  const [userRole, setUserRole] = useState<UserRole | null>(
    initialUser ? ((initialUser.role as UserRole) || 'Murid') : null
  );
  const [username, setUsername] = useState<string>(initialUser?.username || '');
  const [isLoading, setIsLoading] = useState(!initialUser);
  const [isPengaturanOpen, setIsPengaturanOpen] = useState(
    pathname.startsWith('/pengaturan')
  );

  useEffect(() => {
    if (getCachedCurrentUser()) return;

    let active = true;
    const fetchUserRole = async () => {
      try {
        const user = await getCurrentUser();
        if (active && user) {
          setUserRole((user.role as UserRole) || 'Murid');
          setUsername(user.username || '');
        }
      } catch (error) {
        console.error('Error fetching user role:', error);
      } finally {
        if (active) setIsLoading(false);
      }
    };
    fetchUserRole();
    return () => {
      active = false;
    };
  }, []);

  const getInitials = (name: string) => {
    if (!name) return '?';
    return name.charAt(0).toUpperCase();
  };

  const getAvatarColor = (name: string) => {
    const colors = [
      'bg-red-500',
      'bg-blue-500',
      'bg-green-500',
      'bg-yellow-500',
      'bg-purple-500',
      'bg-pink-500',
      'bg-indigo-500',
      'bg-teal-500',
      'bg-orange-500',
      'bg-cyan-500',
    ];
    const index = name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    return colors[index % colors.length];
  };

  const handleNavigation = (path: string) => {
    router.push(path);
    onClose();
  };

  const handleLogout = async () => {
    if (!confirm('Apakah yakin anda ingin logout?')) return;
    try {
      const response = await fetch('/api/logout', {
        method: 'POST',
      });

      if (response.ok) {
        clearCurrentUserCache();
        router.push('/login');
        router.refresh();
        onClose();
      }
    } catch (error) {
      console.error('Logout error:', error);
      clearCurrentUserCache();
      router.push('/login');
      router.refresh();
    }
  };

  const isActive = (path: string) =>
    path === '/pembayaran' ? pathname.startsWith('/pembayaran') : pathname === path;

  const menuItems = mainMenuItems.filter((item) => {
    if (isGuruOrAdmin(userRole) && muridOnlyMenu.includes(item.id)) return false;
    if (userRole === 'Guru' && item.id === 'pembayaran') return false;
    return true;
  });

  const initials = getInitials(username);
  const avatarColor = getAvatarColor(username);

  if (isLoading) {
    return (
      <>
        {isOpen && (
          <div
            className="fixed inset-0 bg-black/30 z-30 lg:hidden"
            onClick={onClose}
          />
        )}
        <aside
          className={`fixed lg:static w-64 h-screen z-40 flex-shrink-0 flex flex-col py-6 px-4 transition-transform duration-300 overflow-y-auto bg-[#1a4731]
            ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
        >
          <div className="flex items-center gap-3 mb-8 px-2">
            <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center text-white font-bold">
              RB
            </div>
            <span className="text-lg font-bold text-white">Rimbun Bimbel</span>
          </div>
          <div className="flex-1 flex items-center justify-center">
            <div className="w-8 h-8 border-4 border-white/20 border-t-white rounded-full animate-spin"></div>
          </div>
        </aside>
      </>
    );
  }

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/30 z-30 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed lg:static w-64 h-screen z-40 flex-shrink-0 flex flex-col py-6 px-4 transition-transform duration-300 overflow-y-auto bg-[#1a4731]
          ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Logo dan Nama Aplikasi + Username */}
        <div className="flex items-center gap-3 mb-8 px-2">
          <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-bold shrink-0 ${avatarColor}`}>
            {initials}
          </div>

          <div className="flex flex-col">
            <span className="text-white/60 text-[10px] uppercase tracking-wider">
              Rimbun Bimbel
            </span>
            <span className="text-white text-lg font-bold leading-tight">
              {username || 'User'}
            </span>
          </div>
        </div>

        <nav className="flex-1 space-y-1">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.path);

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigation(item.path)}
                className={`sidebar-link w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-white/90 text-sm font-medium
                  ${active ? 'active bg-white/15' : 'hover:bg-white/10'}`}
              >
                <Icon className="w-[18px] h-[18px]" />
                {item.label}
              </button>
            );
          })}

          {/* Menu Pengaturan (khusus Admin) */}
          {userRole === 'Admin' && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setIsPengaturanOpen((prev) => !prev)}
                className={`sidebar-link w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-white/90 text-sm font-medium
                  ${pathname.startsWith('/pengaturan') ? 'bg-white/15' : 'hover:bg-white/10'}`}
              >
                <span className="flex items-center gap-3">
                  <Settings className="w-[18px] h-[18px]" />
                  Pengaturan
                </span>
                {isPengaturanOpen ? (
                  <ChevronDown className="w-4 h-4 text-white/70" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-white/70" />
                )}
              </button>

              {isPengaturanOpen && (
                <div className="mt-1 ml-4 pl-3 border-l border-white/15 space-y-1">
                  {pengaturanSubmenu.map((sub) => {
                    const SubIcon = sub.icon;
                    const subActive = isActive(sub.path);
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => handleNavigation(sub.path)}
                        className={`sidebar-link w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium
                          ${subActive ? 'active bg-white/15 text-white' : 'text-white/80 hover:bg-white/10'}`}
                      >
                        <SubIcon className="w-4 h-4" />
                        {sub.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Tombol Keluar */}
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition text-red-400 hover:bg-red-500/30 hover:text-red-200 active:bg-red-500/30 active:text-red-200"
          >
            <LogOut className="w-[18px] h-[18px] text-red-400" />
            Keluar
          </button>
        </nav>
      </aside>
    </>
  );
}
