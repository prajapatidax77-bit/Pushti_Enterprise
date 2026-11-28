import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AppProvider, useApp } from './context/AppContext';
import LocalData from './models/LocalData';
import './App.css';

// Layout
import MainLayout from './layouts/MainLayout';

// Pages
import Dashboard from './pages/Dashboard';
import BillingPage from './pages/BillingPage';
import LedgerManagement from './pages/LedgerManagement';
import ProfileMaster from './pages/ProfileMaster';
import UserMaster from './pages/UserMaster';
import Login from './pages/Login';

// Vouchers
import PurchaseVoucher from './pages/vouchers/PurchaseVoucher';
import SalesVoucher from './pages/vouchers/SalesVoucher';
import PaymentVoucher from './pages/vouchers/PaymentVoucher';
import ReceiptVoucher from './pages/vouchers/ReceiptVoucher';
import JournalVoucher from './pages/vouchers/JournalVoucher';

// Reports
import DayBookReport from './pages/reports/DayBookReport';
import PurchaseRegisterReport from './pages/reports/PurchaseRegisterReport';
import SalesRegisterReport from './pages/reports/SalesRegisterReport';
import PaymentRegisterReport from './pages/reports/PaymentRegisterReport';
import ReceiptRegisterReport from './pages/reports/ReceiptRegisterReport';
import JournalRegisterReport from './pages/reports/JournalRegisterReport';
import CustomerLedgerReport from './pages/reports/CustomerLedgerReport';
import SupplierLedgerReport from './pages/reports/SupplierLedgerReport';
import CustomerOutstandingReport from './pages/reports/CustomerOutstandingReport';
import SupplierOutstandingReport from './pages/reports/SupplierOutstandingReport';
import TrialBalanceReport from './pages/reports/TrialBalanceReport';
import ProfitLossReport from './pages/reports/ProfitLossReport';
import BalanceSheetReport from './pages/reports/BalanceSheetReport';
import CashBookReport from './pages/reports/CashBookReport';
import BankBookReport from './pages/reports/BankBookReport';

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
              <Route path="reports/ledger-statement" element={<CustomerLedgerReport />} />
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
      </BrowserRouter>
    </AppProvider>
  );
}

export default App;
