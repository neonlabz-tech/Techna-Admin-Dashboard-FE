export interface AdminPageOption {
  key: string;
  label: string;
  path: string;
}

export const ADMIN_PAGE_OPTIONS: AdminPageOption[] = [
  { key: 'dashboard', label: 'Dashboard', path: '/dashboard' },
  { key: 'teachers', label: 'Teachers', path: '/dashboard/teachers' },
  { key: 'students', label: 'Students', path: '/dashboard/students' },
  { key: 'modules', label: 'Subjects', path: '/dashboard/modules' },
  { key: 'videos', label: 'Videos', path: '/dashboard/videos' },
  { key: 'payments', label: 'Payments', path: '/dashboard/payments' },
  { key: 'exams', label: 'Exams', path: '/dashboard/exams' },
  { key: 'results', label: 'Results', path: '/dashboard/results' },
  { key: 'announcements', label: 'Announcements', path: '/dashboard/announcements' },
  { key: 'classes', label: 'Classes', path: '/dashboard/classes' },
  { key: 'attendance', label: 'Attendance', path: '/dashboard/attendance' },
  { key: 'qr-scan', label: 'QR Scanner', path: '/dashboard/qr-scan' },
  { key: 'profile', label: 'Profile', path: '/dashboard/profile' },
];

export const ALL_ADMIN_PAGE_KEYS = ADMIN_PAGE_OPTIONS.map((p) => p.key);

export function getPageKeyFromPath(pathname: string): string | null {
  if (pathname === '/dashboard/admins' || pathname.startsWith('/dashboard/admins/')) {
    return 'admins';
  }
  if (pathname === '/dashboard') {
    return 'dashboard';
  }
  const match = ADMIN_PAGE_OPTIONS.find(
    (p) => p.path !== '/dashboard' && pathname.startsWith(p.path),
  );
  return match ? match.key : null;
}

export function getFirstAllowedPath(allowedPages?: string[]): string | null {
  if (!allowedPages || allowedPages.length === 0) return null;
  const match = ADMIN_PAGE_OPTIONS.find((p) => allowedPages.includes(p.key));
  return match ? match.path : null;
}
