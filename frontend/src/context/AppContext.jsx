import React, { createContext, useContext, useState, useEffect } from 'react';
import ApiService from '../models/ApiService';
import LocalData from '../models/LocalData';
import toast from 'react-hot-toast';

const AppContext = createContext();

const DEFAULT_COMPANY = {
  companyName: 'Tally Prime Solutions',
  financialYear: '2026-2027',
  currencySymbol: '₹',
  gstin: '',
  city: 'Mumbai',
  state: 'Maharashtra',
  mobileNumber: '',
  email: ''
};

export const AppProvider = ({ children }) => {
  const [company, setCompanyState] = useState(() => {
      return LocalData.getCompany() || DEFAULT_COMPANY;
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
    const [selectedFY, setSelectedFY] = useState(() => {
      const savedCompany = LocalData.getCompany();
      return savedCompany?.financialYear || LocalData.getActiveFY() || '2026-2027';
    });
    const [loading, setLoading] = useState(false);

    // Sync company state and persist to localStorage
    const setCompany = (valueOrUpdater) => {
      setCompanyState((prev) => {
        const next = typeof valueOrUpdater === 'function' ? valueOrUpdater(prev) : valueOrUpdater;
        if (next) {
          LocalData.setCompany(next);
        }
        return next;
      });
    };

    // Fetch Fiscal Years from Database
    const fetchFiscalYears = async () => {
      try {
        const res = await ApiService.getFiscalYears();
        if (res && res.data && res.data.length > 0) {
          setFiscalYears(res.data);
          const activeItem = res.data.find(fy => fy.isActive);
          if (activeItem) {
            setSelectedFY(activeItem.year);
            setCompanyState(prev => {
              const next = { ...prev, financialYear: activeItem.year };
              if (LocalData.getCompany()) {
                LocalData.setCompany(next);
              }
              return next;
            });
          }
        }
      } catch (err) {
        console.error('Failed to load fiscal years:', err);
      }
    };

    useEffect(() => {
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
  const loginUser = (userData, token, companyData) => {
    if (token) LocalData.setToken(token);
    LocalData.setLoggedInfo(userData);
    setUser(userData);
    if (companyData) {
      LocalData.setCompany(companyData);
      setCompanyState(companyData);
      if (companyData.financialYear) {
        setSelectedFY(companyData.financialYear);
        LocalData.setActiveFY(companyData.financialYear);
      }
    }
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
