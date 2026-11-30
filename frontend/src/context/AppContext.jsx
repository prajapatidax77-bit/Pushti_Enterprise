import React, { createContext, useContext, useState, useEffect } from 'react';
import ApiService from '../models/ApiService';
import LocalData from '../models/LocalData';
import toast from 'react-hot-toast';

const AppContext = createContext();

export const AppProvider = ({ children }) => {
  const [company, setCompany] = useState({
    companyName: 'Rolex Prime',
    financialYear: '2025-2026',
    currencySymbol: '₹',
    gstin: '',
    city: 'Mumbai',
    state: 'Maharashtra'
  });

  const [user, setUser] = useState(() => {
    try {
      const saved = LocalData.getLoggedInfo();
      const token = LocalData.getToken();
      if (saved && token) {
        return saved;
      }
      return null;
    } catch {
      return null;
    }
  });

  const [currentDate] = useState(() => {
    return new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  });

  const [fiscalYears, setFiscalYears] = useState([]);
  const [selectedFY, setSelectedFY] = useState('2025-2026');
  const [loading, setLoading] = useState(false);

  // Fetch Fiscal Years from Database
  const fetchFiscalYears = async () => {
    try {
      const res = await ApiService.getFiscalYears();
      if (res && res.data && res.data.length > 0) {
        setFiscalYears(res.data);
        const activeItem = res.data.find(fy => fy.isActive);
        if (activeItem) {
          setSelectedFY(activeItem.year);
          setCompany(prev => ({ ...prev, financialYear: activeItem.year }));
        }
      }
    } catch (err) {
      console.error('Failed to load fiscal years:', err);
    }
  };

  // Fetch Company Profile
  const fetchCompany = async () => {
    try {
      const res = await ApiService.getProfile();
      if (res && res.data) {
        setCompany(res.data);
        if (res.data.financialYear) {
          setSelectedFY(res.data.financialYear);
        }
      }
    } catch (err) {
      console.error('Failed to load company profile:', err);
    }
  };

  useEffect(() => {
    fetchCompany();
    fetchFiscalYears();
  }, []);

  // Activate Fiscal Year by year string or ID
  const activateFiscalYear = async (yearOrId) => {
    try {
      const item = fiscalYears.find(fy => fy.year === yearOrId || fy._id === yearOrId);
      const targetId = item ? item._id : yearOrId;
      const targetYear = item ? item.year : yearOrId;

      const res = await ApiService.activateFiscalYear(targetId);
      if (res && res.success) {
        toast.success(`Fiscal Year ${targetYear} activated!`);
        if (res.data) {
          setFiscalYears(res.data);
        } else {
          setFiscalYears(prev => prev.map(fy => ({
            ...fy,
            isActive: fy.year === targetYear || fy._id === targetId
          })));
        }
        setSelectedFY(targetYear);
        setCompany(prev => ({ ...prev, financialYear: targetYear }));
      }
    } catch (err) {
      console.error('Failed to activate fiscal year:', err);
      toast.error('Failed to activate fiscal year');
    }
  };

  // User Authentication
  const loginUser = (userData, token) => {
    if (token) LocalData.setToken(token);
    LocalData.setLoggedInfo(userData);
    setUser(userData);
  };

  const logoutUser = () => {
    LocalData.clearSession();
    setUser(null);
  };

  return (
    <AppContext.Provider value={{
      company,
      setCompany,
      user,
      setUser,
      loginUser,
      logoutUser,
      isAuthenticated: Boolean(user && user.username && LocalData.getToken()),
      currentDate,
      fiscalYears,
      setFiscalYears,
      fetchFiscalYears,
      selectedFY,
      setSelectedFY,
      activateFiscalYear,
      loading,
      setLoading
    }}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => useContext(AppContext);
