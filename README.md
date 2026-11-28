# Tally Prime Enterprise - Professional Double-Entry Accounting Software

A full-stack, enterprise-grade Accounting and ERP application inspired by **Tally Prime**, built with clean MVC architecture, an automated double-entry accounting engine, bill-by-bill outstanding settlement, complete statutory reports, and Excel/PDF export capabilities.

---

## 1. System Architecture & Tech Stack

### Frontend:
- **Framework**: React.js 18 with Vite
- **Styling**: Tailwind CSS with custom Tally accounting palette
- **Icons**: Lucide React
- **Routing**: React Router DOM v6
- **HTTP Client**: Axios with centralized error and JWT interceptors
- **Notifications**: React Hot Toast
- **Document Generation**:
  - **Excel**: `xlsx` (SheetJS)
  - **PDF**: `jspdf` & `jspdf-autotable`
  - **Printing**: Native `@media print` CSS layout for letterhead invoices

### Backend:
- **Runtime**: Node.js (ES Modules)
- **Web Framework**: Express.js
- **Database**: MongoDB with Mongoose ODM
- **Authentication**: JWT & bcryptjs password hashing
- **Architecture**: Clean MVC (`config`, `models`, `controllers`, `routes`, `middleware`, `services`, `utils`, `validators`)

---

## 2. UI Color Theme & Tally Voucher Schemes

| Module / Component | Background Color | Accent / Header | Border | Accounting Role |
| :--- | :--- | :--- | :--- | :--- |
| **Main Application** | `#F5F5F5` | `#0A3D62` (Top Bar) | `#D6D6D6` | Desktop application container |
| **Content Cards** | `#FFFFFF` | `#1976D2` (Primary Blue) | `#D6D6D6` | Tables, Forms, Grids |
| **Purchase Voucher [F9]** | `#FDF2F4` (Light Pink) | `#C2185B` / `#1976D2` | `#F9CFD7` | Procurement & Input GST |
| **Sales Voucher [F8]** | `#F2F9F4` (Light Green) | `#2E7D32` / `#1976D2` | `#C8E6C9` | Billing, Turnover & Output GST |
| **Payment Voucher [F5]** | `#FFFDF0` (Light Cream) | `#B78103` / `#1976D2` | `#FFF1B8` | Cash & Bank Disbursements |
| **Receipt Voucher [F6]** | `#FFFDF0` (Light Cream) | `#B78103` / `#1976D2` | `#FFF1B8` | Cash & Bank Inward Collections |
| **Journal Voucher [F7]** | `#FFFFFF` (Grid Table) | `#0D47A1` / `#7B1FA2` | `#D6D6D6` | Multi-line Adjustments (Dr = Cr) |

---

## 3. Double-Entry Accounting Engine

1. **Mathematical Balance Guarantee**:
   $$\sum \text{Debit} = \sum \text{Credit}$$
   Every voucher must balance before posting.
2. **Atomic Ledger Balance Updates**:
   - Assets & Expenses: Natural Debit balance.
   - Liabilities, Capital & Incomes: Natural Credit balance.
   - Real-time balance type switching (Dr $\leftrightarrow$ Cr) when balances cross zero.
3. **Bill-by-Bill Reference Tracking**:
   - `New Ref`: Generates tracking record for Receivables (Sales) or Payables (Purchase).
   - `Against Ref`: Settles unpaid bills during Payment or Receipt, updating balance and status (`Pending` $\rightarrow$ `Partially Settled` $\rightarrow$ `Settled`).

---

## 4. Modules & Pages Built

### A. Gateway / Dashboard
- Real-time KPI summary: Total Sales, Total Purchase, Total Payment, Total Receipt, Customer Outstanding, Supplier Outstanding, Cash Balance, Bank Balance.
- Quick Voucher action buttons [F5, F6, F7, F8, F9].
- Recent Transactions list with preview and printing.

### B. Masters
- **Customer Master (Sundry Debtors)**: Full CRUD, real-time balances, direct links to Customer Ledger and Outstanding.
- **Supplier Master (Sundry Creditors)**: Full CRUD, real-time balances, direct links to Supplier Ledger and Outstanding.
- **Chart of Accounts / Ledger Management**: Grouped by Account Groups (Current Assets, Liabilities, Incomes, Expenses, Bank, Cash).

### C. Vouchers
1. `PurchaseVoucher.jsx` (`/vouchers/purchase`)
2. `SalesVoucher.jsx` (`/vouchers/sales`)
3. `PaymentVoucher.jsx` (`/vouchers/payment`)
4. `ReceiptVoucher.jsx` (`/vouchers/receipt`)
5. `JournalVoucher.jsx` (`/vouchers/journal`)

### D. All 14 Financial Reports & Registers
1. **Day Book** (`/reports/day-book`)
2. **Purchase Register** (`/reports/purchase-register`)
3. **Sales Register** (`/reports/sales-register`)
4. **Payment Register** (`/reports/payment-register`)
5. **Receipt Register** (`/reports/receipt-register`)
6. **Customer Ledger** (`/reports/customer-ledger`)
7. **Supplier Ledger** (`/reports/supplier-ledger`)
8. **Customer Outstanding** (`/reports/customer-outstanding`)
9. **Supplier Outstanding** (`/reports/supplier-outstanding`)
10. **Trial Balance** (`/reports/trial-balance`)
11. **Profit & Loss Statement** (`/reports/profit-loss`)
12. **Balance Sheet** (`/reports/balance-sheet`)
13. **Cash Book** (`/reports/cash-book`)
14. **Bank Book** (`/reports/bank-book`)

All report screens include:
- Date Range Filters (From, To, Today, This Month, This FY)
- Search filter
- Party / Ledger selector
- Clean data table with right-aligned currency
- Grand Totals row
- Print preview (`window.print()`)
- Instant PDF Export (`.pdf`)
- Instant Excel Export (`.xlsx`)

---

## 5. How to Run the Application

### Backend:
```bash
cd backend
npm install
node seed.js    # Seed database with chart of accounts, users, and vouchers
npm start       # Runs backend server on http://localhost:5000
```

### Frontend:
```bash
cd frontend
npm install
npm run dev     # Runs Vite development server on http://localhost:3000
```
