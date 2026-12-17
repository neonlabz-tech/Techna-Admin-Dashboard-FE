'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck,
  Plus,
  Edit2,
  KeyRound,
  Trash2,
  X,
  Loader2,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { adminUsersApi, AdminAccount } from '@/api/adminUsers.api';
import {
  ADMIN_PAGE_OPTIONS,
  ALL_ADMIN_PAGE_KEYS,
} from '@/constants/adminPages';
import { useAuthStore } from '@/store/authStore';

export default function AdminsPage() {
  const currentUser = useAuthStore((s) => s.user);
  const [admins, setAdmins] = useState<AdminAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAdmin, setEditingAdmin] = useState<AdminAccount | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [selectedPages, setSelectedPages] = useState<string[]>(['dashboard']);

  // Reset password modal state
  const [passwordModalAdmin, setPasswordModalAdmin] =
    useState<AdminAccount | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const fetchAdmins = useCallback(async () => {
    try {
      setLoading(true);
      const data = await adminUsersApi.list();
      setAdmins(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to load admin accounts',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (currentUser?.isSuperAdmin) {
      fetchAdmins();
    } else {
      setLoading(false);
    }
  }, [currentUser?.isSuperAdmin, fetchAdmins]);

  const openCreateModal = () => {
    setEditingAdmin(null);
    setName('');
    setEmail('');
    setPassword('');
    setIsActive(true);
    setSelectedPages(['dashboard']);
    setModalOpen(true);
  };

  const openEditModal = (admin: AdminAccount) => {
    setEditingAdmin(admin);
    setName(admin.name || '');
    setEmail(admin.email || '');
    setPassword('');
    setIsActive(admin.isActive);
    setSelectedPages(admin.allowedPages ?? []);
    setModalOpen(true);
  };

  const togglePage = (key: string) => {
    setSelectedPages((prev) =>
      prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key],
    );
  };

  const handleSaveAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      toast.error('Email is required');
      return;
    }
    if (!editingAdmin && password.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }

    try {
      setSaving(true);
      if (editingAdmin) {
        await adminUsersApi.update(editingAdmin._id, {
          name: name.trim(),
          email: email.trim(),
          isActive,
          allowedPages: editingAdmin.isSuperAdmin
            ? ALL_ADMIN_PAGE_KEYS
            : selectedPages,
        });
        toast.success('Admin updated successfully');
      } else {
        await adminUsersApi.create({
          name: name.trim(),
          email: email.trim(),
          password,
          isActive,
          allowedPages: selectedPages,
        });
        toast.success('Admin created successfully');
      }
      setModalOpen(false);
      await fetchAdmins();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to save admin account',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordModalAdmin) return;
    if (newPassword.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    try {
      setSaving(true);
      await adminUsersApi.resetPassword(passwordModalAdmin._id, newPassword);
      toast.success(`Password updated for ${passwordModalAdmin.email}`);
      setPasswordModalAdmin(null);
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to reset password',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAdmin = async (admin: AdminAccount) => {
    if (admin.isSuperAdmin) return;
    const confirmed = window.confirm(
      `Delete admin "${admin.name || admin.email}"? This cannot be undone.`,
    );
    if (!confirmed) return;

    try {
      await adminUsersApi.remove(admin._id);
      toast.success('Admin deleted');
      await fetchAdmins();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to delete admin',
      );
    }
  };

  const pageLabelMap = Object.fromEntries(
    ADMIN_PAGE_OPTIONS.map((p) => [p.key, p.label]),
  );

  return (
    <div className="p-3 pb-20 sm:p-6 sm:pb-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-[#0075B8]" />
            Admin Access Management
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Create Admin accounts, manage login credentials, and assign which
            dashboard pages each Admin can access.
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0075B8] text-white text-sm font-semibold hover:bg-[#00639c] transition shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Create Admin
        </button>
      </div>

      <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-6 h-6 animate-spin text-[#0075B8]" />
          </div>
        ) : admins.length === 0 ? (
          <div className="text-center py-16 text-gray-500 text-sm">
            No admin accounts found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-gray-200">
                <tr>
                  <th className="px-5 py-3.5">Admin</th>
                  <th className="px-5 py-3.5">Role</th>
                  <th className="px-5 py-3.5">Allowed Pages</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {admins.map((admin) => (
                  <tr key={admin._id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-4">
                      <div className="font-semibold text-gray-800">
                        {admin.name}
                      </div>
                      <div className="text-xs text-gray-500">{admin.email}</div>
                    </td>
                    <td className="px-5 py-4">
                      {admin.isSuperAdmin ? (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-sky-100 text-sky-800">
                          Super Admin
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-700">
                          Admin
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4 max-w-md">
                      {admin.isSuperAdmin ? (
                        <span className="text-xs font-medium text-sky-700">
                          All Pages (Full Access)
                        </span>
                      ) : admin.allowedPages.length === 0 ? (
                        <span className="text-xs text-amber-600">
                          No pages assigned
                        </span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {admin.allowedPages.map((key) => (
                            <span
                              key={key}
                              className="px-2 py-0.5 rounded-md text-xs bg-blue-50 text-blue-700 border border-blue-100"
                            >
                              {pageLabelMap[key] || key}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      {admin.isActive ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600">
                          <XCircle className="w-3.5 h-3.5" />
                          Inactive
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => openEditModal(admin)}
                          title="Edit Admin & Page Access"
                          className="p-2 rounded-lg text-gray-600 hover:bg-gray-100 hover:text-[#0075B8]"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            setPasswordModalAdmin(admin);
                            setNewPassword('');
                            setConfirmPassword('');
                          }}
                          title="Reset Password"
                          className="p-2 rounded-lg text-gray-600 hover:bg-gray-100 hover:text-amber-600"
                        >
                          <KeyRound className="w-4 h-4" />
                        </button>
                        {!admin.isSuperAdmin && (
                          <button
                            onClick={() => handleDeleteAdmin(admin)}
                            title="Delete Admin"
                            className="p-2 rounded-lg text-gray-600 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Admin Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-800">
                {editingAdmin ? 'Edit Admin' : 'Create New Admin'}
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAdmin} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">
                  Username / Display Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Finance Admin"
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0075B8]/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">
                  Login Email *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@techna.com"
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0075B8]/30"
                />
              </div>

              {!editingAdmin && (
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">
                    Password *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0075B8]/30"
                  />
                </div>
              )}

              {!editingAdmin?.isSuperAdmin && (
                <>
                  <div className="flex items-center justify-between pt-2">
                    <span className="text-xs font-semibold text-gray-600 uppercase">
                      Account Status
                    </span>
                    <label className="inline-flex items-center gap-2 cursor-pointer text-sm">
                      <input
                        type="checkbox"
                        checked={isActive}
                        onChange={(e) => setIsActive(e.target.checked)}
                        className="rounded border-gray-300 text-[#0075B8] focus:ring-[#0075B8]"
                      />
                      <span>{isActive ? 'Active' : 'Inactive'}</span>
                    </label>
                  </div>

                  <div className="pt-2">
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-semibold text-gray-600 uppercase">
                        Allowed Pages
                      </label>
                      <div className="flex gap-3 text-xs">
                        <button
                          type="button"
                          onClick={() => setSelectedPages(ALL_ADMIN_PAGE_KEYS)}
                          className="text-[#0075B8] hover:underline font-medium"
                        >
                          Select All
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedPages([])}
                          className="text-gray-500 hover:underline font-medium"
                        >
                          Clear
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 border border-gray-200 rounded-xl p-3 max-h-56 overflow-y-auto">
                      {ADMIN_PAGE_OPTIONS.map((page) => {
                        const checked = selectedPages.includes(page.key);
                        return (
                          <label
                            key={page.key}
                            className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg cursor-pointer text-sm transition ${
                              checked
                                ? 'bg-sky-50 text-sky-900 font-medium'
                                : 'hover:bg-gray-50 text-gray-700'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => togglePage(page.key)}
                              className="rounded border-gray-300 text-[#0075B8] focus:ring-[#0075B8]"
                            />
                            {page.label}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0075B8] text-white text-sm font-semibold hover:bg-[#00639c] disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editingAdmin ? 'Save Changes' : 'Create Admin'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {passwordModalAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-800">
                Reset Password
              </h2>
              <button
                onClick={() => setPasswordModalAdmin(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleResetPassword} className="p-6 space-y-4">
              <p className="text-xs text-gray-500">
                Setting a new password for{' '}
                <span className="font-semibold text-gray-700">
                  {passwordModalAdmin.email}
                </span>
              </p>

              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">
                  New Password *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0075B8]/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">
                  Confirm Password *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0075B8]/30"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setPasswordModalAdmin(null)}
                  className="px-4 py-2 rounded-xl border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0075B8] text-white text-sm font-semibold hover:bg-[#00639c] disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  Update Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
