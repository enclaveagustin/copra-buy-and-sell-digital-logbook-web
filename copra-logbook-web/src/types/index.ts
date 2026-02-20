// ─── Auth ───────────────────────────────────────────────
export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  fullName: string;
  role: 'Admin' | 'Cashier';
}

export interface AuthUser {
  accessToken: string;
  fullName: string;
  role: 'Admin' | 'Cashier';
}

// ─── Seller ─────────────────────────────────────────────
export interface Seller {
  id: string;
  fullName: string;
  address: string;
  contactNumber: string;
  createdAt: string;
}

export interface CreateSellerRequest {
  fullName: string;
  address: string;
  contactNumber: string;
}

export interface UpdateSellerRequest {
  fullName: string;
  address: string;
  contactNumber: string;
}

// ─── Transaction ────────────────────────────────────────
export interface Transaction {
  id: string;
  sellerId: string;
  sellerName: string;
  date: string;
  weightKg: number;
  pricePerKg: number;
  totalAmount: number;
  signaturePath: string | null;
  hasCredit: boolean;
  createdAt: string;
}

export interface CreateTransactionRequest {
  sellerId: string;
  date: string;
  weightKg: number;
  hasCredit: boolean;
  creditAmount?: number;
}

// ─── Credit ─────────────────────────────────────────────
export type CreditStatus = 'Unpaid' | 'Partial' | 'Paid';

export interface Credit {
  id: string;
  transactionId: string;
  sellerName: string;
  amountBorrowed: number;
  interestRate: number;
  interestAmount: number;
  totalWithInterest: number;
  status: CreditStatus;
  remarks: string | null;
  totalPaid: number;
  balanceRemaining: number;
  createdAt: string;
}

export interface CreateCreditRequest {
  transactionId: string;
  amountBorrowed: number;
  remarks?: string;
}

// ─── Payment ────────────────────────────────────────────
export interface Payment {
  id: string;
  creditId: string;
  paymentDate: string;
  amountPaid: number;
  balanceRemaining: number;
  createdAt: string;
}

export interface CreatePaymentRequest {
  creditId: string;
  paymentDate: string;
  amountPaid: number;
}

// ─── Price History ──────────────────────────────────────
export interface PriceHistory {
  id: string;
  effectiveDate: string;
  pricePerKg: number;
  notes: string | null;
  createdAt: string;
}

export interface SetPriceRequest {
  effectiveDate: string;
  pricePerKg: number;
  notes?: string;
}

// ─── Inventory ──────────────────────────────────────────
export interface InventorySummary {
  date: string;
  totalWeightKg: number;
  totalAmount: number;
  transactionCount: number;
}

// ─── User ───────────────────────────────────────────────
export interface User {
  id: string;
  username: string;
  fullName: string;
  role: 'Admin' | 'Cashier';
  isLocked: boolean;
  createdAt: string;
}

export interface CreateUserRequest {
  username: string;
  password: string;
  fullName: string;
  role: 'Admin' | 'Cashier';
}

// ─── Common ─────────────────────────────────────────────
export interface PagedResponse<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export interface ApiError {
  title: string;
  status: number;
  detail?: string;
}
