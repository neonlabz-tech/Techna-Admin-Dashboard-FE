import { apiClient } from './axiosClient';

export interface AdminAccount {
  _id: string;
  name: string;
  email: string;
  isSuperAdmin: boolean;
  allowedPages: string[];
  isActive: boolean;
  createdAt?: string;
}

export interface CreateAdminPayload {
  name?: string;
  email: string;
  password: string;
  allowedPages: string[];
  isActive?: boolean;
}

export interface UpdateAdminPayload {
  name?: string;
  email?: string;
  allowedPages?: string[];
  isActive?: boolean;
}

export const adminUsersApi = {
  list: () => apiClient<AdminAccount[]>('/admin/users'),

  create: (body: CreateAdminPayload) =>
    apiClient<AdminAccount>('/admin/users', {
      method: 'POST',
      body,
    }),

  update: (id: string, body: UpdateAdminPayload) =>
    apiClient<AdminAccount>(`/admin/users/${id}`, {
      method: 'PATCH',
      body,
    }),

  resetPassword: (id: string, password: string) =>
    apiClient<{ message: string }>(`/admin/users/${id}/password`, {
      method: 'PATCH',
      body: { password },
    }),

  remove: (id: string) =>
    apiClient<{ message: string }>(`/admin/users/${id}`, {
      method: 'DELETE',
    }),
};
