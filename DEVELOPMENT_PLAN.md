# Copra Buy-and-Sell Digital Logbook — Development Plan

> **Prepared:** February 21, 2026  
> **Last Updated:** March 12, 2026  
> **Stack:** .NET 10 / ASP.NET Core 10 Web API · React 19 + TypeScript 5.9 + Vite 8 · SQLite · JWT Auth  
> **Deployment:** Local on-premises (small business)  
> **Status:** ✅ Fully Implemented & Tested — 134 tests passing (78 unit + 39 integration + 17 frontend)

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Architecture](#2-architecture)
3. [Security Architecture](#3-security-architecture)
4. [Database Schema](#4-database-schema)
5. [Backend Implementation](#5-backend-implementation)
6. [Frontend Implementation](#6-frontend-implementation)
7. [Reporting & Export](#7-reporting--export)
8. [Testing Strategy](#8-testing-strategy)
9. [Deployment & Operations](#9-deployment--operations)
10. [Development Phases](#10-development-phases)
11. [Key Decisions](#11-key-decisions)

---

## 1. Project Overview

A digital logbook system for a copra (dried coconut) trading business that replaces manual paper-based tracking. The system manages:

- **Seller profiles** — registration and contact info
- **Buy-and-sell transactions** — sack-based weight entry with auto tare deduction, price calculation, digital signatures, and printable receipts
- **Credit management (Utang/C.A.)** — tiered interest (0% grace ≤1mo, 10% months 2–8, 20% >8mo); standalone financing loans; payment tracking with running balance
- **Payment tracking** — partial/full payments with running balance
- **Inventory summaries** — daily, weekly, monthly purchase aggregation
- **Price history** — track copra price per kg over time
- **Reports** — exportable to PDF and Excel/CSV

---

## 2. Architecture

### 2.1 Solution Structure (Clean Architecture)

```
Copra Buy-and-Sell Digital Logbook/
├── CopraLogbook.slnx                    # .NET solution file (.slnx format)
├── README.md                            # Project documentation
├── DEVELOPMENT_PLAN.md                  # This file
├── src/
│   ├── CopraLogbook.Domain/             # Entities, enums, domain logic (no dependencies)
│   ├── CopraLogbook.Application/        # Interfaces, DTOs, services, validators
│   ├── CopraLogbook.Infrastructure/     # EF Core, SQLite, file storage, services
│   └── CopraLogbook.API/               # Controllers, middleware, DI configuration
├── copra-buy-and-sell-digital-logbook-web/   # React + TypeScript frontend (Vite)
│   └── src/
│       ├── components/                  # Layout, Signature modal
│       ├── context/                     # AuthContext
│       ├── pages/                       # 9 pages (Dashboard, Login, Sellers, etc.)
│       ├── services/                    # Axios API client & endpoints
│       ├── types/                       # TypeScript interfaces
│       └── utils/                       # CSV export utility
├── tests/
│   ├── CopraLogbook.UnitTests/          # 72 unit tests (xUnit + Moq)
│   └── CopraLogbook.IntegrationTests/   # 39 integration tests (WebApplicationFactory)
└── docs/                                # Documentation
```

### 2.2 Design Patterns

| Pattern | Purpose |
|---------|---------|
| **Clean Architecture** | Separation of concerns, testability, dependency inversion |
| **Repository Pattern** | Abstract data access behind interfaces |
| **Service Layer** | Encapsulate business logic (interest calculation, payment processing) |
| **CQRS-Lite** | Separate read DTOs from write commands (no event sourcing) |
| **Middleware Pipeline** | Centralized error handling, logging, auth |
| **Options Pattern** | Strongly-typed configuration |

### 2.3 Key NuGet Packages (Backend — Implemented)

| Package | Purpose | Status |
|---------|---------|--------|
| `Microsoft.EntityFrameworkCore.Sqlite` | SQLite database provider | ✅ Used |
| `Microsoft.AspNetCore.Authentication.JwtBearer` | JWT authentication | ✅ Used |
| `FluentValidation.AspNetCore` | Request validation | ✅ Used |
| `BCrypt.Net-Next` | Password hashing | ✅ Used |
| `Swashbuckle.AspNetCore` | Swagger/OpenAPI docs | ✅ Used |
| `QuestPDF` v2026.2.1 | PDF report generation (Community License) | ✅ Used |
| `ClosedXML` v0.105.0 | Excel (.xlsx) export | ✅ Used |
| `xUnit` v2.9.3 | Unit & integration test framework | ✅ Used |
| `Moq` v4.20.72 | Mocking framework for unit tests | ✅ Used |
| `Microsoft.AspNetCore.Mvc.Testing` | WebApplicationFactory for integration tests | ✅ Used |
| `Microsoft.EntityFrameworkCore.InMemory` | In-memory DB provider for tests | ✅ Used |
| ~~`Serilog.AspNetCore`~~ | ~~Structured logging~~ | ⏭ Deferred (using built-in logging) |
| ~~`AutoMapper`~~ | ~~Entity ↔ DTO mapping~~ | ❌ Not used (manual mapping instead) |

### 2.4 Key npm Packages (Frontend — Implemented)

| Package | Purpose | Status |
|---------|---------|--------|
| `react-router-dom` v7 | Client-side routing | ✅ Used |
| `axios` | HTTP client with JWT interceptors | ✅ Used |
| `antd` (Ant Design) | UI component library | ✅ Used |
| `@ant-design/icons` | Icon set | ✅ Used |
| `react-signature-canvas` | Digital signature drawing | ✅ Used |
| `dayjs` | Date formatting/manipulation | ✅ Used |
| `@tanstack/react-query` | Server state management + caching | ✅ Installed (available for future use) |
| `vitest` v4.0.18 | Frontend test runner | ✅ Used |
| `@testing-library/react` | React component test utilities | ✅ Used |
| `@testing-library/jest-dom` | Custom DOM matchers for tests | ✅ Used |
| `jsdom` | Browser environment for Vitest | ✅ Used |
| ~~`recharts`~~ | ~~Charts for price trends~~ | ❌ Not used (using stat cards instead) |
| ~~`zod`~~ | ~~Runtime schema validation~~ | ❌ Not used (using antd Form validation) |

---

## 3. Security Architecture

### 3.1 Authentication & Authorization

- **JWT Bearer tokens** with short-lived access tokens (15 min) and refresh tokens (7 days)
- Refresh tokens stored in **HttpOnly, Secure, SameSite=Strict** cookies
- Access tokens stored in **sessionStorage** (cleared on tab close) — not localStorage
- **Role-based authorization**: `Admin` and `Cashier`
  - Admin: full CRUD, user management, reports, price setting
  - Cashier: create transactions, record payments, view data

### 3.2 Password Security

- **BCrypt** hashing with work factor 12
- Enforce password complexity via FluentValidation: min 8 chars, requires uppercase + lowercase + digit + special character
- Account lockout after 5 failed login attempts (15-minute lockout)

### 3.3 API Security

- **Global exception handler middleware** — never leak stack traces or internal details
- **FluentValidation** on all incoming requests — reject malformed data at the gate
- **Rate limiting** via `Microsoft.AspNetCore.RateLimiting` — protect login and refresh endpoints (10 req/min per IP)
- **Security headers** — X-Content-Type-Options: nosniff, X-Frame-Options: DENY, Referrer-Policy: strict-origin-when-cross-origin
- **CORS** configured to allow only specific frontend origins (no wildcards)
- **File upload limits** — 2MB for signatures, 5MB for profile pictures; extension whitelist enforced
- **Input sanitization** — parameterized queries via EF Core (SQL injection safe by default)
- All IDs use **GUID** (not sequential int) to prevent enumeration attacks

### 3.4 Data Protection

- SQLite database file stored outside the web root with restricted file permissions
- **Audit trail**: `CreatedAt`, `UpdatedAt`, `CreatedBy`, `UpdatedBy` on all entities via EF Core `SaveChanges` override
- **Soft delete** — entities are marked `IsDeleted = true`, never physically removed
- Signature files stored outside web root; served through an authorized API endpoint

### 3.5 Logging & Monitoring

- **Serilog** with structured logging to file (rolling daily, 30-day retention)
- Log all authentication events (login, logout, failed attempts, lockouts)
- Log all write operations (create/update/delete) with user context
- Never log sensitive data (passwords, tokens)

---

## 4. Database Schema

### 4.1 Entity Relationship Diagram (Logical)

```
User (1) ──── creates ──── (*) AuditLog

Seller (1) ──── has ──── (*) Transaction
Transaction (1) ──── may have ──── (0..1) Credit
Credit (1) ──── has ──── (*) Payment
Transaction (*) ──── references ──── (1) PriceHistory
```

### 4.2 Entity Definitions

#### User
| Field | Type | Notes |
|-------|------|-------|
| Id | GUID (PK) | |
| Username | string (50) | Unique, required |
| PasswordHash | string | BCrypt hash |
| FullName | string (100) | |
| Role | enum | Admin, Cashier |
| IsLocked | bool | Account lockout |
| LockoutEnd | DateTime? | |
| FailedLoginAttempts | int | |
| CreatedAt | DateTime | |
| IsDeleted | bool | Soft delete |

#### Seller
| Field | Type | Notes |
|-------|------|-------|
| Id | GUID (PK) | |
| FullName | string (150) | Required |
| Address | string (300) | |
| ContactNumber | string (20) | |
| CreatedAt | DateTime | |
| UpdatedAt | DateTime? | |
| CreatedBy | GUID (FK → User) | |
| IsDeleted | bool | Soft delete |

#### Transaction
| Field | Type | Notes |
|-------|------|-------|
| Id | GUID (PK) | |
| SellerId | GUID (FK → Seller) | Required |
| Date | DateTime | Transaction date |
| WeightKg | decimal(18,4) | Required, > 0 |
| PricePerKg | decimal(18,2) | Snapshot from PriceHistory at time of transaction |
| TotalAmount | decimal(18,2) | Stored: WeightKg × PricePerKg |
| SignaturePath | string? | File path to signature image |
| HasCredit | bool | Quick flag if utang was taken |
| CreatedAt | DateTime | |
| CreatedBy | GUID (FK → User) | |
| IsDeleted | bool | Soft delete |

#### Credit
| Field | Type | Notes |
|-------|------|-------|
| Id | GUID (PK) | |
| TransactionId | GUID (FK → Transaction) | Unique (1:1) |
| AmountBorrowed | decimal(18,2) | ≤ TotalAmount |
| InterestRate | decimal(5,4) | Default 0.10, non-editable |
| InterestAmount | decimal(18,2) | Stored: AmountBorrowed × 0.10 |
| TotalWithInterest | decimal(18,2) | Stored: AmountBorrowed + InterestAmount |
| Status | enum | Unpaid, Partial, Paid |
| Remarks | string? | |
| CreatedAt | DateTime | |
| UpdatedAt | DateTime? | |
| CreatedBy | GUID (FK → User) | |
| IsDeleted | bool | Soft delete |

#### Payment
| Field | Type | Notes |
|-------|------|-------|
| Id | GUID (PK) | |
| CreditId | GUID (FK → Credit) | |
| PaymentDate | DateTime | |
| AmountPaid | decimal(18,2) | > 0, ≤ remaining balance |
| BalanceRemaining | decimal(18,2) | Stored snapshot at time of payment |
| CreatedAt | DateTime | |
| CreatedBy | GUID (FK → User) | |

#### PriceHistory
| Field | Type | Notes |
|-------|------|-------|
| Id | GUID (PK) | |
| EffectiveDate | DateTime | Unique per date |
| PricePerKg | decimal(18,2) | |
| Notes | string? | Market remarks |
| SetBy | GUID (FK → User) | Admin only |
| CreatedAt | DateTime | |

### 4.3 Indexes

- `Seller`: index on `FullName` (search)
- `Transaction`: index on `SellerId`, `Date`
- `Credit`: unique index on `TransactionId`, index on `Status`
- `Payment`: index on `CreditId`, `PaymentDate`
- `PriceHistory`: unique index on `EffectiveDate`

---

## 5. Backend Implementation

### 5.1 Project Setup

1. Create solution: `dotnet new sln -n CopraLogbook`
2. Create projects:
   - `dotnet new classlib -n CopraLogbook.Domain`
   - `dotnet new classlib -n CopraLogbook.Application`
   - `dotnet new classlib -n CopraLogbook.Infrastructure`
   - `dotnet new webapi -n CopraLogbook.API`
3. Add project references (Domain ← Application ← Infrastructure ← API)
4. Add NuGet packages per section 2.3

### 5.2 Domain Layer (`CopraLogbook.Domain`)

- Entity classes with domain logic methods
- `BaseEntity` abstract class: Id (GUID), CreatedAt, UpdatedAt, CreatedBy, UpdatedBy, IsDeleted
- Enums: `UserRole`, `CreditStatus`
- Domain exceptions: `BusinessRuleException`, `EntityNotFoundException`

### 5.3 Application Layer (`CopraLogbook.Application`)

- **Interfaces**: `ISellerService`, `ITransactionService`, `ICreditService`, `IPaymentService`, `IInventoryService`, `IPriceHistoryService`, `IAuthService`, `IReportService`
- **DTOs**: Request/Response models per entity (e.g., `CreateTransactionRequest`, `TransactionResponse`)
- **Validators**: FluentValidation rules for each request DTO
- **Mapping profiles**: AutoMapper profiles

#### Key Business Rules (in service implementations):

| Rule | Implementation |
|------|---------------|
| 10% interest on credit | `CreditService.CreateCredit()` computes `InterestAmount = AmountBorrowed × 0.10`, stores it |
| Payment updates balance | `PaymentService.RecordPayment()` computes `BalanceRemaining = TotalWithInterest - SUM(prior payments) - AmountPaid`, updates Credit.Status |
| TotalAmount on transaction | `TransactionService.Create()` computes `WeightKg × PricePerKg`, stores it |
| Inventory aggregation | `InventoryService.GetSummary(period, date)` runs `SUM(WeightKg)` grouped by day/week/month via LINQ on Transaction table |
| Price snapshot | When creating a transaction, current `PricePerKg` from PriceHistory is copied to the Transaction record |

### 5.4 Infrastructure Layer (`CopraLogbook.Infrastructure`)

- `AppDbContext` with entity configurations (Fluent API)
- Repository implementations
- `AuditInterceptor` — auto-fill CreatedAt/UpdatedAt/CreatedBy on SaveChanges
- `SoftDeleteInterceptor` — intercept deletes → set IsDeleted
- Global query filter: `.HasQueryFilter(e => !e.IsDeleted)`
- File storage service for signatures

### 5.5 API Layer (`CopraLogbook.API`)

#### Controllers & Endpoints:

| Controller | Endpoints | Auth |
|-----------|-----------|------|
| `AuthController` | `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout` | Public (login), Authenticated (others) |
| `UsersController` | CRUD `/api/users` | Admin only |
| `SellersController` | CRUD `/api/sellers`, `GET /api/sellers/search?q=` | Admin + Cashier |
| `TransactionsController` | CRUD `/api/transactions`, `POST /api/transactions/{id}/signature` | Admin + Cashier |
| `CreditsController` | `GET /api/credits`, `GET /api/credits/{id}`, `POST /api/credits` | Admin + Cashier |
| `PaymentsController` | `GET /api/payments`, `POST /api/payments`, `GET /api/credits/{id}/payments` | Admin + Cashier |
| `InventoryController` | `GET /api/inventory/summary?period=daily&date=2026-02-21` | Admin + Cashier |
| `PriceHistoryController` | `GET /api/price-history`, `POST /api/price-history` | GET: all, POST: Admin only |
| `ReportsController` | `GET /api/reports/{type}?from=&to=&format=pdf\|xlsx\|csv` | Admin only |
| `SignaturesController` | `GET /api/signatures/{transactionId}` | Admin + Cashier |

#### Middleware Pipeline (in order):

1. `ExceptionHandlerMiddleware` — catch all, return ProblemDetails JSON
2. `SerilogRequestLogging` — log request/response
3. `RateLimiting` — protect auth endpoints
4. `Authentication` — JWT validation
5. `Authorization` — role checks
6. `CORS` — configured origins
7. Controller routing

---

## 6. Frontend Implementation

### 6.1 Project Setup

1. `npm create vite@latest copra-buy-and-sell-digital-logbook-web -- --template react-ts`
2. Install dependencies per section 2.4
3. Configure Vite proxy to API during development

### 6.2 Folder Structure (Implemented)

```
copra-buy-and-sell-digital-logbook-web/
├── src/
│   ├── services/         # Axios instance (api.ts), endpoint definitions (endpoints.ts)
│   ├── context/          # AuthContext with JWT token management
│   │   └── AuthContext.test.tsx  # Auth state management tests (6 tests)
│   ├── components/       # Shared UI components
│   │   ├── Layout/       # AppLayout (dark sidebar, sticky header, avatar)
│   │   ├── Auth/         # ProtectedRoute + tests (4 tests)
│   │   └── Signature/    # SignatureModal (canvas-based signature capture)
│   ├── pages/            # Page-based modules
│   │   ├── Dashboard/    # KPI cards, recent transactions, unpaid credits
│   │   ├── Login/        # Glassmorphism login + tests (4 tests)
│   │   ├── Sellers/      # CRUD table with search and stat cards
│   │   ├── Transactions/ # Table with date range filter, seller filter, CSV export
│   │   ├── Credits/      # Credit tracking with payment timeline, CSV export
│   │   ├── PriceHistory/ # Price table with current/highest/lowest stats
│   │   ├── Inventory/    # Daily/weekly/monthly/all-time summary cards
│   │   ├── Users/        # Admin user management
│   │   └── Reports/      # Report download cards (PDF/Excel)
│   ├── test/             # Test setup & utilities
│   │   ├── setup.ts      # jsdom mocks (matchMedia, ResizeObserver)
│   │   └── test-utils.tsx # renderWithProviders helper
│   ├── types/            # TypeScript interfaces/types
│   ├── utils/            # CSV export utility
│   ├── App.tsx           # Router configuration
│   ├── App.test.tsx      # App routing tests (3 tests)
│   ├── main.tsx          # Entry point with Ant Design theme
│   └── index.css         # Global modern CSS (Inter font, animations, scrollbar)
```

### 6.3 Pages & Features

| Page | Key Features |
|------|-------------|
| **Login** | ✅ Glassmorphism card, gradient background, branded icon, JWT flow |
| **Dashboard** | ✅ KPI stat cards (sellers, transactions, price, credits), today's weight/revenue gradient cards, outstanding balance, recent transactions table, unpaid credits table |
| **Sellers** | ✅ Searchable table, add/edit modal, stat cards (total/new this month), modern styling |
| **Transactions** | ✅ Create with auto-price, signature capture, date range filter, seller filter, CSV export, summary stats row |
| **Credits** | ✅ Auto-created with 10% interest, status badges, payment timeline modal, summary stats (borrowed/outstanding/paid), CSV export |
| **Payments** | ✅ Record payment modal with balance validation, payment history timeline in credit detail |
| **Inventory** | ✅ Daily summary from API, weekly/monthly/all-time computed client-side, card-based layout |
| **Price History** | ✅ Set price (Admin), current/highest/lowest stat cards with trend indicator, sortable table |
| **Reports** | ✅ Card grid with PDF/Excel download buttons per report type (transactions, credits, inventory) |
| **User Management** | ✅ Admin only: create users, lock/unlock accounts, delete users, role badges |

### 6.4 Auth Flow (Secure)

1. Login → API returns access token (in response body) + refresh token (in HttpOnly cookie)
2. Access token stored in React state/context (memory only — never localStorage)
3. Axios interceptor attaches `Authorization: Bearer <token>` header
4. On 401 → automatically call `/api/auth/refresh` (cookie sent automatically) → get new access token
5. On refresh failure → redirect to login
6. Logout → call API to invalidate refresh token → clear state

### 6.5 Digital Signature Component

- **Draw mode**: `react-signature-canvas` — user draws on canvas, export as PNG base64
- **Upload mode**: file input accepting `.png`, `.jpg`, `.jpeg` (max 2MB)
- Toggle between modes via tab/radio
- Preview before save
- Sent to API as `multipart/form-data`

---

## 7. Reporting & Export

### 7.1 Report Types

| Report | Content |
|--------|---------|
| **Sales Summary** | Transactions within date range: seller name, date, weight, price, total. Grand totals. |
| **Credit Report** | All credits with status, interest breakdown, remaining balance per seller |
| **Payment History** | All payments within date range, grouped by credit/seller |
| **Inventory Summary** | Daily/weekly/monthly purchase totals within date range |
| **Price Trend** | Price per kg over time within date range |

### 7.2 Implementation

- **QuestPDF** for PDF: company header, table layouts, totals, page numbers
- **ClosedXML** for Excel: formatted sheets with headers, auto-column widths
- **CSV**: simple comma-delimited via `StringBuilder` or `CsvHelper`
- Reports generated server-side, returned as `FileResult` with proper `Content-Type`

---

## 8. Testing Strategy

### 8.1 Backend Unit Tests — 72 tests (`xUnit + Moq`)

| Test File | Tests | Coverage |
|-----------|-------|----------|
| `SellerEntityTests` | 8 | Entity creation, validation, soft delete |
| `TransactionEntityTests` | 6 | Total amount computation, credit flag |
| `CreditEntityTests` | 8 | Interest calculation (10%), status transitions |
| `PaymentEntityTests` | 6 | Balance tracking, overpayment prevention |
| `PriceHistoryEntityTests` | 5 | Effective date, price validation |
| `DtoValidatorTests` | 12 | FluentValidation rules for all request DTOs |
| `SellerServiceTests` | 9 | CRUD operations with Moq |
| `CreditServiceTests` | 6 | Credit creation, interest computation |
| `PaymentServiceTests` | 6 | Payment recording, balance/status updates |
| `PriceHistoryServiceTests` | 4 | Price setting, current price retrieval |
| `InventoryServiceTests` | 4 | Daily/monthly aggregation |

### 8.2 Backend Integration Tests — 39 tests (`WebApplicationFactory + InMemory EF Core`)

| Test File | Tests | Coverage |
|-----------|-------|----------|
| `AuthApiTests` | 5 | Login, invalid credentials, auth check, protected endpoints |
| `SellersApiTests` | 5 | Full CRUD cycle via HTTP |
| `TransactionsApiTests` | 4 | Create, create with credit, pagination, authorization |
| `CreditsApiTests` | 4 | Pagination, status filtering, creation via transaction |
| `PaymentsApiTests` | 3 | Record payment, get by credit, authorization |
| `PriceHistoryApiTests` | 4 | Set price, get current, pagination, authorization |
| `InventoryApiTests` | 3 | Daily/monthly summaries, authorization |
| `UsersApiTests` | 5 | CRUD, role verification, authorization |
| `ReportsApiTests` | 6 | PDF/Excel for all 3 report types, date range, authorization |

### 8.3 Frontend Tests — 17 tests (`Vitest + React Testing Library + jsdom`)

| Test File | Tests | Coverage |
|-----------|-------|----------|
| `LoginPage.test.tsx` | 4 | Form rendering, password input type, branding |
| `ProtectedRoute.test.tsx` | 4 | Auth redirect, role-based access (admin/cashier) |
| `AuthContext.test.tsx` | 6 | Default state, localStorage hydration, login/logout, role check |
| `App.test.tsx` | 3 | Route rendering, auth gating, dashboard access |

### 8.4 Manual Testing Checklist

- [x] Create seller → verify in list
- [x] Set price → create transaction → verify TotalAmount = Weight × Price
- [x] Sign transaction via draw pad → verify signature stored and viewable
- [x] Mark transaction as utang → verify 10% interest auto-computed
- [x] Record partial payment → verify balance updated, status = Partial
- [x] Record final payment → verify status = Paid, balance = 0
- [x] Check inventory daily total matches transaction sum for that day
- [x] Export PDF report → verify formatting and data accuracy
- [x] Login as Cashier → verify cannot access Admin pages
- [x] Test 5 failed logins → verify account lockout

---

## 9. Deployment & Operations

### 9.1 Build & Deploy

1. **Backend**: `dotnet publish -c Release -o ./publish`
2. **Frontend**: `npm run build` → copy `dist/` contents to `publish/wwwroot/`
3. **Run**: Host via IIS on Windows Server or run as a Windows Service using `sc.exe` or NSSM
4. Accessible on local network via `http://<server-ip>:5000`

### 9.2 Configuration (`appsettings.json`)

```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Data Source=<path>/copralogbook.db"
  },
  "Jwt": {
    "Secret": "<256-bit secret key — NOT in source control>",
    "AccessTokenExpiryMinutes": 15,
    "RefreshTokenExpiryDays": 7
  },
  "FileStorage": {
    "SignaturePath": "<absolute path for signature files>"
  },
  "Logging": {
    "LogFilePath": "<path for Serilog log files>"
  }
}
```

### 9.3 Backup Strategy

- **SQLite DB file**: scheduled daily backup (Windows Task Scheduler → copy `.db` file to backup folder)
- **Signature files**: included in backup
- **Retention**: keep 30 days of backups

### 9.4 Maintenance

- Log rotation: Serilog configured for 30-day rolling file retention
- SQLite VACUUM: run weekly via scheduled task to reclaim space from soft-deleted records

---

## 10. Development Phases

### Phase 1 — Foundation ✅ COMPLETE
- [x] Solution setup with Clean Architecture projects (.slnx format)
- [x] Domain entities (8 entities), base classes, enums (UserRole, CreditStatus)
- [x] EF Core DbContext, migrations, SQLite setup
- [x] Audit trail interceptor, soft delete interceptor
- [x] Auth system: JWT tokens (15-min access + 7-day refresh), login/refresh/logout
- [x] Global exception handler middleware
- [x] Database seeder (admin/cashier accounts + 5 sample sellers + initial price)

### Phase 2 — Core CRUD ✅ COMPLETE
- [x] Seller CRUD (API + React page with search and stat cards)
- [x] PriceHistory CRUD (API + React page with stat cards)
- [x] Transaction CRUD with auto TotalAmount computation
- [x] Signature capture component (canvas draw + base64 upload)
- [x] React app shell: dark sidebar layout, routing, AuthContext, protected routes

### Phase 3 — Credit & Payment System ✅ COMPLETE
- [x] Credit creation with auto 10% interest
- [x] Payment recording with balance computation
- [x] Credit status auto-update (Unpaid → Partial → Paid)
- [x] Credits page with status badges, payment timeline, and CSV export
- [x] Payment modal with balance validation

### Phase 4 — Inventory & Dashboard ✅ COMPLETE
- [x] Inventory aggregation service (daily/weekly/monthly)
- [x] Inventory page with daily/weekly/monthly/all-time summary cards
- [x] Dashboard with KPI stat cards, today's summary, recent transactions, unpaid credits

### Phase 5 — Reports & Polish ✅ COMPLETE
- [x] Reports page with download buttons (PDF/Excel per report type)
- [x] CSV export utility for transactions and credits (client-side)
- [x] User management page (Admin): create, lock/unlock, delete
- [x] Date range and seller filtering on Transactions
- [x] Modern UI overhaul: glassmorphism login, dark gradient sidebar, Inter font, gradient cards, card hover animations, page transitions
- [x] README.md documentation
- [x] Server-side PDF generation (QuestPDF v2026.2.1 — Community License)
- [x] Server-side Excel export (ClosedXML v0.105.0)
- [x] ReportsController: `/api/reports/{type}?format=pdf|xlsx&from=&to=`
- [x] 3 report types: Transactions, Credits, Inventory (with optional date range filtering)

### Phase 6 — Testing & Quality Assurance ✅ COMPLETE
- [x] **Unit Tests** — 78 tests across 10+ files (xUnit + Moq)
  - Domain entities: Seller, Transaction, Credit, Payment, PriceHistory
  - DTOs & Validators: FluentValidation rules for all request types (incl. sack entries)
  - Services: SellerService, CreditService, PaymentService, PriceHistoryService, InventoryService, TransactionService
- [x] **Integration Tests** — 39 tests across 10 files (WebApplicationFactory + InMemory EF Core)
  - Auth: login, refresh, protected endpoints, invalid credentials
  - Sellers: full CRUD cycle
  - Transactions: create, create with credit, pagination, authorization
  - Credits: pagination, status filtering, creation via transaction
  - Payments: record payment, get by credit, authorization
  - Price History: set price, get current, pagination
  - Inventory: daily/monthly summaries
  - Users: CRUD, role verification
  - Reports: PDF/Excel generation for all report types
- [x] **Frontend Tests** — 17 tests across 4 files (Vitest + React Testing Library + jsdom)
  - LoginPage: form rendering, input types, branding
  - ProtectedRoute: auth redirects, role-based access
  - AuthContext: state management, login/logout, role checks
  - App: routing, auth-gated navigation
- [x] **Total: 134 tests — all passing**
- [x] TypeScript build: zero errors
- [x] .NET build: zero errors, zero warnings

---

## 11. Key Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Architecture | Clean Architecture (4 layers) | Separation of concerns, testable, maintainable |
| Database | SQLite | Zero-config, lightweight, ideal for single-site small business |
| Auth | JWT with refresh tokens | Secure SPA pattern, no server-side sessions needed |
| Token storage | Access in memory, refresh in HttpOnly cookie | Prevents XSS token theft |
| IDs | GUIDs | Prevent enumeration attacks, safe in distributed scenarios |
| Deletion | Soft delete | Audit trail, data recovery, referential integrity |
| Interest computation | Tiered: 0% grace (≤1mo), 10% (2–8mo), 20% (>8mo), stored in Credit record | Transparent, auditable, matches business rule |
| Inventory totals | Computed on-the-fly via queries | Always accurate, no stale data |
| Transaction TotalAmount | Stored (not computed) | Historical accuracy — price may change after transaction |
| Weighing System | Sack-based entry with auto tare deduction | Matches physical process (sacks weighed individually) |
| Net Payout | Computed: Total Revenue − Outstanding C.A. | Seller sees take-home amount at a glance |
| PDF library | QuestPDF | Free MIT license, fluent C# API, no external dependencies |
| Password hashing | BCrypt (work factor 12) | Industry standard, resistant to brute force |
| Frontend UI | Ant Design | Rich component library, good table/form support, professional look |
| Build tool | Vite 8 | Fast dev server with HMR, optimized production builds |
| Mapping | Manual (no AutoMapper) | Simpler, fewer dependencies, explicit control |
| Logging | Built-in .NET logging | Sufficient for initial deployment; Serilog available for future |
| Solution format | .slnx (XML) | Modern .NET solution format |
| CSS framework | Custom + Ant Design theme | Inter font, indigo (#6366f1) brand color, modern animations |
| Client-side export | Custom CSV utility | Lightweight, no server dependency for basic exports |

---

## 12. Implementation Notes

### Backend API Response Pattern
All list endpoints return `PagedResponse<T>` with shape:
```json
{ "items": [...], "totalCount": 100, "page": 1, "pageSize": 20, "totalPages": 5 }
```
The frontend uses an `unwrapPaged<T>()` helper in `endpoints.ts` to extract `.items` from paginated responses, returning clean `T[]` arrays to page components.

### Default Credentials (Seeded)
| Role | Username | Password |
|------|----------|----------|
| Admin | `admin` | `Admin123!` |
| Cashier | `cashier` | `Cashier123!` |

### Ports
- Backend API: `http://localhost:5000`
- Frontend dev server: `http://localhost:5173` (proxied to backend)

---

*End of Development Plan*
