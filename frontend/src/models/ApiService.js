import axios from "axios";
import LocalData from "./LocalData";
import toast from "react-hot-toast";

const rawApiUrl = import.meta.env.VITE_API_URL || "http://localhost:50000/api/v1";

export const API_URL = rawApiUrl.endsWith('/api/v1')
  ? rawApiUrl
  : `${rawApiUrl.replace(/\/$/, '')}/api/v1`;

let headers = {
  Api_Id: 222,
  "Content-Type": "application/json",
};

const setLoggedUser = (data) => {
  LocalData.setLoggedInfo(JSON.stringify(data));
};

// Internal Axios Instance configured with API_URL and interceptors
const client = axios.create({
  timeout: 15000,
});

client.interceptors.request.use(
  (config) => {
    const token = LocalData.getToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    Object.assign(config.headers, headers);
    return config;
  },
  (error) => Promise.reject(error)
);

client.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const msg = error.response?.data?.message || error.message || "API request failed";
    console.error("[ApiService Error]:", msg);
    toast.error(msg);
    return Promise.reject(error);
  }
);

const resolveUrl = (url) => {
  if (url.startsWith("http://") || url.startsWith("https://")) {
    return url;
  }
  const base = API_URL.endsWith("/") ? API_URL.slice(0, -1) : API_URL;
  const path = url.startsWith("/") ? url : `/${url}`;
  return `${base}${path}`;
};

const ApiService = {
  // ==========================================
  // DIRECT HTTP METHODS (for flexible API calls)
  // ==========================================
  get: (url, config = {}) => client.get(resolveUrl(url), config),
  post: (url, data, config = {}) => client.post(resolveUrl(url), data, config),
  put: (url, data, config = {}) => client.put(resolveUrl(url), data, config),
  delete: (url, config = {}) => client.delete(resolveUrl(url), config),

  // ==========================================
  // AUTHENTICATION & USER MANAGEMENT
  // ==========================================
  login: (data) => ApiService.post("/auth/login", data),
  getUsers: (params) => ApiService.get("/users", { params }),
  getUserById: (id) => ApiService.get(`/users/${id}`),
  createUser: (data) => ApiService.post("/users", data),
  updateUser: (id, data) => ApiService.put(`/users/${id}`, data),
  deleteUser: (id) => ApiService.delete(`/users/${id}`),
  getUser: () => ApiService.get("/auth/me"),

  // ==========================================
  // COMPANY PROFILE
  // ==========================================
  getProfile: () => ApiService.get("/company"),
  createOrUpdateProfile: (data) => ApiService.put("/company", data),
  getCompany: () => ApiService.get("/company"),
  updateCompany: (data) => ApiService.put("/company", data),

  // ==========================================
  // CUSTOMER MANAGEMENT
  // ==========================================
  createOrUpdateCustomer: (data) => ApiService.post("/customers", data),
  getCustomer: (params) => ApiService.get("/customers", { params }),
  deleteCustomer: (customerId) => ApiService.delete(`/customers/${customerId}`),

  // ==========================================
  // SUPPLIER MANAGEMENT
  // ==========================================
  createOrUpdateSupplier: (data) => ApiService.post("/suppliers", data),
  getSupplier: (params) => ApiService.get("/suppliers", { params }),
  deleteSupplier: (supplierId) => ApiService.delete(`/suppliers/${supplierId}`),

  // ==========================================
  // CHART OF ACCOUNTS & LEDGERS
  // ==========================================
  createOrUpdateLedger: (data) => ApiService.post("/ledgers", data),
  getLedger: (params) => ApiService.get("/ledgers", { params }),
  getLedgerById: (ledgerId) => ApiService.get(`/ledgers/${ledgerId}`),
  updateLedger: (ledgerId, data) => ApiService.put(`/ledgers/${ledgerId}`, data),
  deleteLedger: (ledgerId) => ApiService.delete(`/ledgers/${ledgerId}`),
  getAccountGroups: () => ApiService.get("/ledgers/groups/all"),

  // ==========================================
  // UNIVERSAL VOUCHERS
  // ==========================================
  createVoucher: (data) => ApiService.post("/vouchers", data),
  getVouchers: (params) => ApiService.get("/vouchers", { params }),
  getVoucherById: (voucherId) => ApiService.get(`/vouchers/${voucherId}`),
  updateVoucher: (voucherId, data) => ApiService.put(`/vouchers/${voucherId}`, data),
  deleteVoucher: (voucherId) => ApiService.delete(`/vouchers/${voucherId}`),
  getNextVoucherNumber: (type) => ApiService.get(`/vouchers/next-number/${type}`),
  getPendingBills: (partyId) => ApiService.get(`/vouchers/pending-bills/${partyId}`),

  // ==========================================
  // PURCHASE VOUCHER & REGISTER
  // ==========================================
  createPurchase: (data) =>
    ApiService.post("/vouchers", { ...data, voucherType: "Purchase" }),
  getPurchase: (params) => ApiService.get("/reports/register/purchase", { params }),
  getPurchaseById: (purchaseId) => ApiService.get(`/vouchers/${purchaseId}`),
  updatePurchase: (purchaseId, data) => ApiService.put(`/vouchers/${purchaseId}`, data),
  deletePurchase: (purchaseId) => ApiService.delete(`/vouchers/${purchaseId}`),
  getNextPurchaseInvoiceNumber: () => ApiService.get("/vouchers/next-number/Purchase"),
  getPurchasesByDateRange: (startDate, endDate, supplierId) =>
    ApiService.get("/reports/register/purchase", {
      params: { startDate, endDate, supplierId },
    }),

  // ==========================================
  // SALES VOUCHER & REGISTER
  // ==========================================
  createSale: (data) =>
    ApiService.post("/vouchers", { ...data, voucherType: "Sales" }),
  getSale: (params) => ApiService.get("/reports/register/sales", { params }),
  getSaleById: (saleId) => ApiService.get(`/vouchers/${saleId}`),
  updateSale: (saleId, data) => ApiService.put(`/vouchers/${saleId}`, data),
  deleteSale: (saleId) => ApiService.delete(`/vouchers/${saleId}`),
  getNextSaleInvoiceNumber: () => ApiService.get("/vouchers/next-number/Sales"),
  getSalesByDateRange: (startDate, endDate, customerId) =>
    ApiService.get("/reports/register/sales", {
      params: { startDate, endDate, customerId },
    }),

  // ==========================================
  // PAYMENT VOUCHER & REGISTER
  // ==========================================
  createPayment: (data) =>
    ApiService.post("/vouchers", { ...data, voucherType: "Payment" }),
  getPayment: (params) => ApiService.get("/reports/register/payment", { params }),
  getPaymentById: (paymentId) => ApiService.get(`/vouchers/${paymentId}`),
  updatePayment: (paymentId, data) => ApiService.put(`/vouchers/${paymentId}`, data),
  deletePayment: (paymentId) => ApiService.delete(`/vouchers/${paymentId}`),
  getNextPaymentNumber: () => ApiService.get("/vouchers/next-number/Payment"),

  // ==========================================
  // RECEIPT VOUCHER & REGISTER
  // ==========================================
  createReceipt: (data) =>
    ApiService.post("/vouchers", { ...data, voucherType: "Receipt" }),
  getReceipt: (params) => ApiService.get("/reports/register/receipt", { params }),
  getReceiptById: (receiptId) => ApiService.get(`/vouchers/${receiptId}`),
  updateReceipt: (receiptId, data) => ApiService.put(`/vouchers/${receiptId}`, data),
  deleteReceipt: (receiptId) => ApiService.delete(`/vouchers/${receiptId}`),
  getNextReceiptNumber: () => ApiService.get("/vouchers/next-number/Receipt"),

  // ==========================================
  // JOURNAL VOUCHER & REGISTER
  // ==========================================
  createJournal: (data) =>
    ApiService.post("/vouchers", { ...data, voucherType: "Journal" }),
  getJournal: (params) => ApiService.get("/reports/register/journal", { params }),
  getJournalById: (journalId) => ApiService.get(`/vouchers/${journalId}`),
  updateJournal: (journalId, data) => ApiService.put(`/vouchers/${journalId}`, data),
  deleteJournal: (journalId) => ApiService.delete(`/vouchers/${journalId}`),
  getNextJournalNumber: () => ApiService.get("/vouchers/next-number/Journal"),

  // ==========================================
  // ACCOUNT BOOKS & DAY BOOK
  // ==========================================
  getDayBook: (params) => ApiService.get("/reports/day-book", { params }),
  getCashBook: (params) => ApiService.get("/reports/cash-book", { params }),
  getBankBook: (params) => ApiService.get("/reports/bank-book", { params }),

  // ==========================================
  // FINANCIAL STATEMENTS
  // ==========================================
  getTrialBalance: (params) => ApiService.get("/reports/trial-balance", { params }),
  getProfitLoss: (params) => ApiService.get("/reports/profit-loss", { params }),
  getBalanceSheet: (params) => ApiService.get("/reports/balance-sheet", { params }),

  // ==========================================
  // LEDGER STATEMENTS & OUTSTANDINGS
  // ==========================================
  getCustomerLedger: (customerId, params) =>
    ApiService.get(`/reports/customer-ledger/${customerId}`, { params }),
  getSupplierLedger: (supplierId, params) =>
    ApiService.get(`/reports/supplier-ledger/${supplierId}`, { params }),
  getCustomerOutstanding: (params) =>
    ApiService.get("/reports/customer-outstanding", { params }),
  getSupplierOutstanding: (params) =>
    ApiService.get("/reports/supplier-outstanding", { params }),

  // ==========================================
  // RESTAURANT / PROFILE MASTER ALIASES
  // ==========================================
  createOrUpdateRestaurant: (data) => ApiService.post("/company", data),
  updateRestaurantProfile: (restaurant_id, data) => ApiService.put(`/company/${restaurant_id}`, data),
  getRestaurantById: (restaurant_id) => ApiService.get(`/company/${restaurant_id}`),

  // ==========================================
  // BILLING & INVOICING
  // ==========================================
  getBilling: () => ApiService.get("/billing"),
  createBilling: (data) => ApiService.post("/billing", data),
  bulkCreateBilling: (items) => ApiService.post("/billing/bulk", { items }),
  updateBilling: (id, data) => ApiService.put(`/billing/${id}`, data),
  deleteBilling: (id) => ApiService.delete(`/billing/${id}`),
  clearAllBilling: () => ApiService.delete("/billing"),

  // ==========================================
  // FISCAL YEAR & SETTINGS
  // ==========================================
  getFiscalYears: () => ApiService.get("/fiscal-years"),
  createFiscalYear: (data) => ApiService.post("/fiscal-years", data),
  activateFiscalYear: (id) => ApiService.put(`/fiscal-years/${id}/activate`),
  deleteFiscalYear: (id) => ApiService.delete(`/fiscal-years/${id}`),
  createOrUpdateFiscalYear: (data) => ApiService.put("/company", data),
};

export { setLoggedUser };
export default ApiService;
