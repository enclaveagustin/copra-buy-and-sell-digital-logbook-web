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
export type SellerType = 'Seller' | 'Koprasero';

export interface Seller {
  id: string;
  fullName: string;
  address: string;
  contactNumber: string;
  type: SellerType;
  logbookPageNumber: string | null;
  areaName: string | null;
  parentSellerId: string | null;
  parentSellerName: string | null;
  signaturePath: string | null;
  createdAt: string;
}

export interface CreateSellerRequest {
  fullName: string;
  address?: string;
  contactNumber?: string;
  type?: SellerType;
  logbookPageNumber?: string;
  areaName?: string;
  parentSellerId?: string;
}

export interface UpdateSellerRequest {
  fullName: string;
  address?: string;
  contactNumber?: string;
  type: SellerType;
  logbookPageNumber?: string;
  areaName?: string;
  parentSellerId?: string | null;
}

export interface SellerMember {
  id: string;
  fullName: string;
  address: string | null;
  contactNumber: string | null;
  type: string;
  logbookPageNumber: string | null;
  areaName: string | null;
  outstandingBalance: number;
  createdAt: string;
}

export interface SellerProfile extends Seller {
  transactions: Transaction[];
  credits: Credit[];
  members: SellerMember[];
  totalWeightSold: number;
  totalAmountEarned: number;
  totalBorrowed: number;
  totalPaid: number;
  outstandingBalance: number;
}

export interface TransferMemberRequest {
  memberSellerId: string;
  newParentSellerId: string;
}

// ─── Transaction ────────────────────────────────────────
export interface SackEntry {
  sacks: number;
  weightKg: number;
}

export interface Transaction {
  id: string;
  sellerId: string;
  sellerName: string;
  date: string;
  weightKg: number;
  pricePerKg: number;
  totalAmount: number;
  numberOfSacks: number;
  grossWeightKg: number;
  tareWeight: number;
  sackEntries: SackEntry[] | null;
  signaturePath: string | null;
  hasCredit: boolean;
  notes: string | null;
  createdAt: string;
}

export interface CreateTransactionRequest {
  sellerId: string;
  date: string;
  sackEntries: SackEntry[];
  hasCredit: boolean;
  creditAmount?: number;
  notes?: string;
}

export interface UpdateTransactionRequest {
  date: string;
  notes?: string;
}

// ─── Credit ─────────────────────────────────────────────
export type CreditStatus = 'Unpaid' | 'Partial' | 'Paid';

export interface Credit {
  id: string;
  sellerId: string;
  transactionId: string | null;
  sellerName: string;
  dateIssued: string;
  amountBorrowed: number;
  interestRate: number;
  interestAmount: number;
  totalWithInterest: number;
  status: CreditStatus;
  remarks: string | null;
  isFinancing: boolean;
  totalPaid: number;
  balanceRemaining: number;
  createdAt: string;
  interest10Pct: number;
  interest20Pct: number;
  monthsElapsed: number;
}

export interface CreateCreditRequest {
  sellerId: string;
  transactionId?: string;
  dateIssued: string;
  amountBorrowed: number;
  remarks?: string;
  isFinancing?: boolean;
}

export interface CreateFinancingRequest {
  sellerId: string;
  dateIssued: string;
  amountBorrowed: number;
  remarks?: string;
}

export interface UpdateCreditRequest {
  dateIssued: string;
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
  profilePicturePath: string | null;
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
