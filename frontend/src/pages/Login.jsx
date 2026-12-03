import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import ApiService from '../models/ApiService';
import LocalData from '../models/LocalData';
import toast from 'react-hot-toast';
import {
  Lock,
  User,
  Eye,
  EyeOff,
  Building2,
  ShieldCheck,
  ArrowRight,
  AlertCircle,
  BarChart3,
  Receipt,
  Layers,
  Phone,
  Mail
} from 'lucide-react';

const Login = () => {
  const { loginUser, company } = useApp();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!username.trim() || !password.trim()) {
      setErrorMsg('Please enter both username and password');
      toast.error('Username and password are required');
      return;
    }

    setLoading(true);
    try {
      const res = await ApiService.login({
        username: username.trim(),
        password: password.trim()
      });

      if (res && res.success && res.data) {
        const { company: loginCompany, ...userData } = res.data;
        let companyData = loginCompany || res.company || null;

        if (res.data.token) {
          LocalData.setToken(res.data.token);
        }

        if (!companyData) {
          try {
            const companyRes = await ApiService.getProfile();
            if (companyRes && companyRes.data) {
              companyData = companyRes.data;
            }
          } catch (companyErr) {
            console.error('Failed to load company profile at login:', companyErr);
          }
        }

        loginUser(userData, res.data.token, companyData);
        toast.success(`Welcome back, ${userData.firstName || userData.username}!`);
        navigate('/');
      } else {
        const msg = res?.message || 'Login failed';
        setErrorMsg(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Invalid credentials or server error';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleDemoFill = () => {
    setUsername('admin');
    setPassword('admin');
    setErrorMsg('');
  };

  const companyDisplayName = company?.companyName || 'TALLY PRIME';
  const companyLocation = company?.city
    ? `${company.city}${company.state ? `, ${company.state}` : ''}`
    : null;

  const features = [
    {
      icon: Receipt,
      title: 'Fast Voucher & GST Billing',
      desc: 'Sales, Purchase, Payment, Receipt & Journal entries'
    },
    {
      icon: BarChart3,
      title: 'Real-Time Financial Reports',
      desc: 'Day Book, Trial Balance, P&L & Balance Sheet'
    },
    {
      icon: Layers,
      title: 'Party & Ledger Control',
      desc: 'Customer/Supplier outstandings and bill-wise tracking'
    }
  ];

  return (
    <div className="min-h-screen relative overflow-hidden bg-[#EEF3F9] flex flex-col justify-center items-center px-4 py-8 sm:px-6 select-none">
      {/* Subtle Ambient Background Accents */}
      <div
        className="pointer-events-none absolute inset-0 opacity-45"
        style={{
          backgroundImage:
            'radial-gradient(#cbd5e1 1px, transparent 1px)',
          backgroundSize: '24px 24px'
        }}
      />
      <div className="pointer-events-none absolute -top-28 -left-28 w-96 h-96 rounded-full bg-sky-300/25 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-28 -right-28 w-96 h-96 rounded-full bg-[#0A3D62]/15 blur-3xl" />

      {/* Main Split Card */}
      <div className="relative z-10 w-full max-w-4xl bg-white rounded-2xl shadow-[0_20px_60px_-15px_rgba(10,61,98,0.22)] border border-slate-200/90 overflow-hidden grid grid-cols-1 md:grid-cols-12">
        {/* Left Brand & ERP Overview Panel */}
        <div className="md:col-span-5 bg-gradient-to-br from-[#05192B] via-[#0A3D62] to-[#0E4E7D] text-white p-7 sm:p-8 flex flex-col justify-between relative overflow-hidden">
          <div className="pointer-events-none absolute -right-14 -top-14 w-48 h-48 rounded-full bg-sky-400/10 border border-sky-300/10" />
          <div className="pointer-events-none absolute -left-16 -bottom-16 w-56 h-56 rounded-full bg-sky-500/10" />

          <div className="relative z-10">
            {/* Company Brand Pill */}
            <div className="inline-flex items-center space-x-2.5 bg-white/10 backdrop-blur-sm border border-white/15 px-3.5 py-2 rounded-xl mb-6 shadow-inner">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-sky-400/30 to-blue-600/40 border border-sky-300/30 flex items-center justify-center flex-shrink-0">
                <Building2 className="w-4 h-4 text-sky-300" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold tracking-wider font-mono uppercase truncate text-white">
                  {companyDisplayName}
                </p>
                {companyLocation && (
                  <p className="text-[10px] text-sky-200/80 truncate">{companyLocation}</p>
                )}
              </div>
            </div>

            <h1 className="text-2xl font-extrabold tracking-tight leading-snug text-white">
              Smart Accounting &amp; Business ERP
            </h1>
            <p className="text-xs text-sky-100/80 mt-2 leading-relaxed">
              Manage day-to-day vouchers, ledgers, billing, and statutory reports from one unified workspace.
            </p>

            {/* Feature Highlights */}
            <div className="mt-7 space-y-3.5 hidden md:block">
              {features.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="flex items-start space-x-3">
                    <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Icon className="w-4 h-4 text-sky-300" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-white">{item.title}</p>
                      <p className="text-[11px] text-sky-200/75 leading-snug">{item.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom Status & Contact Strip */}
          <div className="relative z-10 mt-6 md:mt-8 pt-4 border-t border-white/15 space-y-2">
            {(company?.mobileNumber || company?.email) && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-sky-100/85">
                {company?.mobileNumber && (
                  <span className="inline-flex items-center space-x-1 font-mono">
                    <Phone className="w-3 h-3 text-sky-300" />
                    <span>{company.mobileNumber}</span>
                  </span>
                )}
                {company?.email && (
                  <span className="inline-flex items-center space-x-1 truncate">
                    <Mail className="w-3 h-3 text-sky-300 flex-shrink-0" />
                    <span className="truncate">{company.email}</span>
                  </span>
                )}
              </div>
            )}
            <div className="flex items-center justify-between text-[11px] text-sky-200/80">
              <span className="inline-flex items-center space-x-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>System Ready</span>
              </span>

            </div>
          </div>
        </div>

        {/* Right Login Form Panel */}
        <div className="md:col-span-7 p-7 sm:p-10 flex flex-col justify-center bg-white">
          <div className="flex items-start justify-between mb-6">
            <div>
              <span className="inline-flex items-center space-x-1.5 text-[10px] font-bold uppercase tracking-wider text-[#0A3D62] bg-sky-50 border border-sky-200/80 px-2.5 py-1 rounded-full mb-2.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0A3D62]" />
                <span>Authorized Portal</span>
              </span>
              <h2 className="text-2xl font-bold text-slate-900 tracking-tight">System Login</h2>
              <p className="text-xs text-slate-500 mt-1">
                Enter your username and password to access your company accounts
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start space-x-2.5">
                <AlertCircle className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" />
                <span className="leading-relaxed">{errorMsg}</span>
              </div>
            )}

            {/* Username Field */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Username or Email <span className="text-red-500">*</span>
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 group-focus-within:text-[#0A3D62] transition-colors">
                  <User className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  autoFocus
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter username (e.g. admin)"
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm text-slate-900 bg-slate-50/70 focus:bg-white border border-slate-200 rounded-xl focus:ring-4 focus:ring-[#0A3D62]/10 focus:border-[#0A3D62] outline-none transition-all placeholder:text-slate-400 placeholder:text-xs"
                />
              </div>
            </div>

            {/* Password Field */}
            <div className="mt-4">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Password <span className="text-red-500">*</span>
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 group-focus-within:text-[#0A3D62] transition-colors">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-10 pr-11 py-2.5 text-sm text-slate-900 bg-slate-50/70 focus:bg-white border border-slate-200 rounded-xl focus:ring-4 focus:ring-[#0A3D62]/10 focus:border-[#0A3D62] outline-none transition-all placeholder:text-slate-400 placeholder:text-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-700 focus:outline-none cursor-pointer transition-colors"
                  tabIndex="-1"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Session Security Strip */}
            <div className="mt-4 flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 border border-slate-100 text-[11px] text-slate-500">
              <span className="flex items-center space-x-1.5 font-medium text-slate-600">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Browser session security active</span>
              </span>
              <span className="text-slate-400">Auto-expires on close</span>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full mt-5 bg-gradient-to-r from-[#0A3D62] to-[#12588c] hover:from-[#08304e] hover:to-[#0e4874] active:scale-[0.99] text-white py-3 px-4 rounded-xl text-xs font-bold tracking-wide flex items-center justify-center space-x-2 shadow-md shadow-[#0A3D62]/20 transition-all disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Signing In...</span>
                </>
              ) : (
                <>
                  <span>Sign In to Workspace</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Card Footer */}
          <div className="mt-7 pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
            <span>Tally Prime ERP &copy; {new Date().getFullYear()}</span>
            <span>Secure Accounting Portal</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
