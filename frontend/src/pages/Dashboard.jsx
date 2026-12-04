import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { formatCurrency, formatDate } from '../utils/formatters';
import {
  TrendingUp,
  ShoppingBag,
  CreditCard,
  Wallet,
  AlertCircle,
  Landmark,
  PlusCircle,
  FileText,
  ArrowRight,
  Eye,
  RefreshCw
} from 'lucide-react';
import VoucherPrintModal from '../components/common/VoucherPrintModal';

const Dashboard = () => {
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [viewVoucher, setViewVoucher] = useState(null);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const res = await api.get('/reports/dashboard');
      if (res.data) {
        setSummary(res.data);
      }
    } catch (err) {
      console.error('Failed to load dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-500 text-sm">
        <RefreshCw className="w-5 h-5 animate-spin mr-2 text-[#1976D2]" />
        <span>Loading Financial Dashboard...</span>
      </div>
    );
  }

  const statCards = [
    {
      title: 'Total Sales',
      value: summary?.totalSales,
      icon: TrendingUp,
      color: 'border-l-4 border-emerald-600 bg-white text-emerald-700',
      subtext: 'Turnover this period',
      path: '/reports/sales-register'
    },
    {
      title: 'Total Purchase',
      value: summary?.totalPurchase,
      icon: ShoppingBag,
      color: 'border-l-4 border-rose-600 bg-white text-rose-700',
      subtext: 'Procurement expenses',
      path: '/reports/purchase-register'
    },
    {
      title: 'Total Payment',
      value: summary?.totalPayment,
      icon: CreditCard,
      color: 'border-l-4 border-amber-600 bg-white text-amber-700',
      subtext: 'Disbursed to suppliers/expenses',
      path: '/reports/payment-register'
    },
    {
      title: 'Total Receipt',
      value: summary?.totalReceipt,
      icon: Wallet,
      color: 'border-l-4 border-teal-600 bg-white text-teal-700',
      subtext: 'Collections received',
      path: '/reports/receipt-register'
    },
    {
      title: 'Customer Outstanding',
      value: summary?.customerOutstanding,
      icon: AlertCircle,
      color: 'border-l-4 border-indigo-600 bg-white text-indigo-700',
      subtext: 'Accounts Receivable',
      path: '/reports/customer-outstanding'
    },
    {
      title: 'Supplier Outstanding',
      value: summary?.supplierOutstanding,
      icon: AlertCircle,
      color: 'border-l-4 border-orange-600 bg-white text-orange-700',
      subtext: 'Accounts Payable',
      path: '/reports/supplier-outstanding'
    },
    {
      title: 'Cash Balance',
      value: summary?.cashBalance,
      icon: Wallet,
      color: 'border-l-4 border-sky-600 bg-white text-sky-700',
      subtext: 'Cash-in-hand',
      path: '/reports/cash-book'
    },
    {
      title: 'Bank Balance',
      value: summary?.bankBalance,
      icon: Landmark,
      color: 'border-l-4 border-blue-800 bg-white text-blue-800',
      subtext: 'All bank accounts',
      path: '/reports/bank-book'
    }
  ];

  return (
    <div className="space-y-6">
      {/* Title & Quick Refresh */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white p-4 rounded border border-[#D6D6D6] shadow-sm">
        <div>
          <h1 className="text-base font-bold text-[#0D47A1] tracking-wide uppercase">
            Gateway of Tally &bull; Accounting Dashboard
          </h1>
          <p className="text-xs text-gray-500">
            Real-time double-entry balances, vouchers, and statutory indicators
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={fetchDashboardData}
            className="flex items-center space-x-1 border border-gray-300 hover:bg-gray-100 text-gray-700 px-3 py-1.5 rounded text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <div
              key={idx}
              onClick={() => navigate(card.path)}
              className={`p-4 rounded border border-[#D6D6D6] shadow-sm cursor-pointer hover:shadow-md transition-shadow ${card.color}`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-gray-600 uppercase tracking-wider">
                  {card.title}
                </span>
                <Icon className="w-4 h-4 opacity-75" />
              </div>
              <div className="text-xl font-bold font-mono text-gray-900 tracking-tight">
                {formatCurrency(card.value)}
              </div>
              <div className="flex items-center justify-between mt-2 pt-2 border-t border-gray-100 text-[11px] text-gray-500">
                <span>{card.subtext}</span>
                <ArrowRight className="w-3 h-3 text-gray-400" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick Voucher Shortcuts Banner */}
      <div className="bg-[#EBF3FB] border border-[#BCE0FD] p-4 rounded text-xs">
        <h2 className="font-bold text-[#0D47A1] uppercase tracking-wider mb-2 flex items-center space-x-1.5">
          <PlusCircle className="w-4 h-4 text-[#1976D2]" />
          <span>Quick Accounting Voucher Entry</span>
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 pt-1">
          <button
            onClick={() => navigate('/vouchers/purchase')}
            className="bg-white border border-rose-300 hover:bg-rose-50 text-rose-800 p-2.5 rounded font-medium flex flex-col items-center justify-center space-y-1 shadow-sm"
          >
            <span className="font-mono font-bold text-xs bg-rose-100 px-1.5 py-0.5 rounded text-rose-700">[F9]</span>
            <span className="text-xs font-semibold">Purchase Voucher</span>
          </button>
          <button
            onClick={() => navigate('/vouchers/sales')}
            className="bg-white border border-emerald-300 hover:bg-emerald-50 text-emerald-800 p-2.5 rounded font-medium flex flex-col items-center justify-center space-y-1 shadow-sm"
          >
            <span className="font-mono font-bold text-xs bg-emerald-100 px-1.5 py-0.5 rounded text-emerald-700">[F8]</span>
            <span className="text-xs font-semibold">Sales Voucher</span>
          </button>
          <button
            onClick={() => navigate('/vouchers/payment')}
            className="bg-white border border-amber-300 hover:bg-amber-50 text-amber-800 p-2.5 rounded font-medium flex flex-col items-center justify-center space-y-1 shadow-sm"
          >
            <span className="font-mono font-bold text-xs bg-amber-100 px-1.5 py-0.5 rounded text-amber-700">[F5]</span>
            <span className="text-xs font-semibold">Payment Voucher</span>
          </button>
          <button
            onClick={() => navigate('/vouchers/receipt')}
            className="bg-white border border-teal-300 hover:bg-teal-50 text-teal-800 p-2.5 rounded font-medium flex flex-col items-center justify-center space-y-1 shadow-sm"
          >
            <span className="font-mono font-bold text-xs bg-teal-100 px-1.5 py-0.5 rounded text-teal-700">[F6]</span>
            <span className="text-xs font-semibold">Receipt Voucher</span>
          </button>
          <button
            onClick={() => navigate('/vouchers/journal')}
            className="bg-white border border-purple-300 hover:bg-purple-50 text-purple-800 p-2.5 rounded font-medium flex flex-col items-center justify-center space-y-1 shadow-sm"
          >
            <span className="font-mono font-bold text-xs bg-purple-100 px-1.5 py-0.5 rounded text-purple-700">[F7]</span>
            <span className="text-xs font-semibold">Journal Voucher</span>
          </button>
        </div>
      </div>

      {/* Recent Transactions Table */}
      <div className="bg-white rounded border border-[#D6D6D6] shadow-sm overflow-hidden">
        <div className="px-4 py-3 bg-[#F8F9FA] border-b border-[#D6D6D6] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center space-x-2">
            <FileText className="w-4 h-4 text-[#1976D2]" />
            <span className="font-bold text-xs text-[#0D47A1] uppercase tracking-wider">
              Recent Accounting Transactions
            </span>
          </div>
          <button
            onClick={() => navigate('/reports/day-book')}
            className="text-xs font-semibold text-[#1976D2] hover:underline flex items-center space-x-1 cursor-pointer"
          >
            <span>View Complete Day Book</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="tally-table w-full min-w-[650px]">
            <thead>
              <tr>
                <th className="w-24">Date</th>
                <th className="w-24">Type</th>
                <th className="w-28">Vch No</th>
                <th>Party / Particulars</th>
                <th className="w-28 text-right">Debit (₹)</th>
                <th className="w-28 text-right">Credit (₹)</th>
                <th className="w-20 text-center">Action</th>
              </tr>
            </thead>
            <tbody>
              {summary?.recentTransactions && summary.recentTransactions.length > 0 ? (
                  summary.recentTransactions.slice(0, 10).map((v) => {
                    const typeColors = {
                      Purchase: 'bg-rose-100 text-rose-800 border-rose-300',
                      Sales: 'bg-emerald-100 text-emerald-800 border-emerald-300',
                      Payment: 'bg-amber-100 text-amber-800 border-amber-300',
                      Receipt: 'bg-teal-100 text-teal-800 border-teal-300',
                      Journal: 'bg-purple-100 text-purple-800 border-purple-300'
                    }[v.voucherType] || 'bg-gray-100 text-gray-800 border-gray-300';

                    return (
                      <tr key={v._id}>
                        <td className="font-mono text-gray-600">{formatDate(v.date)}</td>
                        <td>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase border ${typeColors}`}>
                            {v.voucherType}
                          </span>
                        </td>
                        <td className="font-mono font-bold text-blue-900">{v.voucherNumber}</td>
                        <td>
                          <div className="font-medium text-gray-900">{v.partyName || '-'}</div>
                        </td>
                        <td className="text-right font-mono font-semibold text-gray-900">
                          {formatCurrency(v.totalDebit)}
                        </td>
                        <td className="text-right font-mono font-semibold text-gray-900">
                          {formatCurrency(v.totalCredit)}
                        </td>
                        <td className="text-center">
                          <button
                            onClick={() => setViewVoucher(v)}
                            className="p-1 rounded text-sky-700 hover:bg-sky-50"
                            title="Preview & Print Voucher"
                          >
                            <Eye className="w-4 h-4 inline" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
              ) : (
                <tr>
                  <td colSpan="7" className="text-center py-6 text-gray-500">
                    No transactions posted yet. Use the shortcut keys above to create a voucher.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Voucher Print Modal */}
      {viewVoucher && (
        <VoucherPrintModal
          voucher={viewVoucher}
          onClose={() => setViewVoucher(null)}
        />
      )}
    </div>
  );
};

export default Dashboard;
