'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  CreditCard,
  BookOpen,
  ClipboardList,
  Calendar,
  CalendarClock,
  LogOut,
  UserCircle,
  X,
  Menu,
  QrCode,
  Play,
  Award,
  Megaphone,
  ShieldCheck,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import toast from 'react-hot-toast';

interface NavItem {
  path: string;
  icon: typeof LayoutDashboard;
  label: string;
  pageKey: string;
  superAdminOnly?: boolean;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

const navSections: NavSection[] = [
  {
    title: 'MAIN',
    items: [
      { path: '/dashboard', icon: LayoutDashboard, label: 'Dashboard', pageKey: 'dashboard' },
    ],
  },
  {
    title: 'ACADEMICS',
    items: [
      { path: '/dashboard/students', icon: Users, label: 'Students', pageKey: 'students' },
      { path: '/dashboard/teachers', icon: GraduationCap, label: 'Teachers', pageKey: 'teachers' },
      { path: '/dashboard/modules', icon: BookOpen, label: 'Subjects', pageKey: 'modules' },
      { path: '/dashboard/videos', icon: Play, label: 'Videos', pageKey: 'videos' },
      { path: '/dashboard/classes', icon: CalendarClock, label: 'Classes', pageKey: 'classes' },
      { path: '/dashboard/attendance', icon: Calendar, label: 'Attendance', pageKey: 'attendance' },
      { path: '/dashboard/qr-scan', icon: QrCode, label: 'QR Scanner', pageKey: 'qr-scan' },
    ],
  },
  {
    title: 'OPERATIONS',
    items: [
      { path: '/dashboard/payments', icon: CreditCard, label: 'Payments', pageKey: 'payments' },
      { path: '/dashboard/exams', icon: ClipboardList, label: 'Exams', pageKey: 'exams' },
      { path: '/dashboard/results', icon: Award, label: 'Results', pageKey: 'results' },
      { path: '/dashboard/announcements', icon: Megaphone, label: 'Announcements', pageKey: 'announcements' },
    ],
  },
  {
    title: 'ADMINISTRATION',
    items: [
      { path: '/dashboard/admins', icon: ShieldCheck, label: 'Admin Access', pageKey: 'admins', superAdminOnly: true },
      { path: '/dashboard/profile', icon: UserCircle, label: 'Profile', pageKey: 'profile' },
    ],
  },
];

interface SidebarProps {
  isOpen: boolean;
  setIsOpen: (v: boolean) => void;
}

export default function Sidebar({ isOpen, setIsOpen }: SidebarProps) {
  const { logout, user } = useAuthStore();
  const pathname = usePathname() || '/dashboard';
  const router = useRouter();

  const visibleSections = navSections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => {
        if (user?.isSuperAdmin) return true;
        if (item.superAdminOnly) return false;
        return (user?.allowedPages ?? []).includes(item.pageKey);
      }),
    }))
    .filter((section) => section.items.length > 0);

  const handleLogout = () => {
    logout();
    toast.success('Logged out successfully');
    router.replace('/login');
  };

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-[60] bg-black/50 lg:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}

        <aside
          className={`fixed top-0 left-0 z-[70] h-full w-64 flex flex-col transform transition-transform duration-300 ${
            isOpen ? 'translate-x-0' : '-translate-x-full'
          } lg:translate-x-0 lg:static lg:z-auto`}
          style={{
            background: 'linear-gradient(90deg, #005A8D 0%, #0088C6 100%)',
          }}
        >
        <div className="relative border-b border-white/10 pt-6 pb-5">
          <div className="flex flex-col items-start pl-6">
           <div className="relative h-[85px] w-full max-w-[220px]">
            <Image
              src="/ad_Logo.png"
              alt="Techna Technical Institute Logo"
              fill
              sizes="210px"
              className="object-contain object-left"
              priority
            />
          </div>

            <p className="mt-2 pl-2 text-white font-bold text-lg tracking-wide">
              ADMIN PANEL
            </p>
          </div>

          <button
            onClick={() => setIsOpen(false)}
            className="absolute right-4 top-4 lg:hidden text-white/60 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pt-3 pb-4 space-y-4">
          {visibleSections.map((section) => (
            <div key={section.title} className="space-y-1">
              <p className="px-4 pb-1 text-[11px] font-semibold uppercase tracking-wider text-white/55">
                {section.title}
              </p>
              {section.items.map(({ path, icon: Icon, label }) => {
                const isActive =
                  path === '/dashboard'
                    ? pathname === '/dashboard'
                    : pathname.startsWith(path);

                return (
                  <Link
                    key={path}
                    href={path}
                    className={`flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
                      isActive
                        ? 'bg-white/20 text-white shadow-sm'
                        : 'text-white/80 hover:bg-white/10 hover:text-white'
                    }`}
                    onClick={() => setIsOpen(false)}
                  >
                    <Icon className="w-4 h-4 flex-shrink-0" />
                    {label}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-white/10">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-white/80 hover:bg-red-500/20 hover:text-red-300 transition-all w-full"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>
    </>
  );
}

export function MobileMenuButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="lg:hidden p-2 rounded-lg text-gray-600 hover:bg-gray-100"
    >
      <Menu className="w-5 h-5" />
    </button>
  );
}