# Copilot Instructions — Copra Buy-and-Sell Digital Logbook

## Project Overview

A full-stack digital logbook for a copra (dried coconut) trading business. Replaces paper-based tracking with a web application for managing sellers, transactions, credits/utang, payments, inventory, price history, and reports.

---

## Tech Stack

### Backend
- **.NET 10 SDK** (v10.0.103) / **ASP.NET Core 10** Web API
- **C#** with **Clean Architecture** (Domain → Application → Infrastructure → API)
- **Entity Framework Core 10** with **SQLite** (`copralogbook.db`)
- **JWT Authentication** — 15-min access tokens + 7-day refresh tokens in HttpOnly cookies
- **FluentValidation** for request validation
- **BCrypt.Net** for password hashing
- **QuestPDF** v2026.2.1 (Community License) for PDF reports
- **ClosedXML** v0.105.0 for Excel (.xlsx) reports
- **Serilog** for structured logging
- Solution format: `.slnx` (modern XML format)

### Frontend
- **React 19** + **TypeScript 5.9** + **Vite 8**
- **Ant Design v6** (antd) UI component library — indigo (#6366f1) theme
- **React Router v7** for client-side routing
- **Axios** with JWT interceptors
- **@tanstack/react-query** for server state management
- **dayjs** for date handling
- **react-signature-canvas** for digital signatures

### Testing
- **xUnit** v2.9.3 + **Moq** v4.20.72 — Backend unit tests (78 tests)
- **WebApplicationFactory** + **InMemory EF Core** — Backend integration tests (39 tests)
- **Vitest** v4.0.18 + **React Testing Library** + **jsdom** — Frontend tests (17 tests)
- **Total: 134 tests — all passing**

---

## Solution Structure

```
Copra Buy-and-Sell Digital Logbook/
├── CopraLogbook.slnx                          # .NET solution file
├── src/
│   ├── CopraLogbook.Domain/                   # Entities, enums, exceptions (no dependencies)
│   ├── CopraLogbook.Application/              # Interfaces, DTOs, services, validators
│   ├── CopraLogbook.Infrastructure/           # EF Core, SQLite, services implementation
│   └── CopraLogbook.API/                      # Controllers, middleware, Program.cs
├── copra-buy-and-sell-digital-logbook-web/      # React + TypeScript frontend
│   └── src/
│       ├── components/                         # Layout, Signature, Auth (ProtectedRoute)
│       ├── context/                            # AuthContext (JWT token management)
│       ├── pages/                              # 9 pages: Dashboard, Login, Sellers, Transactions,
│       │                                       #   Credits, PriceHistory, Inventory, Users, Reports
│       ├── services/                           # Axios API client (api.ts) + endpoints (endpoints.ts)
│       ├── types/                              # TypeScript interfaces
│       ├── utils/                              # CSV export utility
│       └── test/                               # Test setup (setup.ts) + helpers (test-utils.tsx)
├── tests/
│   ├── CopraLogbook.UnitTests/                # 72 unit tests
│   └── CopraLogbook.IntegrationTests/         # 39 integration tests
├── README.md
├── DEVELOPMENT_PLAN.md
└── SESSION_LOG.md
```

---

## Key Conventions & Patterns

### Backend

- **Clean Architecture**: Domain has zero dependencies. Application depends on Domain. Infrastructure depends on Application. API depends on all.
- **Service Layer Pattern**: Business logic in `I*Service` interfaces (Application) → implementations (Infrastructure).
- **No AutoMapper**: All entity ↔ DTO mapping is done manually.
- **Soft Delete**: All entities have `IsDeleted` flag with global query filter `HasQueryFilter(e => !e.IsDeleted)`.
- **Audit Trail**: `AuditInterceptor` auto-fills `CreatedAt`, `UpdatedAt`, `CreatedBy`, `UpdatedBy` on `SaveChanges`.
- **GUIDs for all IDs**: Prevents enumeration attacks.
- **PagedResponse<T>**: All list endpoints return `{ items, totalCount, page, pageSize, totalPages }`.
- **ExceptionHandlerMiddleware**: Catches all exceptions, returns ProblemDetails JSON. `BusinessRuleException` → 400, `EntityNotFoundException` → 404.
- **`public partial class Program { }`** at bottom of Program.cs — required for `WebApplicationFactory` in integration tests.
- **Migration lock safeguard**: Program.cs clears stale `__EFMigrationsLock` rows before `MigrateAsync()` to prevent startup hangs after crashes.

### Frontend

- **AuthContext**: Access token in sessionStorage (cleared on tab close). Refresh token in HttpOnly + Secure + SameSite=Strict cookie.
- **Axios interceptors**: Auto-attach Bearer token; on 401 → attempt refresh → retry.
- **`unwrapPaged<T>()`**: Helper in `endpoints.ts` extracts `.items` from paginated API responses.
- **Ant Design theme**: ConfigProvider with indigo (#6366f1) `colorPrimary`, Inter font.
- **CSS**: Custom glassmorphism login, dark gradient sidebar, gradient stat cards, card hover animations.

### Database

- **SQLite** at `src/CopraLogbook.API/copralogbook.db`
- **Seeded data**: Admin (`admin` / `Admin@123`), Cashier (`cashier` / `Cashier@123`), 5 sample sellers, initial price ₱25.50/kg
- **Admin user ID**: `00000000-0000-0000-0000-000000000001`

---

## API Endpoints

| Controller | Endpoints | Auth |
|-----------|-----------|------|
| `AuthController` | `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout` | Public (login) |
| `SellersController` | CRUD `/api/sellers` | Admin + Cashier |
| `TransactionsController` | CRUD `/api/transactions`, `POST .../signature`, `POST .../signature/base64` | Admin + Cashier |
| `CreditsController` | `GET /api/credits`, `GET /api/credits/{id}`, `POST /api/credits` | Admin + Cashier |
| `PaymentsController` | `GET /api/payments/by-credit/{creditId}`, `POST /api/payments` | Admin + Cashier |
| `PriceHistoryController` | `GET /api/pricehistory`, `GET .../current`, `POST /api/pricehistory` | GET: all, POST: Admin |
| `InventoryController` | `GET /api/inventory/summary?period=daily&date=...` | Admin + Cashier |
| `UsersController` | CRUD `/api/users`, `PATCH .../toggle-lock` | Admin only |
| `ReportsController` | `GET /api/reports/{type}?format=pdf\|xlsx&from=&to=` | Admin only |

---

## Business Rules

- **Transaction pricing**: Auto-uses latest effective `PricePerKg` from PriceHistory. `TotalAmount = WeightKg × PricePerKg` (stored, not computed).
- **Credit (Utang)**: 10% flat interest. `InterestAmount = AmountBorrowed × 0.10`, `TotalWithInterest = AmountBorrowed + InterestAmount`.
- **Payments**: Each payment reduces balance. Status auto-updates: `Unpaid → Partial → Paid`. Overpayment prevented.
- **Digital signatures**: Stored as PNG images on server. Served via authorized endpoint.

---

## Key DTOs

- `CreateSellerRequest(FullName, Address?, ContactNumber?)`
- `CreateTransactionRequest(SellerId, Date, WeightKg, CreditAmount?, CreditRemarks?)`
- `CreatePaymentRequest(CreditId, PaymentDate, AmountPaid)` — note: `AmountPaid` not `Amount`
- `SetPriceRequest(PricePerKg, EffectiveDate, Notes?)`
- `CreateUserRequest(Username, Password, FullName, Role)` — Role: `"Admin"` or `"Cashier"`

---

## Testing Notes

### Backend Tests

```bash
dotnet test CopraLogbook.slnx --verbosity minimal
# 72 unit + 39 integration = 111 tests
```

- Integration tests use `TestWebApplicationFactory` with InMemory EF Core (not SQLite)
- `IsRelational()` check in Program.cs routes InMemory provider to `EnsureCreatedAsync()` instead of `MigrateAsync()`
- `BusinessRuleException` maps to **400** (not 401) — important for auth test expectations

### Frontend Tests

```bash
cd copra-buy-and-sell-digital-logbook-web
npm test          # vitest run
npm run test:watch  # vitest (watch mode)
# 17 tests across 4 files
```

- `setup.ts` mocks: `window.matchMedia`, `globalThis.ResizeObserver` (required by Ant Design in jsdom)
- `test-utils.tsx`: `renderWithProviders()` wraps QueryClient + ConfigProvider + AntdApp + AuthProvider + MemoryRouter

---

## Known Issues & Gotchas

1. **EF Core 10 Migration Lock**: If `dotnet run` is killed mid-startup, a stale `__EFMigrationsLock` row can block all future starts. The safeguard in Program.cs auto-clears this, but if manually connecting to the DB, run: `DELETE FROM "__EFMigrationsLock"`.

2. **Ant Design + jsdom**: Ant Design requires `matchMedia` and `ResizeObserver` mocks in test setup. Without them, frontend tests crash.

3. **React `autoFocus`**: The React prop doesn't set the HTML `autofocus` attribute in jsdom. Test by checking `document.activeElement` or other properties instead.

4. **RefreshToken entity warning**: EF Core warns about `User` entity having a global query filter while being required for `RefreshToken`. This is benign for the current setup.

---

## Development Commands

```bash
# Backend
cd src/CopraLogbook.API
dotnet run --urls "http://localhost:5000"

# Frontend
cd copra-buy-and-sell-digital-logbook-web
npm run dev        # Dev server on http://localhost:5173 (proxied to :5000)
npm run build      # Production build → dist/

# Tests
dotnet test CopraLogbook.slnx            # All backend tests
cd copra-buy-and-sell-digital-logbook-web && npm test          # All frontend tests

# Build checks
dotnet build CopraLogbook.slnx           # Backend build
cd copra-buy-and-sell-digital-logbook-web && npx tsc -b       # TypeScript check
```

---

## Ports

| Service | URL |
|---------|-----|
| Backend API | `http://localhost:5000` |
| Frontend Dev | `http://localhost:5173` (proxied to backend) |

---

## Session History

### Session: February 21, 2026

**Scope:** Phase 5 (QuestPDF/ClosedXML Reports) → Phase 6 (Testing & QA) → Bug Fix (Migration Lock)

#### Phase 5 — Report Generation
- Built server-side PDF (QuestPDF) and Excel (ClosedXML) report generation
- 3 report types: Transactions, Credits, Inventory — each with optional date range filtering
- Created `IReportService` interface + `ReportService` implementation + `ReportsController`
- Updated frontend `ReportsPage` with date range picker and PDF/Excel download buttons

#### Phase 6 — Testing (128 tests total)
- **72 unit tests** (xUnit + Moq): Domain entities, DTOs, validators, services
- **39 integration tests** (WebApplicationFactory + InMemory EF Core): Full API endpoint flows for all controllers
- **17 frontend tests** (Vitest + React Testing Library): Login, ProtectedRoute, AuthContext, App routing

#### Issues Resolved During Testing
| Issue | Root Cause | Fix |
|-------|-----------|-----|
| `MigrateAsync()` crashes InMemory provider | Not relational | Added `IsRelational()` check |
| Different InMemory DB per resolution | `Guid.NewGuid()` inside lambda | Used instance-level `_dbName` |
| Interceptor removal broke DbContext setup | Original lambda resolved AuditInterceptor via DI | Remove DbContext registrations by type name, keep interceptors |
| Invalid login expected 401, got 400 | `BusinessRuleException` → 400 | Fixed test expectation |
| Payment DTO property mismatch | Wrong property names in test | Used `AmountPaid`/`PaymentDate` |
| jsdom missing `matchMedia`/`ResizeObserver` | Ant Design requirements | Added mocks to `setup.ts` |
| ProtectedRoute test hanging | `<Navigate>` without `<Routes>` | Full Routes/Route structure |

#### Bug Fix — Migration Lock
- **Symptom**: All POST operations failed (server never started listening)
- **Cause**: EF Core 10 `__EFMigrationsLock` stale row from killed process
- **Fix**: Cleared lock row + added permanent safeguard in Program.cs to auto-clear stale locks before `MigrateAsync()`

#### Documentation Updates
- Updated `DEVELOPMENT_PLAN.md`: Phase 5 & 6 marked complete, testing strategy detailed, packages updated
- Updated `README.md`: Added Testing/Reporting sections, updated badges, added test run commands
- Created `SESSION_LOG.md` with full session documentation

#### Final Verification
- ✅ All 128 tests passing (72 unit + 39 integration + 17 frontend)
- ✅ Backend build: 0 errors, 0 warnings
- ✅ TypeScript build: clean (exit code 0)
- ✅ Vite build: success (1,450.76 KB)
- ✅ All POST operations verified working (Add Seller, Set Price, Add User, New Transaction)

### Session: March 14, 2026

**Scope:** UI/UX Improvements — Batch 2

#### Changes Implemented
- **Inventory Transactions Table**: Added daily-filtered Transactions table to Inventory Summary page with 7 columns and summary footer
- **Add Row sack inheritance**: "Add Row" copies only sack count from last row (weight left empty). "Fill Weights" button fills empty weight fields from first row with a value.
- **Receipt C.A. deduction**: Purchase receipt shows Total Sales, C.A. Balance deduction, and Net Payout when seller has outstanding credit
- **Receipt business header + half-A4**: "ROY COPRA BUY & SELL" header with address/contact; page sized to 148.5mm × 210mm for half-A4 bond paper
- **Seller debt display in form**: After selecting a seller, their existing C.A. balance and total sales are shown in a highlighted card before the date picker

#### Final Verification
- ✅ All 134 tests passing (78 unit + 39 integration + 17 frontend)
- ✅ TypeScript build: clean
- ✅ Vite build: success
- ✅ Offline desktop build deployed
