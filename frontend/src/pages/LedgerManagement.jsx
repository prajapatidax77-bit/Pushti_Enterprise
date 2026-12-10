import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { formatCurrency, formatDate, formatInputDate, getBalanceBadge } from '../utils/formatters';
import { exportToExcel } from '../utils/exportUtils';
import {
  BookOpen,
  Plus,
  Search,
  FileSpreadsheet,
  Edit,
  Trash2,
  Eye,
  X,
  RefreshCw,
  FolderTree
} from 'lucide-react';
import toast from 'react-hot-toast';
import SearchableSelect from '../components/common/SearchableSelect';

export const STATIC_ACCOUNT_GROUPS = [
  {
    category: 'Current Liabilities (Payables & Creditors)',
    groups: [
      { name: 'Sundry Creditors', nature: 'Liabilities', hint: 'Suppliers / Vendors / Trade Payables' },
      { name: 'Duties & Taxes', nature: 'Liabilities', hint: 'GST (CGST/SGST/IGST), TDS, TCS, Tax' },
      { name: 'Capital Account', nature: 'Liabilities', hint: "Owner Equity / Proprietor Capital / Drawings" },
      { name: 'Current Liabilities', nature: 'Liabilities', hint: 'Short-term Liabilities / Outstanding Dues' },
      { name: 'Loans (Liability)', nature: 'Liabilities', hint: 'Bank Borrowings / Secured & Unsecured Loans' },
      { name: 'Bank OD A/c', nature: 'Liabilities', hint: 'Bank Overdraft / Cash Credit (CC Limit)' },
      { name: 'Provisions', nature: 'Liabilities', hint: 'Provision for Tax / Audit / Depreciation' },
      { name: 'Reserves & Surplus', nature: 'Liabilities', hint: 'Retained Earnings / General Reserves' }
    ]
  },
  {
    category: 'Current Assets (Receivables, Cash & Bank)',
    groups: [
      { name: 'Sundry Debtors', nature: 'Assets', hint: 'Customers / Buyers / Trade Receivables' },
      { name: 'Cash-in-Hand', nature: 'Assets', hint: 'Cash A/c / Petty Cash' },
      { name: 'Bank Accounts', nature: 'Assets', hint: 'Savings A/c / Current Bank A/c' },
      { name: 'Fixed Assets', nature: 'Assets', hint: 'Machinery / Vehicles / Land / Computers / Equipment' },
      { name: 'Current Assets', nature: 'Assets', hint: 'Short-term Assets / Prepaid Expenses' },
      { name: 'Investments', nature: 'Assets', hint: 'Fixed Deposits (FD) / Mutual Funds / Shares' },
      { name: 'Deposits (Asset)', nature: 'Assets', hint: 'Electricity Deposit / Rent Deposit / Security' },
      { name: 'Loans & Advances (Asset)', nature: 'Assets', hint: 'Employee Advances / Supplier Advances' },
      { name: 'Stock-in-Hand', nature: 'Assets', hint: 'Inventory / Finished Goods' }
    ]
  },
  {
    category: 'Expense Accounts (Purchases & Overheads)',
    groups: [
      { name: 'Purchase Accounts', nature: 'Expenses', hint: 'Goods Purchase / Raw Material Procurement' },
      { name: 'Direct Expenses', nature: 'Expenses', hint: 'Freight Inward / Factory Wages / Manufacturing' },
      { name: 'Indirect Expenses', nature: 'Expenses', hint: 'Rent / Office Salary / Electricity / Advertising' }
    ]
  },
  {
    category: 'Income Accounts (Sales & Revenues)',
    groups: [
      { name: 'Sales Accounts', nature: 'Income', hint: 'Revenue from Sales / Trading Invoices' },
      { name: 'Direct Income', nature: 'Income', hint: 'Service Receipts / Delivery Charges' },
      { name: 'Indirect Income', nature: 'Income', hint: 'Interest Received / Commission / Discounts' }
    ]
  },
  {
    category: 'Other Primary Groups',
    groups: [
      { name: 'Suspense A/c', nature: 'Liabilities', hint: 'Unidentified receipts or payments' },
      { name: 'Branch / Divisions', nature: 'Liabilities', hint: 'Inter-branch accounts' }
    ]
  }
];

const LedgerManagement = () => {
  const navigate = useNavigate();
  const [ledgers, setLedgers] = useState([]);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedGroup, setSelectedGroup] = useState('');

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [ledgerToDelete, setLedgerToDelete] = useState(null);

  const initialFormState = {
    name: '',
    groupName: 'Sundry Debtors',
    openingBalance: 0,
    openingBalanceType: 'Debit',
    openingBalanceDate: formatInputDate(new Date()),
    address: '',
    mobileNumber: '',
    email: '',
    gstin: '',
    panNumber: '',
    state: 'Maharashtra',
    stateCode: '27',
    bankAccountNumber: '',
    ifscCode: '',
    bankName: ''
  };
  const [formData, setFormData] = useState(initialFormState);
  const [editingId, setEditingId] = useState(null);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [ledgersRes, groupsRes] = await Promise.all([
        api.get('/ledgers', { params: { search, group: selectedGroup } }),
        api.get('/ledgers/groups')
      ]);
      if (ledgersRes.data) setLedgers(ledgersRes.data);
      if (groupsRes.data) setGroups(groupsRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [search, selectedGroup]);

  const handleOpenAdd = () => {
    setFormData(initialFormState);
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (l) => {
    setEditingId(l._id);
    setFormData({
      name: l.name,
      groupName: l.groupName,
      openingBalance: l.openingBalance,
      openingBalanceType: l.openingBalanceType,
      openingBalanceDate: formatInputDate(l.openingBalanceDate || l.createdAt),
      address: l.address || '',
      mobileNumber: l.mobileNumber || '',
      email: l.email || '',
      gstin: l.gstin || '',
      panNumber: l.panNumber || '',
      state: l.state || 'Maharashtra',
      stateCode: l.stateCode || '27',
      bankAccountNumber: l.bankAccountNumber || '',
      ifscCode: l.ifscCode || '',
      bankName: l.bankName || ''
    });
    setIsEditModalOpen(true);
  };

  const handleSubmitAdd = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error('Ledger name is required');
      return;
    }
    try {
      await api.post('/ledgers', formData);
      toast.success('Ledger created successfully');
      setIsAddModalOpen(false);
      fetchData();
    } catch (err) {
      // handled
    }
  };

  const handleSubmitEdit = async (e) => {
    e.preventDefault();
    try {
      await api.put(`/ledgers/${editingId}`, formData);
      toast.success('Ledger updated successfully');
      setIsEditModalOpen(false);
      fetchData();
    } catch (err) {
      // handled
    }
  };

  const handleDelete = async () => {
    if (!ledgerToDelete) return;
    try {
      await api.delete(`/ledgers/${ledgerToDelete._id}`);
      toast.success('Ledger deleted successfully');
      setLedgerToDelete(null);
      fetchData();
    } catch (err) {
      // handled
    }
  };

  const handleExport = () => {
    const dataToExport = ledgers.map(l => ({
      'Ledger Name': l.name,
      'Account Group': l.groupName,
      'Nature': l.group?.nature || 'General',
      'Opening Balance': `${l.openingBalance} ${l.openingBalanceType}`,
      'Opening Date': formatDate(l.openingBalanceDate || l.createdAt),
      'Current Balance': `${l.currentBalance} ${l.balanceType}`,
      'GSTIN': l.gstin || '',
      'Mobile': l.mobileNumber || '',
      'Address': l.address || '',
      'Account No': l.bankAccountNumber || '',
      'IFSC Code': l.ifscCode || ''
    }));
    exportToExcel(dataToExport, 'Chart_of_Accounts_Ledgers');
  };

  const isBankGroup = formData.groupName?.toLowerCase().includes('bank');
  const isPartyGroup = formData.groupName?.toLowerCase().includes('debtor') || formData.groupName?.toLowerCase().includes('creditor');

  return (
    <div className="space-y-4">
      {/* Title & Toolbar */}
      <div className="bg-white p-3.5 rounded border border-[#D6D6D6] shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center space-x-2">
          <div className="p-2 bg-purple-50 text-purple-700 rounded border border-purple-100 shrink-0">
            <BookOpen className="w-5 h-5 text-purple-600" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-[#0D47A1] uppercase tracking-wide">
              Ledger Master &bull; Chart of Accounts
            </h1>
            <p className="text-[11px] text-gray-500">
              Create and manage all ledger accounts under respective accounting groups
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleExport}
            className="flex items-center space-x-1 border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 px-3 py-1.5 rounded text-xs font-semibold shadow-sm cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </button>

          <button
            onClick={handleOpenAdd}
            className="flex items-center space-x-1 bg-[#1976D2] hover:bg-[#0D47A1] text-white px-3 py-1.5 rounded text-xs font-semibold shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create Ledger [Alt+A]</span>
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-3 rounded border border-[#D6D6D6] shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-col sm:flex-row flex-1 items-stretch sm:items-center gap-2.5 w-full max-w-xl">
          <div className="flex-1 relative w-full">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search ledger name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 border border-[#D6D6D6] rounded text-xs focus:outline-none focus:border-[#1976D2]"
            />
          </div>

          <div className="flex items-center space-x-1.5 text-xs w-full sm:w-auto min-w-[230px]">
            <SearchableSelect
              size="sm"
              icon={FolderTree}
              clearable
              value={selectedGroup}
              onChange={(val) => setSelectedGroup(val)}
              emptyOptionLabel="All Account Groups"
              placeholder="All Account Groups"
              searchPlaceholder="Search account group..."
              menuMinWidth={270}
              options={STATIC_ACCOUNT_GROUPS.flatMap((cat) =>
                cat.groups.map((g) => ({
                  value: g.name,
                  label: g.name,
                  sublabel: g.hint,
                  group: cat.category
                }))
              )}
            />
          </div>
        </div>

        <div className="text-xs text-gray-600 font-medium">
          Total Ledgers: <span className="font-bold text-[#0D47A1]">{ledgers.length}</span>
        </div>
      </div>

      {/* Ledgers Table */}
      <div className="bg-white rounded border border-[#D6D6D6] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="tally-table w-full min-w-[700px]">
            <thead>
              <tr>
                <th className="w-10">#</th>
                <th>Ledger Name</th>
                <th className="w-40">Under Group</th>
                <th className="w-24">Nature</th>
                <th className="w-40 text-right">Opening Bal</th>
                <th className="w-40 text-right">Current Balance</th>
                <th className="w-32 text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" className="text-center py-6 text-gray-500">
                    <RefreshCw className="w-4 h-4 animate-spin inline mr-1 text-[#1976D2]" />
                    Loading accounts...
                  </td>
                </tr>
              ) : ledgers.length > 0 ? (
                ledgers.map((l, idx) => {
                  const badge = getBalanceBadge(l.currentBalance, l.balanceType);
                  return (
                    <tr key={l._id}>
                      <td className="text-center text-gray-500 font-mono">{idx + 1}</td>
                      <td>
                        <div className="font-bold text-[#0D47A1]">{l.name}</div>
                        {l.bankAccountNumber && (
                          <div className="text-[10px] text-gray-500 font-mono">A/c: {l.bankAccountNumber}</div>
                        )}
                        {l.gstin && (
                          <div className="text-[10px] text-gray-500 font-mono">GSTIN: {l.gstin}</div>
                        )}
                      </td>
                      <td className="font-medium text-gray-700">{l.groupName}</td>
                      <td>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-700 font-semibold border border-gray-200">
                          {l.group?.nature || 'General'}
                        </span>
                      </td>
                      <td className="text-right font-mono">
                        <div>
                          {formatCurrency(l.openingBalance)} <span className="text-[10px] text-gray-500">{l.openingBalanceType}</span>
                        </div>
                        {(l.openingBalanceDate || l.createdAt) && (
                          <div className="text-[10px] text-gray-400">
                            {formatDate(l.openingBalanceDate || l.createdAt)}
                          </div>
                        )}
                      </td>
                      <td className="text-right font-mono font-bold">
                        <span className={`px-2 py-0.5 rounded text-xs border ${badge.color}`}>
                          {badge.text}
                        </span>
                      </td>
                      <td>
                        <div className="flex items-center justify-center space-x-1.5">
                          <button
                            onClick={() => navigate(`/reports/customer-ledger?ledgerId=${l._id}`)}
                            className="p-1 text-purple-700 hover:bg-purple-50 rounded"
                            title="View Statement of Account"
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleOpenEdit(l)}
                            className="p-1 text-emerald-700 hover:bg-emerald-50 rounded"
                            title="Edit Ledger"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                          {!l.isSystem && (
                            <button
                              onClick={() => setLedgerToDelete(l)}
                              className="p-1 text-rose-700 hover:bg-rose-50 rounded"
                              title="Delete Ledger"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="7" className="text-center py-6 text-gray-500">
                    No ledgers found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Ledger Modal - NO LEDGER TYPE FIELD */}
      {
        (isAddModalOpen || isEditModalOpen) && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white rounded-lg shadow-2xl max-w-lg w-full border border-gray-300 overflow-hidden">
              <div className="bg-[#0D47A1] text-white px-4 py-3 flex items-center justify-between">
                <span className="font-bold text-sm">
                  {isAddModalOpen ? 'Create New Account Ledger' : 'Edit Ledger'}
                </span>
                <button
                  onClick={() => { setIsAddModalOpen(false); setIsEditModalOpen(false); }}
                  className="text-gray-300 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={isAddModalOpen ? handleSubmitAdd : handleSubmitEdit} className="p-5 space-y-4 text-xs">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Ledger Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full border border-gray-300 rounded px-3 py-1.5 focus:border-[#1976D2] focus:outline-none"
                    placeholder="e.g. Printing & Stationery Expenses or Ramesh Kumar"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Under Account Group <span className="text-rose-500">*</span>
                  </label>
                  <SearchableSelect
                    required
                    icon={FolderTree}
                    value={formData.groupName}
                    onChange={(grp) => {
                      const isLiability = STATIC_ACCOUNT_GROUPS.some(c =>
                        c.category.includes('Liabilities') && c.groups.some(g => g.name === grp)
                      );
                      setFormData(prev => ({
                        ...prev,
                        groupName: grp,
                        openingBalanceType: isLiability ? 'Credit' : 'Debit'
                      }));
                    }}
                    placeholder="-- Select Account Group --"
                    searchPlaceholder="Search group (e.g. Sundry Debtors, Bank)..."
                    options={STATIC_ACCOUNT_GROUPS.flatMap((cat) =>
                      cat.groups.map((g) => ({
                        value: g.name,
                        label: g.name,
                        sublabel: g.hint,
                        group: cat.category
                      }))
                    )}
                  />
                </div>

                {/* Conditional Bank Details */}
                {isBankGroup && (
                  <div className="p-3 bg-blue-50/50 rounded border border-blue-200 space-y-2">
                    <div className="font-semibold text-blue-900">Bank Account Details</div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-gray-700 mb-0.5">Account Number</label>
                        <input
                          type="text"
                          value={formData.bankAccountNumber}
                          onChange={(e) => setFormData({ ...formData, bankAccountNumber: e.target.value })}
                          className="w-full border border-gray-300 rounded px-2 py-1 font-mono"
                          placeholder="Account No"
                        />
                      </div>
                      <div>
                        <label className="block text-gray-700 mb-0.5">IFSC Code</label>
                        <input
                          type="text"
                          value={formData.ifscCode}
                          onChange={(e) => setFormData({ ...formData, ifscCode: e.target.value.toUpperCase() })}
                          className="w-full border border-gray-300 rounded px-2 py-1 font-mono uppercase"
                          placeholder="SBIN0001234"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Conditional Party Details (Debtors / Creditors) */}
                {isPartyGroup && (
                  <div className="p-3 bg-gray-50 rounded border border-gray-200 space-y-2">
                    <div className="font-semibold text-gray-800">Party / Contact Information</div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-gray-700 mb-0.5">GSTIN</label>
                        <input
                          type="text"
                          value={formData.gstin}
                          onChange={(e) => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })}
                          className="w-full border border-gray-300 rounded px-2 py-1 font-mono uppercase"
                          placeholder="27AAAAA0000A1Z5"
                        />
                      </div>
                      <div>
                        <label className="block text-gray-700 mb-0.5">Mobile Number</label>
                        <input
                          type="text"
                          value={formData.mobileNumber}
                          onChange={(e) => setFormData({ ...formData, mobileNumber: e.target.value })}
                          className="w-full border border-gray-300 rounded px-2 py-1"
                          placeholder="Enter Mobile Number"
                          maxLength={10}
                          minLength={10}
                        />
                      </div>
                      <div className="col-span-2">
                        <label className="block text-gray-700 mb-0.5">Address & State</label>
                        <input
                          type="text"
                          value={formData.address}
                          onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                          className="w-full border border-gray-300 rounded px-2 py-1"
                          placeholder="Street, City, State"
                        />
                      </div>
                    </div>
                  </div>
                )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                    <div>
                      <label className="block font-semibold text-gray-700 mb-1">Opening Balance (₹)</label>
                      <input
                        type="number"
                        value={formData.openingBalance}
                        onChange={(e) => setFormData({ ...formData, openingBalance: Number(e.target.value) })}
                        className="w-full h-9 border border-slate-300 rounded-lg px-3 text-xs font-medium text-gray-800 focus:border-[#1976D2] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-gray-700 mb-1">Opening Type</label>
                      <SearchableSelect
                        size="sm"
                        searchable={false}
                        value={formData.openingBalanceType}
                        onChange={(val) => setFormData({ ...formData, openingBalanceType: val })}
                        menuMinWidth={160}
                        className="h-9 !py-0"
                        options={[
                          { value: 'Debit', label: 'Debit (Dr)', badge: 'Dr', badgeColor: 'bg-blue-50 text-blue-700 border-blue-200' },
                          { value: 'Credit', label: 'Credit (Cr)', badge: 'Cr', badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
                        ]}
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-gray-700 mb-1">Date</label>
                      <input
                        type="date"
                        value={formData.openingBalanceDate || ''}
                        onChange={(e) => setFormData({ ...formData, openingBalanceDate: e.target.value })}
                        className="w-full h-9 border border-slate-300 rounded-lg px-3 text-xs font-medium text-gray-800 focus:border-[#1976D2] focus:outline-none cursor-pointer"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end space-x-2 pt-4 border-t border-gray-200">
                    <button
                      type="button"
                      onClick={() => { setIsAddModalOpen(false); setIsEditModalOpen(false); }}
                      className="px-4 py-1.5 rounded border border-gray-300 hover:bg-gray-100 text-gray-700 font-semibold"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-1.5 rounded bg-[#1976D2] hover:bg-[#0D47A1] text-white font-semibold shadow-sm"
                    >
                      Save Ledger
                    </button>
                  </div>
              </form>
            </div>
          </div>
        )
      }

      {/* Confirmation Modal for Delete */}
      {
        ledgerToDelete && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-lg shadow-xl max-w-sm w-full p-5 text-xs text-center space-y-3">
              <Trash2 className="w-10 h-10 text-rose-600 mx-auto" />
              <div className="font-bold text-sm text-gray-900">Delete Ledger?</div>
              <p className="text-gray-600">
                Are you sure you want to delete <span className="font-bold text-[#0D47A1]">{ledgerToDelete.name}</span>?
                System will prevent deletion if this account has posted vouchers.
              </p>
              <div className="flex justify-center space-x-2 pt-2">
                <button
                  onClick={() => setLedgerToDelete(null)}
                  className="px-4 py-1.5 border border-gray-300 rounded font-semibold text-gray-700 hover:bg-gray-100"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDelete}
                  className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded font-semibold shadow-sm"
                >
                  Confirm Delete
                </button>
              </div>
            </div>
          </div>
        )
      }
    </div >
  );
};

export default LedgerManagement;
