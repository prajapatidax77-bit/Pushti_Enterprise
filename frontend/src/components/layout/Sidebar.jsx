import React, { useState, useRef } from 'react';
import { NavLink } from 'react-router-dom';
import { useSmoothWheelScroll } from '../../utils/useSmoothScroll';
import {
  LayoutDashboard,
  BookOpen,
  Building2,
  Users,
  FileSpreadsheet,
  Receipt,
  CreditCard,
  FileText,
  Scale,
  TrendingUp,
  Landmark,
  Wallet,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  AlertCircle
} from 'lucide-react';

const Sidebar = ({ isMobile = false }) => {
  const asideRef = useRef(null);
  useSmoothWheelScroll(asideRef);
  const [openSections, setOpenSections] = useState({
    masters: true,
    registers: true,
    reports: true
  });

  const toggleSection = (sec) => {
    setOpenSections(prev => ({ ...prev, [sec]: !prev[sec] }));
  };

  const navItemClass = ({ isActive }) =>
    `flex items-center space-x-2 px-3 py-1.5 rounded text-xs transition-colors font-medium ${isActive
      ? 'bg-[#1976D2] text-white shadow-sm font-semibold'
      : 'text-[#333333] hover:bg-[#EBF3FB] hover:text-[#1976D2]'
    }`;

  return (
      <aside ref={asideRef} className={`${isMobile ? 'w-full h-full' : 'w-64 border-r border-[#D6D6D6] h-full'} bg-white flex flex-col select-none overflow-y-auto smooth-scroll-pane`}>
        <div className="p-3 space-y-4">
          {/* Dashboard */}
          <NavLink to="/" end className={navItemClass}>
            <LayoutDashboard className="w-4 h-4 text-sky-600" />
            <span>Gateway / Dashboard</span>
          </NavLink>

          {/* Billing */}
          <NavLink to="/billing" className={navItemClass}>
            <Receipt className="w-4 h-4 text-emerald-600" />
            <span>Billing</span>
          </NavLink>

          {/* Section: Masters */}
          <div className="space-y-1">
            <button
              onClick={() => toggleSection('masters')}
              className="w-full flex items-center justify-between text-[11px] font-bold text-gray-500 uppercase tracking-wider px-2 py-1 hover:text-gray-700"
            >
              <span>Masters</span>
              {openSections.masters ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </button>
            {openSections.masters && (
              <div className="pl-2 space-y-1">
                <NavLink to="/ledgers" className={navItemClass}>
                  <BookOpen className="w-3.5 h-3.5 text-purple-600" />
                  <span>Ledger Master (Accounts)</span>
                </NavLink>
              </div>
            )}
          </div>

          {/* Section: Registers */}
          <div className="space-y-1">
            <button
              onClick={() => toggleSection('registers')}
              className="w-full flex items-center justify-between text-[11px] font-bold text-gray-500 uppercase tracking-wider px-2 py-1 hover:text-gray-700"
            >
              <span>Registers & Day Book</span>
              {openSections.registers ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </button>
            {openSections.registers && (
              <div className="pl-2 space-y-1">
                <NavLink to="/reports/day-book" className={navItemClass}>
                  <ClipboardList className="w-3.5 h-3.5 text-blue-500" />
                  <span>Day Book</span>
                </NavLink>
                <NavLink to="/reports/purchase-register" className={navItemClass}>
                  <FileSpreadsheet className="w-3.5 h-3.5 text-rose-500" />
                  <span>Purchase Register</span>
                </NavLink>
                <NavLink to="/reports/sales-register" className={navItemClass}>
                  <Receipt className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Sales Register</span>
                </NavLink>
                <NavLink to="/reports/payment-register" className={navItemClass}>
                  <CreditCard className="w-3.5 h-3.5 text-amber-500" />
                  <span>Payment Register</span>
                </NavLink>
                <NavLink to="/reports/receipt-register" className={navItemClass}>
                  <Wallet className="w-3.5 h-3.5 text-teal-500" />
                  <span>Receipt Register</span>
                </NavLink>
                <NavLink to="/reports/journal-register" className={navItemClass}>
                  <FileText className="w-3.5 h-3.5 text-purple-500" />
                  <span>Journal Register</span>
                </NavLink>
              </div>
            )}
          </div>

          {/* Section: Financial Statements */}
          <div className="space-y-1">
            <button
              onClick={() => toggleSection('reports')}
              className="w-full flex items-center justify-between text-[11px] font-bold text-gray-500 uppercase tracking-wider px-2 py-1 hover:text-gray-700"
            >
              <span>Financial Statements</span>
              {openSections.reports ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </button>
            {openSections.reports && (
              <div className="pl-2 space-y-1">
                <NavLink to="/reports/ledger-wise" className={navItemClass}>
                  <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Ledger-wise Report</span>
                </NavLink>
                <NavLink to="/reports/trial-balance" className={navItemClass}>
                  <Scale className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Trial Balance</span>
                </NavLink>
                <NavLink to="/reports/profit-loss" className={navItemClass}>
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Profit & Loss A/c</span>
                </NavLink>
                <NavLink to="/reports/balance-sheet" className={navItemClass}>
                  <Landmark className="w-3.5 h-3.5 text-blue-700" />
                  <span>Balance Sheet</span>
                </NavLink>
                <NavLink to="/reports/cash-book" className={navItemClass}>
                  <Wallet className="w-3.5 h-3.5 text-amber-600" />
                  <span>Cash Book</span>
                </NavLink>
                <NavLink to="/reports/bank-book" className={navItemClass}>
                  <Landmark className="w-3.5 h-3.5 text-sky-600" />
                  <span>Bank Book</span>
                </NavLink>
                <NavLink to="/reports/customer-outstanding" className={navItemClass}>
                  <AlertCircle className="w-3.5 h-3.5 text-red-500" />
                  <span>Customer Outstanding</span>
                </NavLink>
                <NavLink to="/reports/supplier-outstanding" className={navItemClass}>
                  <AlertCircle className="w-3.5 h-3.5 text-orange-500" />
                  <span>Supplier Outstanding</span>
                </NavLink>
              </div>
            )}
          </div>
        </div>
      </aside>
      );
};

      export default Sidebar;
