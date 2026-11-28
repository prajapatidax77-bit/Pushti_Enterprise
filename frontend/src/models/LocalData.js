// LocalData.js - SessionStorage & LocalStorage Helper
// Auth credentials (user, token) are strictly stored in sessionStorage
// so closing Google Chrome requires the user to log in again.

// Immediate cleanup of any old persistent auth data from localStorage
try {
  if (typeof window !== "undefined") {
    localStorage.removeItem("tally_token");
    localStorage.removeItem("tally_user");
  }
} catch (_) { }

const LocalData = {
  // User Authentication Info (stored in sessionStorage for browser session security)
  getLoggedInfo: () => {
    try {
      const data = sessionStorage.getItem("tally_user");
      return data ? JSON.parse(data) : null;
    } catch {
      return null;
    }
  },

  setLoggedInfo: (data) => {
    try {
      const value = typeof data === "string" ? data : JSON.stringify(data);
      sessionStorage.setItem("tally_user", value);
      // Ensure legacy localStorage is clean
      localStorage.removeItem("tally_user");
    } catch (e) {
      console.error("LocalData setLoggedInfo error:", e);
    }
  },

  // JWT Token (stored in sessionStorage)
  getToken: () => {
    try {
      return sessionStorage.getItem("tally_token") || "";
    } catch {
      return "";
    }
  },

  setToken: (token) => {
    try {
      sessionStorage.setItem("tally_token", token);
      // Ensure legacy localStorage is clean
      localStorage.removeItem("tally_token");
    } catch (e) {
      console.error("LocalData setToken error:", e);
    }
  },

  clearSession: () => {
    try {
      sessionStorage.removeItem("tally_token");
      sessionStorage.removeItem("tally_user");
      localStorage.removeItem("tally_token");
      localStorage.removeItem("tally_user");
    } catch (e) {
      console.error("LocalData clearSession error:", e);
    }
  },

  // Active Financial Year (can stay in localStorage as preference)
  getActiveFY: () => {
    try {
      return localStorage.getItem("tally_fy") || "2026-2027";
    } catch {
      return "2026-2027";
    }
  },

  setActiveFY: (fy) => {
    try {
      localStorage.setItem("tally_fy", fy);
    } catch (e) {
      console.error("LocalData setActiveFY error:", e);
    }
  },

  // Company Information (can stay in localStorage as preference)
  getCompany: () => {
    try {
      const comp = localStorage.getItem("tally_company");
      return comp ? JSON.parse(comp) : null;
    } catch {
      return null;
    }
  },

  setCompany: (comp) => {
    try {
      const value = typeof comp === "string" ? comp : JSON.stringify(comp);
      localStorage.setItem("tally_company", value);
    } catch (e) {
      console.error("LocalData setCompany error:", e);
    }
  }
};

export default LocalData;
