# 🥥 Copra Buy-and-Sell Digital Logbook

A full-stack digital logbook system for managing copra (dried coconut meat) buying and selling operations. Built with a modern tech stack featuring a .NET 10 Web API backend and a React + TypeScript frontend with Ant Design UI.

---

## Features

### Core Business Features

- **Seller Management** — Register, update, search, and delete copra sellers with contact information, seller types (Seller/Koprasero), logbook page numbers, area names, and parent koprasero hierarchies
- **Sack-Based Weighing** — Dynamic sack entry rows (sacks × weight), automatic tare deduction (0.3 kg/sack for multi-sack, 0.5 kg for single), gross-to-net weight calculation
- **Transaction Recording** — Log purchases with sack-based weight entry, auto price calculation, and optional credit/C.A. tracking
- **Purchase Receipts** — Print-ready receipts with sack breakdown, tare deduction, net weight, total amount, seller C.A. balance, and net payout
- **Digital Signatures** — Capture seller e-signatures on transactions via canvas drawing or image upload
- **Credit / C.A. System** — Tiered interest: 0% grace (≤1 month), 10% (months 2–8), 20% (>8 months). Track payment history with running balance. Standalone financing loans supported
- **Seller Profiles** — Comprehensive profiles with stats (Total Weight, Total Revenue, Total C.A., Net Payout), purchase history, credits/loans with totals row, and member management for Koprasero sellers
- **Price History** — Set and track copra buying prices over time; new transactions auto-use the current effective price
- **Inventory Summary** — View daily, weekly, monthly, and all-time weight and revenue summaries
- **User Management** — Admin/Cashier role-based access control; lock/unlock user accounts; profile pictures

### Additional Features

- **CSV Export** — Export transactions and credits data to CSV files for record-keeping
- **Date Range Filtering** — Filter transactions by date range and seller
- **Dashboard Analytics** — KPI cards showing registered sellers, total transactions, current price, unpaid credits, today's weight/revenue
- **Report Downloads** — Generate PDF and Excel reports for transactions, credits, and inventory via QuestPDF and ClosedXML
- **Database Backup** — One-click backup download from the dashboard
- **Standalone Executable** — Self-contained Windows .exe with embedded frontend (offline-capable)
- **JWT Authentication** — Secure API with access tokens (15-minute expiry) and HttpOnly refresh token cookies
- **Responsive Design** — Modern glassmorphism-inspired UI that works on desktop and tablet
- **Comprehensive Tests** — 134 automated tests (78 unit + 39 integration + 17 frontend)

---

## Tech Stack

### Backend

![C#](https://img.shields.io/badge/C%23-512BD4?style=for-the-badge&logo=csharp&logoColor=white)
![.NET](https://img.shields.io/badge/.NET_10-512BD4?style=for-the-badge&logo=dotnet&logoColor=white)
![ASP.NET Core](https://img.shields.io/badge/ASP.NET_Core-512BD4?style=for-the-badge&logo=dotnet&logoColor=white)
![Entity Framework Core](https://img.shields.io/badge/EF_Core-512BD4?style=for-the-badge&logo=dotnet&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white)
![JWT](https://img.shields.io/badge/JWT-000000?style=for-the-badge&logo=jsonwebtokens&logoColor=white)

| Technology | Purpose |
| --- | --- |
| **C# / .NET 10** | Primary language & runtime |
| **ASP.NET Core 10** | REST API controllers, middleware, authentication |
| **Entity Framework Core** | ORM / database access |
| **SQLite** | Lightweight embedded database |
| **BCrypt.Net** | Password hashing |
| **FluentValidation** | Request validation |
| **Clean Architecture** | Domain → Application → Infrastructure → API layers |

### Frontend

![React](https://img.shields.io/badge/React_19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript_5.9-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite_8-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Ant Design](https://img.shields.io/badge/Ant_Design_6-0170FE?style=for-the-badge&logo=antdesign&logoColor=white)
![React Router](https://img.shields.io/badge/React_Router-CA4245?style=for-the-badge&logo=reactrouter&logoColor=white)
![Axios](https://img.shields.io/badge/Axios-5A29E4?style=for-the-badge&logo=axios&logoColor=white)

| Technology | Purpose |
| --- | --- |
| **React 19** | UI library |
| **TypeScript 5.9** | Type-safe JavaScript |
| **Vite 8** | Fast build tool and dev server |
| **Ant Design 6 (antd)** | UI component library |
| **Axios** | HTTP client with JWT interceptors |
| **React Router v7** | Client-side routing |
| **dayjs** | Date formatting and manipulation |
| **react-signature-canvas** | Digital signature capture |

### Testing

![xUnit](https://img.shields.io/badge/xUnit-512BD4?style=for-the-badge&logo=dotnet&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)
![Testing Library](https://img.shields.io/badge/Testing_Library-E33332?style=for-the-badge&logo=testinglibrary&logoColor=white)

| Technology | Purpose |
| --- | --- |
| **xUnit** | Backend unit & integration test framework |
| **Moq** | Mocking for unit tests |
| **WebApplicationFactory** | Integration test host |
| **Vitest** | Frontend test runner |
| **React Testing Library** | Component test utilities |
| **jsdom** | Browser environment for frontend tests |

### Reporting

![QuestPDF](https://img.shields.io/badge/QuestPDF-512BD4?style=for-the-badge&logo=dotnet&logoColor=white)
![ClosedXML](https://img.shields.io/badge/ClosedXML-217346?style=for-the-badge&logo=microsoftexcel&logoColor=white)

| Technology | Purpose |
| --- | --- |
| **QuestPDF** v2026.2.1 | PDF report generation (Community License) |
| **ClosedXML** v0.105.0 | Excel (.xlsx) report generation |

---

## Project Structure

```text
Copra Buy-and-Sell Digital Logbook/
├── src/
│   ├── CopraLogbook.Domain/          # Entities, enums, exceptions
│   ├── CopraLogbook.Application/     # DTOs, service interfaces, validators
│   ├── CopraLogbook.Infrastructure/  # EF Core, services, migrations, seeder
│   └── CopraLogbook.API/             # Controllers, middleware, Program.cs
├── copra-buy-and-sell-digital-logbook-web/  # React frontend
│   └── src/
│       ├── components/               # Shared components (Layout, Signature)
│       ├── context/                  # Auth context provider
│       ├── pages/                    # Page components
│       │   ├── Dashboard/
│       │   ├── Login/
│       │   ├── Sellers/
│       │   ├── Transactions/
│       │   ├── Credits/
│       │   ├── PriceHistory/
│       │   ├── Inventory/
│       │   ├── Users/
│       │   └── Reports/
│       ├── services/                 # API client & endpoint definitions
│       ├── types/                    # TypeScript interfaces
│       └── utils/                    # Utilities (CSV export)
├── tests/                            # Test projects
│   ├── CopraLogbook.UnitTests/       # 78 unit tests (xUnit + Moq)
│   └── CopraLogbook.IntegrationTests/ # 39 integration tests
├── docs/                             # Documentation
├── CopraLogbook.slnx                 # .NET solution file
└── DEVELOPMENT_PLAN.md               # Detailed development plan
```

---

## Getting Started

### Prerequisites

- [.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0) (v10.0+)
- [Node.js](https://nodejs.org/) (v18+)
- npm (comes with Node.js)

### Backend Setup

```bash
# Navigate to API project
cd src/CopraLogbook.API

# Restore packages
dotnet restore

# Run migrations and start the API
dotnet run
```

The API will start on `http://localhost:5000`.

On first run, the database is automatically seeded with:

- **Admin account**: `admin` / `Admin@123`
- **Cashier account**: `cashier` / `Cashier@123`
- **Sample data**: 5 sellers, initial copra price of ₱25.50/kg

### Frontend Setup

```bash
# Navigate to frontend
cd copra-buy-and-sell-digital-logbook-web

# Install dependencies
npm install

# Start development server
npm run dev
```

The frontend will start on `http://localhost:5173` and proxy API requests to `http://localhost:5000`.

### Production Build

```bash
# Build frontend
cd copra-buy-and-sell-digital-logbook-web
npm run build
# Output: copra-buy-and-sell-digital-logbook-web/dist/
```

---

## API Endpoints

### Authentication

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/api/auth/login` | Login with username/password |
| POST | `/api/auth/refresh` | Refresh access token |
| POST | `/api/auth/logout` | Logout (clears refresh token) |

### Sellers

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/sellers` | List all sellers (paginated, searchable) |
| GET | `/api/sellers/{id}` | Get seller by ID |
| POST | `/api/sellers` | Create a new seller |
| PUT | `/api/sellers/{id}` | Update a seller |
| DELETE | `/api/sellers/{id}` | Delete a seller |

### Transactions

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/transactions` | List all transactions (paginated) |
| GET | `/api/transactions/{id}` | Get transaction by ID |
| POST | `/api/transactions` | Create a new transaction |
| POST | `/api/transactions/{id}/signature` | Upload signature (file) |
| POST | `/api/transactions/{id}/signature/base64` | Upload signature (base64) |

### Credits

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/credits` | List all credits (filter by status) |
| GET | `/api/credits/{id}` | Get credit by ID |
| POST | `/api/credits` | Create a credit |

### Payments

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/payments/by-credit/{creditId}` | Get payments for a credit |
| POST | `/api/payments` | Record a payment |

### Price History

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/pricehistory` | Get all price history entries |
| GET | `/api/pricehistory/current` | Get current effective price |
| POST | `/api/pricehistory` | Set a new price |

### Inventory

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/inventory/summary` | Get inventory summary (by period) |

### Users (Admin only)

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/users` | List all users |
| POST | `/api/users` | Create a new user |
| PATCH | `/api/users/{id}/toggle-lock` | Toggle user lock status |
| DELETE | `/api/users/{id}` | Delete a user |

### Reports (Admin only)

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/reports/transactions?format=pdf\|xlsx&from=&to=` | Transaction report |
| GET | `/api/reports/credits?format=pdf\|xlsx&from=&to=` | Credit report |
| GET | `/api/reports/inventory?format=pdf\|xlsx&from=&to=` | Inventory report |

---

## Security

- **JWT Authentication** — HMAC-SHA256 signed tokens, 15-minute access token expiry, 1-minute clock skew
- **Refresh Tokens** — 7-day HttpOnly + Secure + SameSite=Strict cookies, server-side revocation support
- **Password Security** — BCrypt hashing, minimum 8 chars, requires uppercase + lowercase + digit + special character
- **Rate Limiting** — IP-based fixed-window rate limiting on auth endpoints (10 requests/minute)
- **Account Lockout** — 5 failed login attempts triggers 15-minute lockout
- **Role-Based Access** — Admin and Cashier roles with granular endpoint authorization
- **Input Validation** — FluentValidation on all request DTOs with auto-validation
- **File Upload Limits** — 2MB for signatures, 5MB for profile pictures; extension whitelist enforced
- **Security Headers** — X-Content-Type-Options: nosniff, X-Frame-Options: DENY, Referrer-Policy
- **CORS** — Specific origin whitelist with credentials support (no wildcards)
- **Soft Delete** — Global EF Core query filter prevents access to deleted records
- **GUID IDs** — All entity IDs use GUIDs to prevent enumeration attacks
- **Audit Trail** — Auto-fills CreatedAt, UpdatedAt, CreatedBy, UpdatedBy on all entities
- **Session Storage** — Access token stored in sessionStorage (cleared on tab close), not localStorage
- **Exception Handling** — Global middleware returns generic error messages; stack traces never exposed
- **Parameterized Queries** — Entity Framework Core prevents SQL injection

---

## Test Suite

134 tests total — all passing

| Suite | Tests | Framework |
| --- | --- | --- |
| Backend Unit Tests | 78 | xUnit + Moq |
| Backend Integration Tests | 39 | WebApplicationFactory + InMemory EF Core |
| Frontend Tests | 17 | Vitest + React Testing Library |

```bash
# Run backend tests
cd src
dotnet test ../CopraLogbook.slnx

# Run frontend tests
cd copra-buy-and-sell-digital-logbook-web
npm test
```

---

## Default Credentials

| Role | Username | Password |
| --- | --- | --- |
| Admin | `admin` | `Admin@123` |
| Cashier | `cashier` | `Cashier@123` |

---

## Business Logic

- **Sack-Based Weighing**: Purchases use dynamic sack entry rows. Tare deduction: 0.3 kg/sack (multi-sack) or 0.5 kg (single sack). `Net Weight = Gross Weight − Tare`
- **Transaction Pricing**: Automatically uses the latest effective copra price per kilogram. `Total = Net Weight × Price/kg`
- **Credit Interest (Tiered)**: Grace period ≤1 month (0%), months 2–8 (10%), >8 months (20% of original amount)
- **Payment Tracking**: Each payment reduces the balance; status auto-updates from Unpaid → Partial → Paid. Full or partial payment supported
- **Net Payout**: Seller profile shows `Net Payout = Total Revenue − Outstanding C.A.` for at-a-glance financial summary
- **Purchase Receipts**: Printable receipts include sack entries, tare deduction, total amount, seller's C.A. balance, and net payout
- **Digital Signatures**: Sellers can sign via canvas drawing or image upload; signatures stored as images on the server
- **Koprasero Hierarchy**: Sellers can be grouped under Koprasero (agent) sellers with transfer capability

---

## Screenshots

> *Login Page* — Modern glassmorphism login with gradient background  
> *Dashboard* — KPI cards, recent transactions, unpaid credits overview  
> *Transactions* — Full transaction list with date range filters and CSV export  
> *Credits* — Credit tracking with payment timeline and summary stats  
> *Price History* — Price tracking with trend indicators  
> *Inventory* — Daily/Weekly/Monthly/All-Time summaries  

---

## License

This project is for educational and personal use.
