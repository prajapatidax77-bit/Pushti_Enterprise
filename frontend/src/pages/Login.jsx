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
  CheckCircle2,
  ShieldCheck,
  ArrowRight,
  Sparkles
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

  return (
    <div className="min-h-screen bg-[#F0F4F8] flex flex-col justify-center items-center px-4 py-8 select-none">
      {/* Top Tally Branding */}
      <div className="text-center mb-6">
        <div className="inline-flex items-center justify-center space-x-2 bg-[#0A3D62] text-white px-5 py-2.5 rounded-lg shadow-md mb-2">
          <Building2 className="w-5 h-5 text-sky-400" />
          <span className="text-lg font-bold tracking-wider font-mono">
            {company?.companyName || 'TALLY PRIME'}
          </span>
        </div>
        <p className="text-xs text-gray-500 font-medium tracking-wide">
          Double-Entry Accounting & Business Management ERP
        </p>
      </div>

      {/* Main Login Card */}
      <div className="w-full max-w-md bg-white rounded-xl shadow-xl border border-gray-200 overflow-hidden">
        {/* Card Header */}
        <div className="bg-gradient-to-r from-[#0A3D62] to-[#12588c] px-6 py-5 text-white">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold tracking-tight">System Login</h2>
              <p className="text-xs text-sky-100 mt-0.5">Sign in to access your company accounts</p>
            </div>
            <div className="bg-white/10 p-2.5 rounded-full border border-white/20">
              <ShieldCheck className="w-6 h-6 text-sky-300" />
            </div>
          </div>
        </div>

        {/* Card Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start space-x-2">
              <div className="w-1.5 h-1.5 rounded-full bg-red-500 mt-1.5 flex-shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Username Field */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              Username <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                <User className="w-4 h-4" />
              </div>
              <input
                type="text"
                autoFocus
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter username (e.g. admin)"
                className="w-full pl-9 pr-3 py-2 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1976D2] focus:border-[#1976D2] outline-none transition"
              />
            </div>
          </div>

          {/* Password Field */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              Password <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                <Lock className="w-4 h-4" />
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full pl-9 pr-10 py-2 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1976D2] focus:border-[#1976D2] outline-none transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 focus:outline-none"
                tabIndex="-1"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Session Security Indicator */}
          <div className="flex items-center justify-between pt-0.5 text-[11px] text-gray-500">
            <span className="flex items-center space-x-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Browser session security active</span>
            </span>
            <span className="text-gray-400">Auto-expires on close</span>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 bg-[#0A3D62] hover:bg-[#082e4a] text-white py-2.5 px-4 rounded-lg text-xs font-bold tracking-wide flex items-center justify-center space-x-2 shadow-sm transition disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <span>Sign In to Tally</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      </div>

      {/* Footer Info */}
      <div className="text-center mt-6 text-[11px] text-gray-500">
        <p>Tally Prime ERP &copy; {new Date().getFullYear()} - Secure Accounting Portal</p>
      </div>
    </div>
  );
};

export default Login;
