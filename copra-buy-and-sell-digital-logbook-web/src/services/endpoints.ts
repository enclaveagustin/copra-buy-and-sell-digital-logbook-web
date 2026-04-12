import api from './api';
import type {
  LoginRequest,
  LoginResponse,
  Seller,
  SellerProfile,
  CreateSellerRequest,
  UpdateSellerRequest,
  TransferMemberRequest,
  Transaction,
  CreateTransactionRequest,
  UpdateTransactionRequest,
  Credit,
  CreateCreditRequest,
  CreateFinancingRequest,
  UpdateCreditRequest,
  Payment,
  CreatePaymentRequest,
  PriceHistory,
  SetPriceRequest,
  InventorySummary,
  User,
  CreateUserRequest,
  PagedResponse,
} from '../types';

// Helper to unwrap paginated response into items array
function unwrapPaged<T>(response: { data: PagedResponse<T> }): T[] {
  return response.data.items;
}

// ─── Auth ───────────────────────────────────────────────
export const authApi = {
  login: (data: LoginRequest) => api.post<LoginResponse>('/auth/login', data),
  refresh: () => api.post<LoginResponse>('/auth/refresh'),
  logout: () => api.post('/auth/logout'),
};

// ─── Sellers ────────────────────────────────────────────
export const sellersApi = {
  getAll: async (search?: string, type?: string): Promise<Seller[]> => {
    const res = await api.get<PagedResponse<Seller>>('/sellers', {
      params: { page: 1, pageSize: 1000, search: search || undefined, type: type || undefined },
    });
    return unwrapPaged(res);
  },
  getById: (id: string) => api.get<Seller>(`/sellers/${id}`),
  getProfile: async (id: string): Promise<SellerProfile> => {
    const res = await api.get<SellerProfile>(`/sellers/${id}/profile`);
    return res.data;
  },
  checkDuplicate: async (name: string, excludeId?: string): Promise<Seller[]> => {
    const res = await api.get<PagedResponse<Seller>>('/sellers', {
      params: { page: 1, pageSize: 10, search: name },
    });
    const matches = unwrapPaged(res);
    return excludeId ? matches.filter(s => s.id !== excludeId) : matches;
  },
  create: (data: CreateSellerRequest) => api.post<Seller>('/sellers', data),
  update: (id: string, data: UpdateSellerRequest) => api.put<Seller>(`/sellers/${id}`, data),
  delete: (id: string) => api.delete(`/sellers/${id}`),
  transferMember: (data: TransferMemberRequest) => api.post<Seller>('/sellers/transfer-member', data),
  uploadSignature: (id: string, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api.post(`/sellers/${id}/signature`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  uploadSignatureBase64: (id: string, base64: string) =>
    api.post(`/sellers/${id}/signature/base64`, { base64Data: base64 }),
  getSignatureUrl: (id: string) => `/api/sellers/${id}/signature`,
};

// ─── Transactions ───────────────────────────────────────
export const transactionsApi = {
  getAll: async (sellerId?: string, from?: string, to?: string): Promise<Transaction[]> => {
    const res = await api.get<PagedResponse<Transaction>>('/transactions', {
      params: { page: 1, pageSize: 1000, sellerId, fromDate: from, toDate: to },
    });
    return unwrapPaged(res);
  },
  getById: (id: string) => api.get<Transaction>(`/transactions/${id}`),
  create: (data: CreateTransactionRequest) => api.post<Transaction>('/transactions', data),
  update: (id: string, data: UpdateTransactionRequest) => api.put<Transaction>(`/transactions/${id}`, data),
  uploadSignature: (id: string, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api.post(`/transactions/${id}/signature`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  uploadSignatureBase64: (id: string, base64: string) =>
    api.post(`/transactions/${id}/signature/base64`, { signatureBase64: base64 }),
};

// ─── Credits ────────────────────────────────────────────
export const creditsApi = {
  getAll: async (status?: string, sellerId?: string): Promise<Credit[]> => {
    const res = await api.get<PagedResponse<Credit>>('/credits', {
      params: { page: 1, pageSize: 1000, status: status || undefined, sellerId: sellerId || undefined },
    });
    return unwrapPaged(res);
  },
  getById: (id: string) => api.get<Credit>(`/credits/${id}`),
  create: (data: CreateCreditRequest) => api.post<Credit>('/credits', data),
  createFinancing: (data: CreateFinancingRequest) => api.post<Credit>('/credits/financing', data),
  update: (id: string, data: UpdateCreditRequest) => api.put<Credit>(`/credits/${id}`, data),
  delete: (id: string) => api.delete(`/credits/${id}`),
  consolidate: (creditIds: string[], remarks?: string) =>
    api.post<Credit>('/credits/consolidate', { creditIds, remarks }),
};

// ─── Payments ───────────────────────────────────────────
export const paymentsApi = {
  getByCreditId: async (creditId: string): Promise<Payment[]> => {
    const res = await api.get<PagedResponse<Payment>>(`/payments/by-credit/${creditId}`, {
      params: { page: 1, pageSize: 1000 },
    });
    return unwrapPaged(res);
  },
  create: (data: CreatePaymentRequest) => api.post<Payment>('/payments', data),
};

// ─── Price History ──────────────────────────────────────
export const priceHistoryApi = {
  getAll: async (): Promise<PriceHistory[]> => {
    const res = await api.get<PagedResponse<PriceHistory>>('/pricehistory', {
      params: { page: 1, pageSize: 1000 },
    });
    return unwrapPaged(res);
  },
  getCurrent: () => api.get<PriceHistory>('/pricehistory/current'),
  setPrice: (data: SetPriceRequest) => api.post<PriceHistory>('/pricehistory', data),
};

// ─── Inventory ──────────────────────────────────────────
export const inventoryApi = {
  getSummary: async (period?: string, date?: string): Promise<InventorySummary> => {
    const res = await api.get<InventorySummary>('/inventory/summary', {
      params: { period: period || 'daily', date: date || undefined },
    });
    return res.data;
  },
};

// ─── Users ──────────────────────────────────────────────
export const usersApi = {
  getAll: async (): Promise<User[]> => {
    const res = await api.get<PagedResponse<User>>('/users', {
      params: { page: 1, pageSize: 1000 },
    });
    return unwrapPaged(res);
  },
  getById: (id: string) => api.get<User>(`/users/${id}`),
  create: (data: CreateUserRequest) => api.post<User>('/users', data),
  toggleLock: (id: string) => api.patch(`/users/${id}/toggle-lock`),
  delete: (id: string) => api.delete(`/users/${id}`),
  uploadProfilePicture: (id: string, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api.post(`/users/${id}/profile-picture`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  getProfilePictureUrl: (id: string) => `/api/users/${id}/profile-picture`,
};

// ─── Backup ─────────────────────────────────────────────
export const backupApi = {
  download: async (): Promise<void> => {
    const res = await api.get('/backup/download', { responseType: 'blob' });
    const blob = new Blob([res.data], { type: 'application/zip' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const timestamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-');
    a.download = `copralogbook_backup_${timestamp}.zip`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  },
  exportDb: async (): Promise<void> => {
    const res = await api.get('/backup/export-db', { responseType: 'blob' });
    const blob = new Blob([res.data], { type: 'application/zip' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const timestamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-');
    a.download = `copralogbook_db_${timestamp}.zip`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  },
  importDb: async (file: File): Promise<{ message: string }> => {
    const form = new FormData();
    form.append('file', file);
    const res = await api.post<{ message: string }>('/backup/import-db', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },
};
