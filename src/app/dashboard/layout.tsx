'use client';
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/authStore';
import DashboardLayout from '@/components/layout/DashboardLayout';
import {
  getFirstAllowedPath,
  getPageKeyFromPath,
} from '@/constants/adminPages';

export default function Layout({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const user = useAuthStore((s) => s.user);
  const isTokenExpired = useAuthStore((s) => s.isTokenExpired);
  const loadSession = useAuthStore((s) => s.loadSession);
  const logout = useAuthStore((s) => s.logout);
  const hasHydrated = useAuthStore((s) => s._hasHydrated);
  const router = useRouter();
  const pathname = usePathname() || '/dashboard';
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    if (!hasHydrated) return;

    const checkAuth = () => {
      if (!isAuthenticated) {
        router.replace('/login');
        return;
      }

      if (isTokenExpired()) {
        logout();
        router.replace('/login');
        return;
      }

      setIsReady(true);
      loadSession();
    };

    checkAuth();
  }, [hasHydrated, isAuthenticated, isTokenExpired, loadSession, logout, router]);

  const currentPageKey = getPageKeyFromPath(pathname);
  const isAllowed = (() => {
    if (!user) return false;
    if (user.isSuperAdmin) return true;
    if (!currentPageKey) return true;
    if (currentPageKey === 'admins') return false;
    return (user.allowedPages ?? []).includes(currentPageKey);
  })();

  useEffect(() => {
    if (!isReady || !user || user.isSuperAdmin || isAllowed) return;
    const fallback = getFirstAllowedPath(user.allowedPages);
    if (fallback && fallback !== pathname) {
      router.replace(fallback);
    }
  }, [isReady, user, isAllowed, pathname, router]);

  if (!hasHydrated || !isAuthenticated || !isReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAllowed) {
    return (
      <DashboardLayout>
        <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
          <div className="bg-white border border-gray-200 rounded-2xl p-8 max-w-md shadow-sm">
            <h2 className="text-lg font-bold text-gray-800 mb-2">
              Access Restricted
            </h2>
            <p className="text-sm text-gray-500">
              You do not have permission to view this page. Please contact your
              Super Admin to update your page access.
            </p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return <DashboardLayout>{children}</DashboardLayout>;
}
