import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AppProvider, useApp } from './context/AppContext';
import LocalData from './models/LocalData';
import './App.css';

// Layout
import MainLayout from './layouts/MainLayout';

// Auth (eager for fast initial login screen)
import Login from './pages/Login';

// Route-level code splitting for fast initial load
const Dashboard = lazy(() => import('./pages/Dashboard'));
const BillingPage = lazy(() => import('./pages/BillingPage'));
const LedgerManagement = lazy(() => import('./pages/LedgerManagement'));
const ProfileMaster = lazy(() => import('./pages/ProfileMaster'));
const UserMaster = lazy(() => import('./pages/UserMaster'));

// Vouchers
const PurchaseVoucher = lazy(() => import('./pages/vouchers/PurchaseVoucher'));
const SalesVoucher = lazy(() => import('./pages/vouchers/SalesVoucher'));
const PaymentVoucher = lazy(() => import('./pages/vouchers/PaymentVoucher'));
const ReceiptVoucher = lazy(() => import('./pages/vouchers/ReceiptVoucher'));
const JournalVoucher = lazy(() => import('./pages/vouchers/JournalVoucher'));

// Reports
const DayBookReport = lazy(() => import('./pages/reports/DayBookReport'));
const PurchaseRegisterReport = lazy(() => import('./pages/reports/PurchaseRegisterReport'));
const SalesRegisterReport = lazy(() => import('./pages/reports/SalesRegisterReport'));
const PaymentRegisterReport = lazy(() => import('./pages/reports/PaymentRegisterReport'));
const ReceiptRegisterReport = lazy(() => import('./pages/reports/ReceiptRegisterReport'));
const JournalRegisterReport = lazy(() => import('./pages/reports/JournalRegisterReport'));
const CustomerLedgerReport = lazy(() => import('./pages/reports/CustomerLedgerReport'));
const SupplierLedgerReport = lazy(() => import('./pages/reports/SupplierLedgerReport'));
const LedgerWiseReport = lazy(() => import('./pages/reports/LedgerWiseReport'));
const CustomerOutstandingReport = lazy(() => import('./pages/reports/CustomerOutstandingReport'));
const SupplierOutstandingReport = lazy(() => import('./pages/reports/SupplierOutstandingReport'));
const TrialBalanceReport = lazy(() => import('./pages/reports/TrialBalanceReport'));
const ProfitLossReport = lazy(() => import('./pages/reports/ProfitLossReport'));
const BalanceSheetReport = lazy(() => import('./pages/reports/BalanceSheetReport'));
const CashBookReport = lazy(() => import('./pages/reports/CashBookReport'));
const BankBookReport = lazy(() => import('./pages/reports/BankBookReport'));

const PageLoader = () => (
  <div className="flex items-center justify-center h-64 text-xs text-slate-500 font-medium">
    <div className="w-5 h-5 border-2 border-[#0A3D62] border-t-transparent rounded-full animate-spin mr-2" />
    <span>Loading...</span>
  </div>
);

// Route Guard: Software me enter hone ke liye login compulsory hai
const ProtectedRoute = ({ children }) => {
  const { isAuthenticated } = useApp();
  const token = LocalData.getToken();
  const logged = LocalData.getLoggedInfo();

  if (!isAuthenticated && (!token || !logged)) {
    return <Navigate to="/login" replace />;
  }

  return children;
};

// Public Route Guard: Agar user already logged in hai to sidhe dashboard le jao
const PublicRoute = ({ children }) => {
  const { isAuthenticated } = useApp();
  const token = LocalData.getToken();
  const logged = LocalData.getLoggedInfo();

  if (isAuthenticated || (token && logged)) {
    return <Navigate to="/" replace />;
  }

  return children;
};

function App() {
  return (
    <AppProvider>
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            fontSize: '12px',
            fontFamily: 'Segoe UI, sans-serif'
          }
        }}
      />
      <BrowserRouter>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              {/* Public Authentication Route */}
              <Route
                path="/login"
                element={
                  <PublicRoute>
                    <Login />
                  </PublicRoute>
                }
              />

              {/* Protected Software Routes (Only accessible after Login) */}
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <MainLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Dashboard />} />

                {/* Billing */}
                <Route path="billing" element={<BillingPage />} />

                {/* Masters */}
                <Route path="profile-master" element={<ProfileMaster />} />
                <Route path="profile" element={<ProfileMaster />} />
                <Route path="company-profile" element={<ProfileMaster />} />
                <Route path="user-master" element={<UserMaster />} />
                <Route path="users" element={<Navigate to="/user-master" replace />} />
                <Route path="customers" element={<Navigate to="/ledgers" replace />} />
                <Route path="suppliers" element={<Navigate to="/ledgers" replace />} />
                <Route path="ledgers" element={<LedgerManagement />} />

                {/* Vouchers */}
                <Route path="vouchers/purchase" element={<PurchaseVoucher />} />
                <Route path="vouchers/sales" element={<SalesVoucher />} />
                <Route path="vouchers/payment" element={<PaymentVoucher />} />
                <Route path="vouchers/receipt" element={<ReceiptVoucher />} />
                <Route path="vouchers/journal" element={<JournalVoucher />} />

                {/* Reports & Registers */}
                <Route path="reports/day-book" element={<DayBookReport />} />
                <Route path="reports/daybook" element={<Navigate to="/reports/day-book" replace />} />
                <Route path="reports/purchase-register" element={<PurchaseRegisterReport />} />
                <Route path="reports/register/purchase" element={<Navigate to="/reports/purchase-register" replace />} />
                <Route path="reports/sales-register" element={<SalesRegisterReport />} />
                <Route path="reports/register/sales" element={<Navigate to="/reports/sales-register" replace />} />
                <Route path="reports/payment-register" element={<PaymentRegisterReport />} />
                <Route path="reports/register/payment" element={<Navigate to="/reports/payment-register" replace />} />
                <Route path="reports/receipt-register" element={<ReceiptRegisterReport />} />
                <Route path="reports/register/receipt" element={<Navigate to="/reports/receipt-register" replace />} />
                <Route path="reports/journal-register" element={<JournalRegisterReport />} />
                <Route path="reports/register/journal" element={<Navigate to="/reports/journal-register" replace />} />
                <Route path="reports/customer-ledger" element={<CustomerLedgerReport />} />
                <Route path="reports/supplier-ledger" element={<SupplierLedgerReport />} />
                <Route path="reports/ledger-wise" element={<LedgerWiseReport />} />
                <Route path="reports/ledger-statement" element={<LedgerWiseReport />} />
                <Route path="reports/customer-outstanding" element={<CustomerOutstandingReport />} />
                <Route path="reports/supplier-outstanding" element={<SupplierOutstandingReport />} />
                <Route path="reports/trial-balance" element={<TrialBalanceReport />} />
                <Route path="reports/profit-loss" element={<ProfitLossReport />} />
                <Route path="reports/balance-sheet" element={<BalanceSheetReport />} />
                <Route path="reports/cash-book" element={<CashBookReport />} />
                <Route path="reports/bank-book" element={<BankBookReport />} />

                {/* Fallback */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
    </AppProvider >
  );
}

export default App;
