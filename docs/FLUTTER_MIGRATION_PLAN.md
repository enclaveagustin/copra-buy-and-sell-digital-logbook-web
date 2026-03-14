# Flutter Tablet App — Migration & Online Sync Plan

> **Project:** Copra Buy-and-Sell Digital Logbook  
> **Target:** Flutter tablet app (Android/iPad) with online synchronization  
> **Source:** React 19 + .NET 10 Web API (current)  
> **Date:** March 12, 2026  

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Architecture Overview](#2-architecture-overview)
3. [What Gets Reused vs Rewritten](#3-what-gets-reused-vs-rewritten)
4. [Flutter Project Structure](#4-flutter-project-structure)
5. [Data Models (Dart Equivalents)](#5-data-models-dart-equivalents)
6. [API Client Layer](#6-api-client-layer)
7. [Screen-by-Screen Migration Map](#7-screen-by-screen-migration-map)
8. [Online Synchronization Design](#8-online-synchronization-design)
9. [Offline-First Local Database](#9-offline-first-local-database)
10. [Authentication Flow (Mobile)](#10-authentication-flow-mobile)
11. [Flutter Package Dependencies](#11-flutter-package-dependencies)
12. [Backend Changes Required](#12-backend-changes-required)
13. [Phase-by-Phase Implementation Plan](#13-phase-by-phase-implementation-plan)
14. [Effort Estimation](#14-effort-estimation)
15. [Risk & Considerations](#15-risk--considerations)

---

## 1. Executive Summary

### What We're Building
A **Flutter tablet application** that mirrors all functionality of the existing React web app, with the added capability of **offline-first operation** and **online synchronization** when an internet connection is available.

### Scale of Changes

| Layer | Action | Estimated Lines |
|-------|--------|-----------------|
| **Flutter App (NEW)** | Ground-up build | ~7,000–9,000 lines of Dart |
| **Backend API (.NET)** | Extend (sync endpoints, timestamps) | ~1,500–2,500 lines of C# |
| **Existing Web App** | No changes required | 0 |

### Current Codebase Being Ported

| Component | Count |
|-----------|-------|
| API Endpoints | 40 across 10 controllers |
| Domain Entities | 8 entities, 3 enums |
| DTOs | 24 records |
| Service Interfaces | 9 interfaces, 37 methods |
| Frontend Pages | 10 pages, 3,759 lines |
| Frontend Components | 3 components (Layout, Auth, Signature) |
| Frontend Services | 2 files (api.ts, endpoints.ts) |

---

## 2. Architecture Overview

### Current Architecture (Web)
```
┌──────────────────┐       HTTP/REST        ┌──────────────────────┐
│  React 19 SPA    │◄─────────────────────►  │  .NET 10 Web API     │
│  (Browser)       │   JWT Auth              │  EF Core + SQLite    │
│  Ant Design UI   │                         │  Clean Architecture  │
└──────────────────┘                         └──────────────────────┘
```

### Target Architecture (Tablet + Sync)
```
┌───────────────────────┐
│  Flutter Tablet App   │
│  ┌─────────────────┐  │       HTTP/REST         ┌──────────────────────┐
│  │  UI (Screens)   │  │◄──────────────────────►  │  .NET 10 Web API     │
│  ├─────────────────┤  │   JWT Auth               │  EF Core + SQLite    │
│  │  BLoC / State   │  │                          │  + Sync Endpoints    │
│  ├─────────────────┤  │   ┌─ Online: API ──┐     └──────────────────────┘
│  │  Repository     │──┤───┤               │
│  ├─────────────────┤  │   └─ Offline: DB ──┘
│  │  Local SQLite   │  │
│  │  (drift/sqflite)│  │
│  └─────────────────┘  │
└───────────────────────┘
```

### Key Design Decisions
- **Offline-first**: App works fully offline with local SQLite; syncs when online
- **Same backend**: The .NET API is shared between web and tablet apps
- **BLoC pattern**: For state management (scalable, testable)
- **Repository pattern**: Abstracts data source (local DB vs remote API)
- **Material Design 3**: Replaces Ant Design (no Flutter equivalent)

---

## 3. What Gets Reused vs Rewritten

### ✅ Reused (Backend — ~80%)
| Component | Notes |
|-----------|-------|
| All 40 API endpoints | Flutter calls the same REST API |
| All 8 domain entities | Same database schema |
| All 9 service implementations | Business logic stays server-side |
| JWT authentication flow | Same tokens, different storage |
| Report generation (PDF/XLSX) | Server-generated, downloaded on tablet |
| Database (SQLite via EF Core) | Unchanged |

### 🔄 Extended (Backend — new code)
| Component | Notes |
|-----------|-------|
| Sync endpoints | New `POST /api/sync/push`, `GET /api/sync/pull` |
| `LastModifiedAt` timestamps | Added to all entities for delta sync |
| Conflict resolution logic | Server-side merge strategy |
| Sync metadata table | Track client sync cursors |

### ❌ Rewritten (Frontend — 100% new)
| Component | React (Current) | Flutter (New) |
|-----------|----------------|--------------|
| UI Framework | Ant Design v6 | Material Design 3 |
| Language | TypeScript | Dart |
| State Management | React hooks + Context | BLoC / Cubit |
| HTTP Client | Axios | Dio |
| Date Handling | dayjs | intl + DateTime |
| Routing | React Router v7 | GoRouter |
| Signature Capture | react-signature-canvas | hand_signature |
| Charts/Stats | Ant Design Statistic | fl_chart |
| Forms | Ant Design Form | Flutter Form + TextFormField |
| Tables | Ant Design Table | DataTable / PaginatedDataTable |
| Local Storage | N/A (web) | drift (SQLite) |

---

## 4. Flutter Project Structure

```
copra_logbook_app/
├── android/                          # Android-specific
├── ios/                              # iOS-specific (iPad)
├── lib/
│   ├── main.dart                     # App entry point
│   ├── app.dart                      # MaterialApp, theme, routing
│   │
│   ├── core/
│   │   ├── constants/
│   │   │   ├── api_constants.dart    # Base URL, endpoints
│   │   │   ├── app_constants.dart    # Date format, app name
│   │   │   └── theme_constants.dart  # Colors (#6366f1 indigo)
│   │   ├── errors/
│   │   │   ├── exceptions.dart       # BusinessRuleException, etc.
│   │   │   └── failures.dart         # Failure classes
│   │   ├── network/
│   │   │   ├── api_client.dart       # Dio setup, interceptors
│   │   │   ├── auth_interceptor.dart  # JWT token attachment
│   │   │   └── connectivity.dart     # Online/offline detection
│   │   └── utils/
│   │       ├── date_utils.dart       # MM/DD/YY formatting
│   │       ├── currency_utils.dart   # ₱ formatting
│   │       └── validators.dart       # Form validators
│   │
│   ├── data/
│   │   ├── models/                   # Dart data classes (from DTOs)
│   │   │   ├── seller_model.dart
│   │   │   ├── transaction_model.dart
│   │   │   ├── credit_model.dart
│   │   │   ├── payment_model.dart
│   │   │   ├── price_history_model.dart
│   │   │   ├── user_model.dart
│   │   │   ├── inventory_model.dart
│   │   │   ├── auth_model.dart
│   │   │   └── paged_response.dart
│   │   ├── datasources/
│   │   │   ├── remote/              # API calls (Dio)
│   │   │   │   ├── auth_remote.dart
│   │   │   │   ├── sellers_remote.dart
│   │   │   │   ├── transactions_remote.dart
│   │   │   │   ├── credits_remote.dart
│   │   │   │   ├── payments_remote.dart
│   │   │   │   ├── price_history_remote.dart
│   │   │   │   ├── inventory_remote.dart
│   │   │   │   ├── users_remote.dart
│   │   │   │   ├── reports_remote.dart
│   │   │   │   └── sync_remote.dart
│   │   │   └── local/               # Local SQLite (drift)
│   │   │       ├── database.dart
│   │   │       ├── database.g.dart   # Generated
│   │   │       ├── sellers_local.dart
│   │   │       ├── transactions_local.dart
│   │   │       ├── credits_local.dart
│   │   │       ├── payments_local.dart
│   │   │       └── price_history_local.dart
│   │   └── repositories/            # Repository implementations
│   │       ├── auth_repository.dart
│   │       ├── seller_repository.dart
│   │       ├── transaction_repository.dart
│   │       ├── credit_repository.dart
│   │       ├── payment_repository.dart
│   │       ├── price_history_repository.dart
│   │       ├── inventory_repository.dart
│   │       ├── user_repository.dart
│   │       ├── report_repository.dart
│   │       └── sync_repository.dart
│   │
│   ├── domain/
│   │   ├── entities/                 # Pure business entities
│   │   │   ├── seller.dart
│   │   │   ├── transaction.dart
│   │   │   ├── credit.dart
│   │   │   ├── payment.dart
│   │   │   ├── price_history.dart
│   │   │   ├── user.dart
│   │   │   └── enums.dart            # UserRole, SellerType, CreditStatus
│   │   └── repositories/            # Abstract repository interfaces
│   │       ├── i_auth_repository.dart
│   │       ├── i_seller_repository.dart
│   │       ├── i_transaction_repository.dart
│   │       ├── i_credit_repository.dart
│   │       ├── i_payment_repository.dart
│   │       ├── i_price_history_repository.dart
│   │       ├── i_inventory_repository.dart
│   │       ├── i_user_repository.dart
│   │       └── i_sync_repository.dart
│   │
│   ├── presentation/
│   │   ├── blocs/                    # BLoC state management
│   │   │   ├── auth/
│   │   │   │   ├── auth_bloc.dart
│   │   │   │   ├── auth_event.dart
│   │   │   │   └── auth_state.dart
│   │   │   ├── sellers/
│   │   │   │   ├── sellers_bloc.dart
│   │   │   │   ├── sellers_event.dart
│   │   │   │   └── sellers_state.dart
│   │   │   ├── transactions/
│   │   │   │   ├── transactions_bloc.dart
│   │   │   │   ├── transactions_event.dart
│   │   │   │   └── transactions_state.dart
│   │   │   ├── credits/
│   │   │   │   └── ... (bloc, event, state)
│   │   │   ├── payments/
│   │   │   │   └── ...
│   │   │   ├── price_history/
│   │   │   │   └── ...
│   │   │   ├── inventory/
│   │   │   │   └── ...
│   │   │   ├── users/
│   │   │   │   └── ...
│   │   │   └── sync/
│   │   │       ├── sync_bloc.dart
│   │   │       ├── sync_event.dart
│   │   │       └── sync_state.dart
│   │   ├── screens/                  # UI Screens (pages)
│   │   │   ├── login/
│   │   │   │   └── login_screen.dart
│   │   │   ├── dashboard/
│   │   │   │   └── dashboard_screen.dart
│   │   │   ├── sellers/
│   │   │   │   ├── sellers_screen.dart
│   │   │   │   └── seller_profile_screen.dart
│   │   │   ├── transactions/
│   │   │   │   └── transactions_screen.dart   # "Purchases"
│   │   │   ├── credits/
│   │   │   │   └── credits_screen.dart
│   │   │   ├── price_history/
│   │   │   │   └── price_history_screen.dart
│   │   │   ├── inventory/
│   │   │   │   └── inventory_screen.dart
│   │   │   ├── users/
│   │   │   │   └── users_screen.dart
│   │   │   └── reports/
│   │   │       └── reports_screen.dart
│   │   └── widgets/                  # Reusable widgets
│   │       ├── app_scaffold.dart     # Tablet layout with sidebar
│   │       ├── stat_card.dart        # KPI cards
│   │       ├── data_table_widget.dart # Paginated table
│   │       ├── signature_pad.dart    # Signature capture
│   │       ├── search_field.dart
│   │       ├── date_picker_field.dart # MM/DD/YY format
│   │       ├── currency_text.dart    # ₱ formatted text
│   │       ├── status_tag.dart       # Colored status badges
│   │       ├── sync_indicator.dart   # Online/offline indicator
│   │       └── empty_state.dart
│   │
│   └── di/
│       └── injection.dart            # GetIt dependency injection
│
├── test/                             # Unit & widget tests
│   ├── data/
│   ├── domain/
│   ├── presentation/
│   └── ...
│
├── pubspec.yaml                      # Dependencies
├── analysis_options.yaml
└── README.md
```

**Estimated file count: ~120–140 Dart files**

---

## 5. Data Models (Dart Equivalents)

### Enums
```dart
enum UserRole { admin, cashier }
enum SellerType { seller, koprasero }
enum CreditStatus { unpaid, partial, paid }
```

### Seller Model
```dart
class Seller {
  final String id;
  final String fullName;
  final String? address;
  final String? contactNumber;
  final SellerType type;
  final String? logbookPageNumber;
  final String? areaName;
  final String? parentSellerId;
  final String? parentSellerName;
  final String? signaturePath;
  final DateTime createdAt;
}
```

### Transaction Model
```dart
class Transaction {
  final String id;
  final String sellerId;
  final String sellerName;
  final DateTime date;
  final double weightKg;          // Net weight
  final double pricePerKg;
  final double totalAmount;
  final bool hasCredit;
  final String? signaturePath;
  final String? notes;
  final int numberOfSacks;
  final double grossWeightKg;
  final double tareWeight;
  final List<SackEntry>? sackEntries;
  final DateTime createdAt;
}

class SackEntry {
  final int sacks;
  final double weightKg;
}
```

### Credit Model
```dart
class Credit {
  final String id;
  final String sellerId;
  final String? transactionId;
  final String sellerName;
  final DateTime dateIssued;
  final double amountBorrowed;
  final double interestRate;
  final double interestAmount;
  final double totalWithInterest;
  final CreditStatus status;
  final String? remarks;
  final bool isFinancing;
  final double totalPaid;
  final double balanceRemaining;
  final DateTime createdAt;
  final double interest10Pct;
  final double interest20Pct;
  final int monthsElapsed;
}
```

### Payment Model
```dart
class Payment {
  final String id;
  final String creditId;
  final DateTime paymentDate;
  final double amountPaid;
  final double balanceRemaining;
  final DateTime createdAt;
}
```

### PriceHistory Model
```dart
class PriceHistory {
  final String id;
  final DateTime effectiveDate;
  final double pricePerKg;
  final String? notes;
  final DateTime createdAt;
}
```

### User Model
```dart
class User {
  final String id;
  final String username;
  final String fullName;
  final UserRole role;
  final bool isLocked;
  final String? profilePicturePath;
  final DateTime createdAt;
}
```

### InventorySummary Model
```dart
class InventorySummary {
  final DateTime date;
  final double totalWeightKg;
  final double totalAmount;
  final int transactionCount;
}
```

### SellerProfile Model
```dart
class SellerProfile extends Seller {
  final List<Transaction> transactions;
  final List<Credit> credits;
  final List<SellerMember> members;
  final double totalWeightSold;
  final double totalAmountEarned;
  final double totalBorrowed;
  final double totalPaid;
  final double outstandingBalance;
}
```

### SellerMember Model
```dart
class SellerMember {
  final String id;
  final String fullName;
  final String? address;
  final String? contactNumber;
  final String type;
  final String? logbookPageNumber;
  final String? areaName;
  final double outstandingBalance;
  final DateTime createdAt;
}
```

### Auth Models
```dart
class LoginRequest { final String username; final String password; }
class LoginResponse { final String accessToken; final String fullName; final String role; }
class AuthUser { final String accessToken; final String fullName; final String role; }
```

### Request Models (Create/Update)
```dart
class CreateSellerRequest { ... }      // fullName, address?, contactNumber?, type?, logbookPageNumber?, areaName?, parentSellerId?
class UpdateSellerRequest { ... }      // fullName, address?, contactNumber?, type, logbookPageNumber?, areaName?, parentSellerId?
class CreateTransactionRequest { ... } // sellerId, date, sackEntries[{sacks, weightKg}], hasCredit, creditAmount?, notes?
class UpdateTransactionRequest { ... } // date, notes?
class CreateCreditRequest { ... }      // sellerId, transactionId?, dateIssued, amountBorrowed, remarks?, isFinancing?
class CreateFinancingRequest { ... }   // sellerId, dateIssued, amountBorrowed, remarks?
class UpdateCreditRequest { ... }      // dateIssued, amountBorrowed, remarks?
class CreatePaymentRequest { ... }     // creditId, paymentDate, amountPaid
class SetPriceRequest { ... }          // effectiveDate, pricePerKg, notes?
class CreateUserRequest { ... }        // username, password, fullName, role
class TransferMemberRequest { ... }    // memberSellerId, newParentSellerId
```

### Pagination
```dart
class PagedResponse<T> {
  final List<T> items;
  final int totalCount;
  final int page;
  final int pageSize;
  int get totalPages => (totalCount / pageSize).ceil();
}
```

**Total: ~25 model classes (each with `fromJson`, `toJson`, `copyWith`)**

---

## 6. API Client Layer

### Endpoint Map (40 endpoints to implement)

#### Auth (3 endpoints)
| Method | Endpoint | Dart Method |
|--------|----------|-------------|
| `POST` | `/api/auth/login` | `login(LoginRequest)` |
| `POST` | `/api/auth/refresh` | `refreshToken(String)` |
| `POST` | `/api/auth/logout` | `logout()` |

#### Sellers (11 endpoints)
| Method | Endpoint | Dart Method |
|--------|----------|-------------|
| `GET` | `/api/sellers` | `getAll({page, pageSize, search, type})` |
| `GET` | `/api/sellers/{id}` | `getById(String id)` |
| `GET` | `/api/sellers/{id}/profile` | `getProfile(String id)` |
| `GET` | `/api/sellers/check-duplicate` | `checkDuplicate(String name, {excludeId})` |
| `POST` | `/api/sellers` | `create(CreateSellerRequest)` |
| `PUT` | `/api/sellers/{id}` | `update(String id, UpdateSellerRequest)` |
| `POST` | `/api/sellers/transfer-member` | `transferMember(TransferMemberRequest)` |
| `DELETE` | `/api/sellers/{id}` | `delete(String id)` |
| `POST` | `/api/sellers/{id}/signature` | `uploadSignature(String id, File)` |
| `POST` | `/api/sellers/{id}/signature/base64` | `uploadSignatureBase64(String id, String)` |
| `GET` | `/api/sellers/{id}/signature` | `getSignatureUrl(String id)` |

#### Transactions (7 endpoints)
| Method | Endpoint | Dart Method |
|--------|----------|-------------|
| `GET` | `/api/transactions` | `getAll({page, pageSize, search, sellerId, fromDate, toDate})` |
| `GET` | `/api/transactions/{id}` | `getById(String id)` |
| `POST` | `/api/transactions` | `create(CreateTransactionRequest)` |
| `PUT` | `/api/transactions/{id}` | `update(String id, UpdateTransactionRequest)` |
| `POST` | `/api/transactions/{id}/signature` | `uploadSignature(String id, File)` |
| `POST` | `/api/transactions/{id}/signature/base64` | `uploadSignatureBase64(String id, String)` |
| `DELETE` | `/api/transactions/{id}` | `delete(String id)` |

#### Credits (6 endpoints)
| Method | Endpoint | Dart Method |
|--------|----------|-------------|
| `GET` | `/api/credits` | `getAll({page, pageSize, search, status, isFinancing})` |
| `GET` | `/api/credits/{id}` | `getById(String id)` |
| `GET` | `/api/credits/by-seller/{sellerId}` | `getBySeller(String sellerId, {page, pageSize})` |
| `POST` | `/api/credits` | `create(CreateCreditRequest)` |
| `POST` | `/api/credits/financing` | `createFinancing(CreateFinancingRequest)` |
| `PUT` | `/api/credits/{id}` | `update(String id, UpdateCreditRequest)` |

#### Payments (2 endpoints)
| Method | Endpoint | Dart Method |
|--------|----------|-------------|
| `GET` | `/api/payments/by-credit/{creditId}` | `getByCreditId(String creditId, {page, pageSize})` |
| `POST` | `/api/payments` | `create(CreatePaymentRequest)` |

#### Price History (3 endpoints)
| Method | Endpoint | Dart Method |
|--------|----------|-------------|
| `GET` | `/api/pricehistory` | `getAll({page, pageSize})` |
| `GET` | `/api/pricehistory/current` | `getCurrent()` |
| `POST` | `/api/pricehistory` | `setPrice(SetPriceRequest)` |

#### Inventory (1 endpoint)
| Method | Endpoint | Dart Method |
|--------|----------|-------------|
| `GET` | `/api/inventory/summary` | `getSummary(String period, DateTime date)` |

#### Users (8 endpoints)
| Method | Endpoint | Dart Method |
|--------|----------|-------------|
| `GET` | `/api/users` | `getAll({page, pageSize, search})` |
| `GET` | `/api/users/{id}` | `getById(String id)` |
| `POST` | `/api/users` | `create(CreateUserRequest)` |
| `PUT` | `/api/users/{id}` | `update(String id, UpdateUserRequest)` |
| `DELETE` | `/api/users/{id}` | `delete(String id)` |
| `POST` | `/api/users/{id}/toggle-lock` | `toggleLock(String id)` |
| `POST` | `/api/users/{id}/profile-picture` | `uploadProfilePicture(String id, File)` |
| `GET` | `/api/users/{id}/profile-picture` | `getProfilePictureUrl(String id)` |

#### Reports (3 endpoints)
| Method | Endpoint | Dart Method |
|--------|----------|-------------|
| `GET` | `/api/reports/transactions` | `downloadTransactions(String format, {from, to})` |
| `GET` | `/api/reports/credits` | `downloadCredits(String format, {from, to})` |
| `GET` | `/api/reports/inventory` | `downloadInventory(String format, {from, to})` |

#### Backup (1 endpoint)
| Method | Endpoint | Dart Method |
|--------|----------|-------------|
| `GET` | `/api/backup/download` | `downloadBackup()` |

#### Sync — NEW (2+ endpoints)
| Method | Endpoint | Dart Method |
|--------|----------|-------------|
| `POST` | `/api/sync/push` | `pushChanges(SyncPayload)` |
| `GET` | `/api/sync/pull?since={timestamp}` | `pullChanges(DateTime since)` |

---

## 7. Screen-by-Screen Migration Map

### Screen 1: Login Screen
| Feature | React (Current) | Flutter (Target) |
|---------|----------------|-------------------|
| Login form | Ant Design Form, Input | TextFormField, ElevatedButton |
| Glassmorphism UI | CSS class | Container with BackdropFilter |
| Logo/branding | 🥥 emoji + text | Same, with Text widget |
| Token storage | Memory (context) | flutter_secure_storage |
| Auto-redirect | React Router Navigate | GoRouter redirect |
| **Lines:** | 85 → ~120 |

### Screen 2: Dashboard Screen
| Feature | React (Current) | Flutter (Target) |
|---------|----------------|-------------------|
| 4 KPI stat cards | Ant Design Statistic + Card | Custom StatCard widget |
| Today's summary cards | Gradient cards | Container with gradient decoration |
| Recent purchases table | Ant Design Table (5 rows) | DataTable |
| Unpaid credits table | Ant Design Table (5 rows) | DataTable |
| Quick price update modal | Ant Design Modal + Form | showDialog + AlertDialog |
| Backup download button | Axios blob download | Dio + open_file |
| Welcome message | Typography | Text widget |
| **Lines:** | 366 → ~450 |

### Screen 3: Sellers Screen
| Feature | React (Current) | Flutter (Target) |
|---------|----------------|-------------------|
| Paginated table | Ant Design Table | PaginatedDataTable |
| Search, type filter | Input + Select | TextField + DropdownButton |
| Add/Edit seller modal | Ant Design Modal + Form | showDialog + Form |
| Seller type (Seller/Koprasero) | Select | DropdownButtonFormField |
| Parent koprasero select | Select with search | Autocomplete/SearchableDropdown |
| Duplicate check warning | API call + Alert | API call + SnackBar |
| Delete confirmation | Modal.confirm | showDialog AlertDialog |
| Navigate to profile | useNavigate | GoRouter.push |
| **Lines:** | 324 → ~400 |

### Screen 4: Seller Profile Screen
| Feature | React (Current) | Flutter (Target) |
|---------|----------------|-------------------|
| Profile header card | Card + Row/Col | Card + Row |
| 4 stat cards | Total Weight, Total Revenue, Total C.A., Net Payout | Custom StatCard |
| Contact info descriptions | Ant Design Descriptions | ListTile / custom layout |
| 4 tabs (Purchases, Credits, Payments, Members) | Ant Design Tabs | TabBar + TabBarView |
| Purchases table | Ant Design Table | DataTable |
| Credits table with totals row | Table + summary (Total Due, Total Paid, Total Balance) + Pay/Edit buttons | DataTable + summary row + buttons |
| Payments tab (quick payment form) | Form + Select credit + amount + Pay Full | Form + Dropdown + ListView |
| Members table (Koprasero only) | Table + View/Transfer | DataTable + buttons |
| Add financing modal | Modal + Form | AlertDialog + Form |
| Payment modal (full/partial) | Modal + Form + history + Pay Full button | AlertDialog + Form + ListView |
| Edit credit modal | Modal + Form | AlertDialog + Form |
| E-signature modal (draw + upload) | react-signature-canvas + Upload | hand_signature + image_picker |
| Transfer member modal | Modal + Select | AlertDialog + Dropdown |
| **Lines:** | 855 → ~1,000 |

### Screen 5: Purchases (Transactions) Screen
| Feature | React (Current) | Flutter (Target) |
|---------|----------------|-------------------|
| Stats row (4 cards) | Ant Design Statistic | Custom StatCard |
| Date range filter | RangePicker | DateRangePickerDialog |
| Search bar | Input | TextField |
| Paginated table | Ant Design Table | PaginatedDataTable |
| New purchase modal | Modal + Form (seller select, date, dynamic sack rows, credit fields) | AlertDialog + Form |
| Seller C.A. balance card | After seller select, shows existing debt + total sales | Card widget after seller dropdown |
| Sack-based weight entry | Dynamic sack rows (sacks × weight), Add Row inherits sack count only | ListView.builder + Form |
| Fill Weights button | Copies first row's weight to all empty weight fields | Button with fill logic |
| Auto tare deduction | 0.3 kg/sack (multi), 0.5 kg (single) | Computed in real-time |
| Auto-create seller inline | Select dropdownRender | Autocomplete with "Add new" option |
| Edit purchase modal | Modal + Form (date, notes) | AlertDialog + Form |
| E-signature capture | react-signature-canvas | hand_signature |
| Print receipt | Business header, half-A4 layout, C.A. deduction, net payout | Custom receipt widget + printing |
| Delete confirmation | Modal.confirm | AlertDialog |
| CSV export | Client-side blob | CSV string + share/save |
| **Lines:** | 801 → ~950 |

### Screen 6: Credits/Utang Screen
| Feature | React (Current) | Flutter (Target) |
|---------|----------------|-------------------|
| 4 stat cards | Ant Design Statistic | Custom StatCard |
| 2 tabs (From Purchases, Financing) | Ant Design Tabs | TabBar + TabBarView |
| Status filter | Select | DropdownButton |
| Table with interest tooltip | Table + Tooltip | DataTable + Tooltip |
| Detail modal (credit info) | Modal + Descriptions + Timeline | AlertDialog + custom layout |
| Payment modal (+ pay full) | Modal + Form + Table | AlertDialog + Form + ListView |
| Edit credit modal | Modal + Form | AlertDialog + Form |
| CSV export | Client-side | share/save |
| **Lines:** | 602 → ~700 |

### Screen 7: Price History Screen
| Feature | React (Current) | Flutter (Target) |
|---------|----------------|-------------------|
| Current price card | Ant Design Statistic | Custom StatCard |
| Price change indicator | Rise/Fall icons + text | Icon + Text with color |
| Paginated history table | Ant Design Table | PaginatedDataTable |
| Set price modal | Modal + Form | AlertDialog + Form |
| **Lines:** | 181 → ~220 |

### Screen 8: Inventory Screen
| Feature | React (Current) | Flutter (Target) |
|---------|----------------|-------------------|
| Date picker | DatePicker | showDatePicker |
| Daily stat cards (3) | Statistic cards | Custom StatCard |
| Daily transactions table | Ant Design Table with summary row | DataTable with summary |
| Weekly stat cards (3) | Cards | Cards |
| Monthly stat cards (3) | Cards | Cards |
| All-time stat cards (3) | Gradient cards | Container with gradient |
| **Lines:** | 202 → ~300 |

### Screen 9: User Management Screen (Admin only)
| Feature | React (Current) | Flutter (Target) |
|---------|----------------|-------------------|
| User table | Ant Design Table | DataTable |
| Add/Edit user modal | Modal + Form | AlertDialog + Form |
| Lock/Unlock toggle | Button + confirm | IconButton + AlertDialog |
| Profile picture upload | Upload | image_picker |
| Delete confirmation | Modal.confirm | AlertDialog |
| **Lines:** | 218 → ~280 |

### Screen 10: Reports Screen (Admin only)
| Feature | React (Current) | Flutter (Target) |
|---------|----------------|-------------------|
| 3 report cards | Card grid | GridView / Row of Cards |
| Date range picker | RangePicker + presets | DateRangePickerDialog + chips |
| PDF download | Blob download | Dio + open_file / share_plus |
| Excel download | Blob download | Dio + open_file / share_plus |
| **Lines:** | 145 → ~200 |

### NEW Screen: Sync Status Screen
| Feature | Description |
|---------|-------------|
| Sync status indicator | Online/offline, last sync time |
| Manual sync button | Force sync now |
| Pending changes count | Items waiting to sync |
| Sync history log | Recent sync operations |
| Conflict resolution UI | Show conflicts, let user choose |
| **Lines:** | ~200 (new) |

### Layout: App Scaffold (replaces AppLayout)
| Feature | React (Current) | Flutter (Target) |
|---------|----------------|-------------------|
| Collapsible sidebar | Ant Design Layout.Sider | NavigationRail (tablet) |
| Menu items (9 routes) | Menu component | NavigationRailDestination |
| User section | Avatar + dropdown | UserAccountsDrawerHeader |
| Logout | Dropdown item | ListTile + onTap |
| Sync indicator | N/A | Custom SyncIndicator widget |
| **Lines:** | 168 → ~200 |

---

## 8. Online Synchronization Design

### Sync Strategy: **Timestamp-based Delta Sync**

#### How It Works
1. Each entity gets a `LastModifiedAt` (UTC) column
2. Client tracks `lastSyncTimestamp` per entity type
3. On sync:
   - **Push**: Send all locally-modified records since last sync
   - **Pull**: Request all server-modified records since last sync
4. **Conflict resolution**: Server wins (last-write-wins) with optional user prompt

#### Sync Flow
```
┌─────────────┐                          ┌─────────────┐
│ Flutter App  │                          │  .NET API    │
│  (Tablet)    │                          │  (Server)    │
└──────┬──────┘                          └──────┬──────┘
       │                                        │
       │  1. POST /api/sync/push                │
       │  { entities: [...localChanges],        │
       │    lastSync: "2026-03-08T10:00:00Z" }  │
       │──────────────────────────────────────► │
       │                                        │  Validate & merge
       │  Response: { accepted: [...],          │
       │    conflicts: [...], serverTime: "..." }│
       │◄──────────────────────────────────────│
       │                                        │
       │  2. GET /api/sync/pull                 │
       │     ?since=2026-03-08T10:00:00Z        │
       │──────────────────────────────────────► │
       │                                        │  Query changes
       │  Response: { sellers: [...],           │
       │    transactions: [...], credits: [...], │
       │    payments: [...], prices: [...],      │
       │    syncTimestamp: "..." }               │
       │◄──────────────────────────────────────│
       │                                        │
       │  3. Update local DB + lastSyncTimestamp│
       │                                        │
```

#### Sync Data Payload
```dart
class SyncPushPayload {
  final List<Seller> sellers;
  final List<Transaction> transactions;
  final List<Credit> credits;
  final List<Payment> payments;
  final List<PriceHistory> priceHistory;
  final DateTime lastSyncTimestamp;
}

class SyncPullResponse {
  final List<Seller> sellers;
  final List<Transaction> transactions;
  final List<Credit> credits;
  final List<Payment> payments;
  final List<PriceHistory> priceHistory;
  final DateTime syncTimestamp;
  final List<SyncConflict> conflicts;
}

class SyncConflict {
  final String entityType;
  final String entityId;
  final Map<String, dynamic> clientVersion;
  final Map<String, dynamic> serverVersion;
  final String fieldName;
}
```

#### Sync Triggers
| Trigger | Action |
|---------|--------|
| App startup | Auto-pull if online |
| Connectivity restored | Auto-push pending → pull |
| After any local write | Queue for next sync |
| Manual sync button | Force push + pull |
| Timer (every 5 min) | Background sync if online |

#### Conflict Scenarios & Resolution
| Scenario | Strategy |
|----------|----------|
| Same record edited on both sides | Server wins (default) |
| Record deleted on server, edited locally | Server wins (delete) |
| Record created offline with same data | De-duplicate by business key |
| Payment recorded offline | Always accept (append-only) |
| Price set on both sides | Server wins (admin authority) |

---

## 9. Offline-First Local Database

### Technology: **drift** (SQLite for Dart)

#### Local Tables (mirror server entities)
```dart
class Sellers extends Table {
  TextColumn get id => text()();
  TextColumn get fullName => text()();
  TextColumn get address => text().nullable()();
  TextColumn get contactNumber => text().nullable()();
  IntColumn get type => intEnum<SellerType>()();
  TextColumn get logbookPageNumber => text().nullable()();
  TextColumn get areaName => text().nullable()();
  TextColumn get parentSellerId => text().nullable()();
  TextColumn get signaturePath => text().nullable()();
  DateTimeColumn get createdAt => dateTime()();
  DateTimeColumn get lastModifiedAt => dateTime()();
  BoolColumn get isSynced => boolean().withDefault(const Constant(false))();
  BoolColumn get isDeleted => boolean().withDefault(const Constant(false))();

  @override
  Set<Column> get primaryKey => {id};
}
```

#### Sync Metadata Table
```dart
class SyncMetadata extends Table {
  TextColumn get entityType => text()();           // "sellers", "transactions", etc.
  DateTimeColumn get lastSyncTimestamp => dateTime()();
  IntColumn get pendingCount => integer().withDefault(const Constant(0))();

  @override
  Set<Column> get primaryKey => {entityType};
}
```

#### Pending Changes Queue
```dart
class PendingChanges extends Table {
  IntColumn get id => integer().autoIncrement()();
  TextColumn get entityType => text()();           // "sellers", "transactions", etc.
  TextColumn get entityId => text()();             // GUID
  TextColumn get operation => text()();            // "create", "update", "delete"
  TextColumn get payload => text()();              // JSON of changed entity
  DateTimeColumn get createdAt => dateTime()();
  BoolColumn get isSynced => boolean().withDefault(const Constant(false))();
}
```

#### Repository Pattern (Online/Offline)
```dart
class TransactionRepository implements ITransactionRepository {
  final TransactionsRemoteDataSource _remote;
  final TransactionsLocalDataSource _local;
  final ConnectivityService _connectivity;

  @override
  Future<List<Transaction>> getAll() async {
    if (await _connectivity.isOnline) {
      try {
        final remote = await _remote.getAll();
        await _local.cacheAll(remote);  // Update local cache
        return remote;
      } catch (_) {
        return _local.getAll();  // Fallback to local
      }
    }
    return _local.getAll();  // Offline: use local
  }

  @override
  Future<Transaction> create(CreateTransactionRequest request) async {
    final localTxn = await _local.create(request);  // Always save locally first
    if (await _connectivity.isOnline) {
      try {
        final remoteTxn = await _remote.create(request);
        await _local.markSynced(remoteTxn.id);
        return remoteTxn;
      } catch (_) {
        await _local.addToPendingSync(localTxn);
      }
    } else {
      await _local.addToPendingSync(localTxn);
    }
    return localTxn;
  }
}
```

---

## 10. Authentication Flow (Mobile)

### Differences from Web
| Aspect | Web (Current) | Flutter (Target) |
|--------|---------------|-------------------|
| Access token storage | sessionStorage (cleared on tab close) | flutter_secure_storage |
| Refresh token storage | HttpOnly cookie | flutter_secure_storage |
| Token attachment | Axios interceptor | Dio interceptor |
| Auto-refresh | On 401 → retry | On 401 → retry |
| Logout | Cookie cleared by server | Clear secure storage |
| Biometric login | N/A | Optional (local_auth) |

### Token Flow
```dart
class AuthInterceptor extends Interceptor {
  final FlutterSecureStorage _storage;
  final Dio _dio;

  @override
  void onRequest(RequestOptions options, RequestInterceptorHandler handler) async {
    final token = await _storage.read(key: 'access_token');
    if (token != null) {
      options.headers['Authorization'] = 'Bearer $token';
    }
    handler.next(options);
  }

  @override
  void onError(DioException err, ErrorInterceptorHandler handler) async {
    if (err.response?.statusCode == 401) {
      final refreshToken = await _storage.read(key: 'refresh_token');
      if (refreshToken != null) {
        try {
          final response = await _dio.post('/api/auth/refresh',
            options: Options(headers: {'Cookie': 'refreshToken=$refreshToken'}));
          final newToken = response.data['accessToken'];
          await _storage.write(key: 'access_token', value: newToken);
          // Retry original request
          err.requestOptions.headers['Authorization'] = 'Bearer $newToken';
          final retryResponse = await _dio.fetch(err.requestOptions);
          handler.resolve(retryResponse);
          return;
        } catch (_) {
          // Refresh failed — logout
          await _storage.deleteAll();
        }
      }
    }
    handler.next(err);
  }
}
```

---

## 11. Flutter Package Dependencies

### pubspec.yaml
```yaml
dependencies:
  flutter:
    sdk: flutter

  # State Management
  flutter_bloc: ^8.1.0          # BLoC pattern
  equatable: ^2.0.0             # Value equality for states

  # Networking
  dio: ^5.4.0                   # HTTP client (replaces Axios)
  connectivity_plus: ^6.0.0     # Online/offline detection

  # Local Database
  drift: ^2.15.0                # SQLite ORM (offline-first)
  sqlite3_flutter_libs: ^0.5.0  # SQLite native bindings
  path_provider: ^2.1.0         # App directory paths
  path: ^1.9.0                  # Path manipulation

  # Authentication & Security
  flutter_secure_storage: ^9.0.0 # Encrypted token storage
  jwt_decoder: ^2.0.0           # Decode JWT for role/expiry

  # UI Components
  google_fonts: ^6.2.0          # Inter font
  intl: ^0.19.0                 # Date/currency formatting
  fl_chart: ^0.68.0             # Charts (optional)

  # Signature
  hand_signature: ^3.0.0        # Signature capture pad

  # File Handling
  image_picker: ^1.0.0          # Camera/gallery for profile pics
  open_file: ^3.3.0             # Open downloaded PDFs/Excel
  share_plus: ^9.0.0            # Share files
  file_saver: ^0.2.0            # Save files to device

  # Routing
  go_router: ^14.0.0            # Declarative routing

  # Dependency Injection
  get_it: ^7.6.0                # Service locator
  injectable: ^2.3.0            # Code generation for DI

  # Utilities
  uuid: ^4.3.0                  # Generate GUIDs offline
  logger: ^2.0.0                # Structured logging

dev_dependencies:
  flutter_test:
    sdk: flutter
  bloc_test: ^9.1.0             # BLoC testing
  mocktail: ^1.0.0              # Mocking
  drift_dev: ^2.15.0            # drift code generation
  build_runner: ^2.4.0          # Code generation runner
  injectable_generator: ^2.4.0  # DI code generation
  flutter_lints: ^4.0.0         # Lint rules
```

**Total: ~25 packages**

---

## 12. Backend Changes Required

### 12.1 Add `LastModifiedAt` to All Entities

```csharp
// In BaseEntity.cs — add:
public DateTime LastModifiedAt { get; set; } = DateTime.UtcNow;
```

Update `AuditInterceptor` to set `LastModifiedAt` on every save.

### 12.2 New Sync Endpoints

```csharp
// New SyncController.cs
[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "Admin,Cashier")]
public class SyncController : BaseApiController
{
    [HttpPost("push")]
    public async Task<ActionResult<SyncPushResponse>> Push([FromBody] SyncPushPayload payload)
    // Receives locally-created/modified entities, merges with server

    [HttpGet("pull")]
    public async Task<ActionResult<SyncPullResponse>> Pull([FromQuery] DateTime since)
    // Returns all entities modified since the given timestamp

    [HttpGet("status")]
    public async Task<ActionResult<SyncStatusResponse>> Status()
    // Returns server time and entity counts for health check
}
```

### 12.3 New Sync DTOs

```csharp
public record SyncPushPayload(
    List<SellerResponse>? Sellers,
    List<TransactionResponse>? Transactions,
    List<CreditResponse>? Credits,
    List<PaymentResponse>? Payments,
    List<PriceHistoryResponse>? PriceHistory,
    DateTime LastSyncTimestamp);

public record SyncPullResponse(
    List<SellerResponse> Sellers,
    List<TransactionResponse> Transactions,
    List<CreditResponse> Credits,
    List<PaymentResponse> Payments,
    List<PriceHistoryResponse> PriceHistory,
    DateTime SyncTimestamp,
    List<SyncConflict>? Conflicts);

public record SyncConflict(
    string EntityType,
    Guid EntityId,
    string Message);

public record SyncStatusResponse(
    DateTime ServerTime,
    int SellerCount,
    int TransactionCount,
    int CreditCount);
```

### 12.4 New ISyncService

```csharp
public interface ISyncService
{
    Task<SyncPullResponse> PullChangesAsync(DateTime since);
    Task<SyncPushResponse> PushChangesAsync(SyncPushPayload payload, Guid userId);
    Task<SyncStatusResponse> GetStatusAsync();
}
```

### 12.5 Migration

```csharp
// New EF migration to add LastModifiedAt to all tables
public partial class AddLastModifiedAt : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<DateTime>("LastModifiedAt", "Sellers", defaultValueSql: "datetime('now')");
        migrationBuilder.AddColumn<DateTime>("LastModifiedAt", "Transactions", defaultValueSql: "datetime('now')");
        migrationBuilder.AddColumn<DateTime>("LastModifiedAt", "Credits", defaultValueSql: "datetime('now')");
        migrationBuilder.AddColumn<DateTime>("LastModifiedAt", "Payments", defaultValueSql: "datetime('now')");
        migrationBuilder.AddColumn<DateTime>("LastModifiedAt", "PriceHistory", defaultValueSql: "datetime('now')");
    }
}
```

### Backend Changes Summary
| Change | Files | Lines |
|--------|-------|-------|
| `LastModifiedAt` on BaseEntity | 1 | ~5 |
| AuditInterceptor update | 1 | ~10 |
| SyncController | 1 | ~80 |
| SyncService | 1 | ~250 |
| ISyncService | 1 | ~10 |
| Sync DTOs | 1 | ~40 |
| EF Migration | 1 | ~30 |
| DbContext config update | 1 | ~20 |
| **Total** | **~8 files** | **~450 lines** |

---

## 13. Phase-by-Phase Implementation Plan

### Phase 1: Project Setup & Core Infrastructure
- Initialize Flutter project with tablet-optimized configuration
- Set up folder structure (clean architecture)
- Configure Dio HTTP client with base URL and interceptors
- Implement flutter_secure_storage for auth tokens
- Set up dependency injection (GetIt + Injectable)
- Create app theme (indigo #6366f1, Inter font, Material 3)
- Set up GoRouter with auth guards
- Create reusable widgets (StatCard, CurrencyText, DatePickerField, StatusTag)

**Deliverable:** App boots, shows login screen, theme applied

### Phase 2: Authentication & Layout
- Implement AuthBloc (login, refresh, logout states)
- Build Login screen (glassmorphism style)
- Build App Scaffold with NavigationRail sidebar
- Role-based route protection (Admin vs Cashier)
- Auto-redirect to login on token expiry

**Deliverable:** Full login/logout flow working, sidebar navigation

### Phase 3: Core Data Screens (Read-Only First)
- Implement all remote data sources (API calls)
- Build all BLoCs for data loading
- Build Dashboard screen (stats + recent tables)
- Build Sellers screen (list + search + filter)
- Build Seller Profile screen (3 tabs)
- Build Purchases screen (list + filters + date range)
- Build Credits screen (2 tabs + status filter)
- Build Price History screen
- Build Inventory screen
- Build Users screen (admin only)
- Build Reports screen

**Deliverable:** All 10 screens showing server data (read-only)

### Phase 4: Create/Update/Delete Operations
- Add seller CRUD (create, edit, delete)
- Add purchase creation (with auto-create seller)
- Add purchase editing (date, notes)
- Add credit/financing creation
- Add credit editing
- Add payment recording
- Add price setting
- Add user management (admin)
- Add signature capture (hand_signature)
- Add profile picture upload (image_picker)

**Deliverable:** Full CRUD parity with web app

### Phase 5: Local Database & Offline Support
- Set up drift database with all tables
- Implement local data sources for each entity
- Implement repository pattern (online/offline switching)
- Add pending changes queue
- Add connectivity detection
- Add sync indicator widget (toolbar)
- Cache server data locally after each fetch

**Deliverable:** App works offline (read cached data, queue writes)

### Phase 6: Online Synchronization
- Backend: Add `LastModifiedAt` to all entities + migration
- Backend: Build SyncController + SyncService
- Flutter: Implement SyncBloc
- Flutter: Build push/pull sync logic
- Flutter: Build conflict resolution (server-wins default)
- Flutter: Auto-sync on connectivity change
- Flutter: Manual sync button + sync status screen
- Flutter: Background periodic sync (5-min timer)

**Deliverable:** Full bidirectional sync between tablet and server

### Phase 7: Polish & Testing
- Unit tests for all BLoCs
- Widget tests for key screens
- Integration tests for sync flow
- Handle edge cases (large datasets, slow networks, concurrent edits)
- Performance optimization (pagination, lazy loading)
- Error handling & user-friendly messages
- App icon and splash screen

**Deliverable:** Production-ready app

---

## 14. Effort Estimation

### Code Volume Breakdown

| Component | Files | Estimated Lines |
|-----------|-------|-----------------|
| **Models** (25 classes with fromJson/toJson/copyWith) | 12 | ~800 |
| **Remote Data Sources** (10 API clients) | 10 | ~600 |
| **Local Data Sources** (drift tables + DAOs) | 8 | ~500 |
| **Repositories** (10 repos with online/offline) | 10 | ~600 |
| **BLoCs** (10 blocs × 3 files each) | 30 | ~1,200 |
| **Screens** (11 screens) | 11 | ~4,100 |
| **Widgets** (10 reusable) | 10 | ~500 |
| **Core** (API client, auth, DI, theme, utils) | 10 | ~400 |
| **Sync logic** (bloc + service + repository) | 5 | ~500 |
| **Tests** | ~30 | ~1,500 |
| **Backend sync additions** | ~8 | ~450 |
| **Total** | **~150 files** | **~11,150 lines** |

### Comparison to Current Codebase

| Metric | Current (Web) | New (Flutter) | Change |
|--------|---------------|--------------|--------|
| Frontend lines | 4,281 (TS/TSX) | ~7,800 (Dart) | +82% (more verbose) |
| Backend lines | 5,717 (C#) | 6,167 (C# + sync) | +8% |
| Total new code | — | ~8,250 | — |
| Total modified code | — | ~450 | — |
| Test lines | — | ~1,500 | — |

---

## 15. Risk & Considerations

### Technical Risks
| Risk | Impact | Mitigation |
|------|--------|-----------|
| Sync conflicts with concurrent users | Data inconsistency | Server-wins strategy + audit trail |
| Large offline datasets (1000+ transactions) | Slow sync, storage limits | Paginated sync, sync only recent data |
| Signature images sync | Large payload | Sync signatures separately, compress |
| Report generation offline | Can't generate server-side reports | Cache last-downloaded reports or skip offline |
| Drift schema migrations | Breaking changes | Version database, write migration scripts |

### UX Considerations
| Aspect | Decision |
|--------|----------|
| Tablet orientation | Landscape preferred, portrait supported |
| Offline indicator | Persistent banner/icon in toolbar |
| Sync progress | Progress indicator during sync |
| Conflict resolution | Auto-resolve (server-wins) with notification |
| Data freshness | Show "Last synced: X minutes ago" |
| Network errors | Toast/snackbar with retry option |

### Deployment Considerations
| Aspect | Details |
|--------|---------|
| Android min SDK | 21 (Android 5.0) |
| iOS min version | 12.0 |
| App distribution | APK sideload (internal) or Google Play internal testing |
| Backend hosting | Same server, needs to be network-accessible to tablet |
| SSL/TLS | Required for production (token security) |

### What's NOT Being Ported
| Feature | Reason |
|---------|--------|
| CSS glassmorphism effects | Different design language in Material |
| Ant Design theme | Material Design 3 replaces it |
| Browser auto-launch | Not applicable to mobile |
| Vite build system | Flutter has its own build |
| Desktop ZIP deployment | APK instead |

---

## Appendix: Quick Reference

### API Base URL Configuration
```dart
// For development (same network)
const String apiBaseUrl = 'http://192.168.1.x:5000/api';

// For production
const String apiBaseUrl = 'https://your-domain.com/api';
```

### Default Credentials (Development)
- Admin: `admin` / `Admin@123`
- Cashier: `cashier` / `Cashier@123`

### Key Business Rules to Preserve
1. Transaction pricing: Uses latest effective PricePerKg. `TotalAmount = NetWeight × PricePerKg`
2. Sack weighing: Tare = 0.3 kg/sack (multi-sack) or 0.5 kg (single). `NetWeight = GrossWeight − Tare`
3. Credit interest: Grace period ≤1 month (0%), months 2–8 (10%), >8 months (20%)
4. Payment: Reduces balance, auto-updates status (Unpaid → Partial → Paid), no overpayment
5. Net Payout: `TotalRevenue − OutstandingCA` displayed on seller profile and receipts
6. Soft delete: All entities use `IsDeleted` flag
7. GUIDs for all IDs: Generated client-side when offline (`uuid` package)
8. Date format: MM/DD/YY throughout the app
