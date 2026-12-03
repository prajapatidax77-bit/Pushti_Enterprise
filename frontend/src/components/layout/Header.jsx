import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import LocalData from '../../models/LocalData';
import toast from 'react-hot-toast';
import {
  Building2,
  Calendar,
  Layers,
  LogOut,
  Settings,
  Users,
  ChevronDown,
  Phone,
  Mail,
  User as UserIcon,
  ShieldCheck,
  Sparkles,
  ExternalLink,
  Menu,
  X
} from 'lucide-react';

const Header = ({ onToggleMobileMenu, isMobileMenuOpen }) => {
  const {
    company,
    currentDate,
    selectedFY,
    fiscalYears,
    activateFiscalYear,
    user,
    logoutUser
  } = useApp();
  const companyInfo = LocalData.getCompany() || company;
  const navigate = useNavigate();

  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsRef = useRef(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target)) {
        setSettingsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const shortcuts = [
    { key: 'F4', label: 'Contra', path: '/reports/cash-book', color: 'hover:border-indigo-400' },
    { key: 'F5', label: 'Payment', path: '/vouchers/payment', color: 'hover:border-amber-400' },
    { key: 'F6', label: 'Receipt', path: '/vouchers/receipt', color: 'hover:border-emerald-400' },
    { key: 'F7', label: 'Journal', path: '/vouchers/journal', color: 'hover:border-purple-400' },
    { key: 'F8', label: 'Sales', path: '/vouchers/sales', color: 'hover:border-teal-400' },
    { key: 'F9', label: 'Purchase', path: '/vouchers/purchase', color: 'hover:border-rose-400' },
  ];

  // User initials for avatar badge
  const userInitials = user?.firstName
    ? `${user.firstName[0]}${user.lastName ? user.lastName[0] : ''}`.toUpperCase()
    : (user?.name || user?.username || 'AD').slice(0, 2).toUpperCase();

  const displayName = user?.firstName
    ? `${user.firstName} ${user.lastName || ''}`.trim()
    : (user?.name || user?.username || 'Administrator');

  return (
    <header className="bg-gradient-to-r from-[#061E33] via-[#0A3D62] to-[#0D4B78] text-white select-none border-b border-[#0A3554] shadow-md sticky top-0 z-40">
      {/* Top Application Bar */}
      <div className="flex items-center justify-between px-2.5 sm:px-4 py-2 sm:py-2.5 gap-2">
        {/* Left: Hamburger (Mobile) + Company Branding */}
        <div className="flex items-center space-x-2 sm:space-x-3 min-w-0">
          {/* Mobile Menu Hamburger Button */}
          <button
            type="button"
            onClick={onToggleMobileMenu}
            className="md:hidden p-1.5 rounded-lg bg-white/10 hover:bg-white/20 active:bg-white/25 text-white transition flex items-center justify-center cursor-pointer flex-shrink-0"
            title="Toggle Navigation Menu"
          >
            {isMobileMenuOpen ? <X className="w-4 h-4 text-sky-300" /> : <Menu className="w-4 h-4 text-sky-300" />}
          </button>

          <button
            onClick={() => navigate('/profile-master')}
            title="Click to view & edit Company Profile"
            className="group flex items-center space-x-2 sm:space-x-2.5 bg-white/10 hover:bg-white/15 active:bg-white/20 px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg border border-white/15 hover:border-sky-400/50 transition-all shadow-inner cursor-pointer text-left min-w-0"
          >
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-gradient-to-br from-sky-400/30 to-blue-600/40 border border-sky-400/40 flex items-center justify-center text-sky-200 group-hover:text-white transition flex-shrink-0">
              <Building2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex items-center space-x-1.5">
                <span className="text-white font-bold text-xs tracking-wider font-mono truncate max-w-[110px] xs:max-w-[150px] sm:max-w-[220px] md:max-w-none">
                  {companyInfo?.companyName || 'Tally Prime Solutions'}
                </span>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse flex-shrink-0" title="System Online" />
              </div>
              <span className="text-[10px] text-sky-200/80 font-medium leading-none hidden sm:block truncate">
                {companyInfo?.city ? `${companyInfo.city}, ${companyInfo.state || 'India'}` : 'Accounting ERP'}
              </span>
            </div>
          </button>

          {/* Quick Contact Badge if available */}
            {(companyInfo?.mobileNumber || companyInfo?.phone) && (
              <div className="hidden lg:flex items-center space-x-1.5 text-sky-200 bg-black/20 px-2.5 py-1 rounded-md border border-white/10 text-[11px] flex-shrink-0">
                <Phone className="w-3 h-3 text-sky-400" />
                <span className="font-mono">{companyInfo.mobileNumber || companyInfo.phone}</span>
              </div>
            )}
            { companyInfo?.email && (
              <div className="hidden xl:flex items-center space-x-1.5 text-sky-200 bg-black/20 px-2.5 py-1 rounded-md border border-white/10 text-[11px] flex-shrink-0">
                <Mail className="w-3 h-3 text-sky-400" />
                <span>{companyInfo.email}</span>
              </div>
            )}
        </div>

        {/* Right: Financial Year, Date, Settings & Profile */}
        <div className="flex items-center space-x-1.5 sm:space-x-3 flex-shrink-0">
          {/* Financial Year Selector Badge */}
          {/* <div className="flex items-center space-x-1 sm:space-x-1.5 bg-[#051A2B]/80 hover:bg-[#051A2B] px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg border border-sky-500/30 hover:border-sky-400 transition shadow-inner">
                              <Layers className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-cyan-400 flex-shrink-0" />
                              <span className="text-gray-300 font-semibold text-[10px] sm:text-[11px] uppercase tracking-wider hidden xs:inline">FY:</span>
                              <select
                                value={selectedFY}
                                onChange={(e) => activateFiscalYear(e.target.value)}
                                title="Active Financial Year"
                                className="bg-transparent text-white font-bold font-mono text-[11px] sm:text-xs cursor-pointer outline-none tracking-wide"
                              >
                                {fiscalYears && fiscalYears.length > 0 ? (
                                  fiscalYears.map((fy) => (
                                    <option key={fy._id || fy.year} value={fy.year} className="bg-[#0A3D62] text-white">
                                      {fy.year}
                                    </option>
                                  ))
                                ) : (
                                  <option value={selectedFY} className="bg-[#0A3D62] text-white">
                                    {selectedFY}
                                  </option>
                                )}
                              </select>
                            </div> */}

          {/* Live Date Pill */}
          <div className="hidden md:flex items-center space-x-1.5 bg-black/20 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg border border-white/10 text-xs">
            <Calendar className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
            <span className="text-gray-200 font-medium font-mono text-xs">{currentDate}</span>
          </div>

          {/* Settings & User Profile Dropdown Button */}
          <div className="relative" ref={settingsRef}>
            <button
              onClick={() => setSettingsOpen(prev => !prev)}
              className="flex items-center space-x-1.5 sm:space-x-2 bg-white/10 hover:bg-white/15 active:bg-white/20 border border-white/15 hover:border-sky-400/50 p-1 sm:px-2.5 sm:py-1 rounded-lg transition-all cursor-pointer shadow-sm text-left group"
              title="Settings & Profile"
            >
              {/* User Avatar with Initials */}
              <div className="relative flex-shrink-0">
                <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-gradient-to-tr from-sky-500 to-indigo-600 text-white font-bold text-[10px] sm:text-[11px] flex items-center justify-center border border-white/20 shadow-xs">
                  {userInitials}
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 border border-[#0A3D62]" />
              </div>

              {/* User Name & Handle (hidden on mobile, visible on sm and up) */}
              <div className="hidden sm:flex flex-col text-left">
                <span className="font-semibold text-white text-xs leading-tight group-hover:text-sky-200 transition truncate max-w-[100px] md:max-w-none">
                  {displayName}
                </span>
                {user?.username && (
                  <span className="text-[10px] text-sky-300/90 font-mono leading-none">
                    @{user.username}
                  </span>
                )}
              </div>

              {/* Settings Gear Icon & Chevron */}
              <div className="flex items-center space-x-0.5 sm:space-x-1 pl-0.5 sm:pl-1 sm:border-l border-white/15 text-sky-200 group-hover:text-white transition">
                <Settings className={`w-3.5 h-3.5 transition-transform duration-200 ${settingsOpen ? 'rotate-90 text-white' : ''}`} />
                <ChevronDown className={`w-3 h-3 transition-transform duration-200 hidden sm:block ${settingsOpen ? 'rotate-180' : ''}`} />
              </div>
            </button>

            {/* Dropdown Menu Modal */}
            {settingsOpen && (
              <div className="absolute right-0 mt-2 w-56 bg-white text-gray-800 rounded-xl shadow-2xl border border-gray-200 py-1.5 z-50 text-xs animate-in fade-in zoom-in-95 duration-100">
                {/* User Info Header */}
                <div className="px-3.5 py-2.5 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-blue-50/40">
                  <div className="flex items-center space-x-2.5">
                    <div className="w-8 h-8 rounded-full bg-[#0A3D62] text-white font-bold text-xs flex items-center justify-center shadow-xs">
                      {userInitials}
                    </div>
                    <div className="overflow-hidden">
                      <p className="font-bold text-gray-900 truncate leading-tight">{displayName}</p>
                      <p className="text-[11px] text-[#0A3D62] font-mono">@{user?.username || 'admin'}</p>
                    </div>
                  </div>
                </div>

                {/* Navigation Options */}
                <div className="p-1 space-y-0.5">
                  <button
                    onClick={() => {
                      setSettingsOpen(false);
                      navigate('/profile-master');
                    }}
                    className="w-full flex items-center space-x-2.5 px-3 py-2 rounded-lg hover:bg-sky-50 text-gray-700 hover:text-[#0A3D62] transition cursor-pointer text-left"
                  >
                    <div className="w-7 h-7 rounded-md bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
                      <Building2 className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="font-semibold block text-gray-800">Profile Master</span>
                      <span className="text-[10px] text-gray-400 block leading-none">Company details & info</span>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      setSettingsOpen(false);
                      navigate('/user-master');
                    }}
                    className="w-full flex items-center space-x-2.5 px-3 py-2 rounded-lg hover:bg-sky-50 text-gray-700 hover:text-[#0A3D62] transition cursor-pointer text-left"
                  >
                    <div className="w-7 h-7 rounded-md bg-indigo-50 text-indigo-600 flex items-center justify-center flex-shrink-0">
                      <Users className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="font-semibold block text-gray-800">User Master</span>
                      <span className="text-[10px] text-gray-400 block leading-none">Manage logins & users</span>
                    </div>
                  </button>
                </div>

                {/* Logout Action */}
                <div className="border-t border-gray-100 p-1 mt-1">
                  <button
                    onClick={() => {
                      setSettingsOpen(false);
                      logoutUser();
                      toast.success('Logged out successfully');
                      navigate('/login');
                    }}
                    className="w-full flex items-center space-x-2.5 px-3 py-2 rounded-lg hover:bg-red-50 text-red-600 transition cursor-pointer text-left"
                  >
                    <div className="w-7 h-7 rounded-md bg-red-50 text-red-600 flex items-center justify-center flex-shrink-0">
                      <LogOut className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="font-bold block text-red-600">Logout</span>
                      <span className="text-[10px] text-red-400 block leading-none">End your current session</span>
                    </div>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Quick Voucher Shortcuts Bar (Tally-Style F-Keys) */}
      <div className="bg-[#041726] px-4 py-1.5 flex items-center justify-between border-t border-[#07243B] text-xs shadow-inner">
        <div className="flex items-center space-x-2 overflow-x-auto">
          <span className="text-[10px] uppercase tracking-wider text-sky-400/80 font-bold mr-1 flex items-center space-x-1">
            <Sparkles className="w-3 h-3 text-amber-400" />
            <span>Vouchers:</span>
          </span>
          {shortcuts.map((sc) => (
            <button
              key={sc.key}
              onClick={() => navigate(sc.path)}
              className="flex items-center space-x-1.5 px-2.5 py-0.5 rounded-md bg-[#082842] hover:bg-[#0E3D64] border border-[#0F3E64] hover:border-sky-400 text-gray-200 hover:text-white transition-all text-xs font-mono font-medium shadow-xs cursor-pointer"
              title={`Press ${sc.key} to open ${sc.label}`}
            >
              <span className="text-amber-400 font-bold bg-black/40 px-1 rounded text-[10px] border border-amber-500/20">
                {sc.key}
              </span>
              <span className="text-[11px] font-sans font-medium">{sc.label}</span>
            </button>
          ))}
        </div>

        {/* Global Keyboard Hints */}
        <div className="text-[11px] text-gray-400 hidden lg:flex items-center space-x-3 font-medium">
          <span>
            <kbd className="bg-white/10 px-1.5 py-0.5 rounded text-white font-mono text-[10px] border border-white/10">Alt+A</kbd> Add
          </span>
          <span>
            <kbd className="bg-white/10 px-1.5 py-0.5 rounded text-white font-mono text-[10px] border border-white/10">Alt+P</kbd> Print
          </span>
          <span>
            <kbd className="bg-white/10 px-1.5 py-0.5 rounded text-white font-mono text-[10px] border border-white/10">Esc</kbd> Back
          </span>
        </div>
      </div>
    </header>
  );
};

export default Header;
