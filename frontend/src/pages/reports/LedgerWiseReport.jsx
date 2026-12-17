import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { useApp } from '../../context/AppContext';
import { formatCurrency, formatDate, formatInputDate } from '../../utils/formatters';
import { exportLedgerWiseExcel, exportLedgerWisePDF } from '../../utils/ledgerWiseExport';
import ReportFilterBar from '../../components/common/ReportFilterBar';
import VoucherPrintModal from '../../components/common/VoucherPrintModal';
import LedgerWisePrintModal from '../../components/reports/LedgerWisePrintModal';
import SearchableSelect from '../../components/common/SearchableSelect';
import {
  BookOpen,
  Layers,
  FolderTree,
  Eye,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  ArrowUpRight,
  ArrowDownLeft,
  FileText
} from 'lucide-react';
import toast from 'react-hot-toast';

const VOUCHER_BADGES = {
  Sales: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Purchase: 'bg-rose-50 text-rose-800 border-rose-200',
  Payment: 'bg-amber-50 text-amber-800 border-amber-200',
  Receipt: 'bg-teal-50 text-teal-800 border-teal-200',
  Journal: 'bg-purple-50 text-purple-800 border-purple-200'
};

const LedgerWiseReport = () => {
  const { company } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialLedgerId = searchParams.get('ledgerId') || 'all';

  const [allLedgers, setAllLedgers] = useState([]);
  const [selectedGroup, setSelectedGroup] = useState('All');
  const [selectedLedgerId, setSelectedLedgerId] = useState(initialLedgerId);
  const [includeZero, setIncludeZero] = useState(false);

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState(formatInputDate(new Date('2026-04-01')));
  const [endDate, setEndDate] = useState(formatInputDate(new Date('2027-03-31')));
  const [search, setSearch] = useState('');
  const [collapsedMap, setCollapsedMap] = useState({});
  const [viewVoucher, setViewVoucher] = useState(null);
  const [printing, setPrinting] = useState(false);

  // Sync URL ?ledgerId=... if navigated from Ledger Master
  useEffect(() => {
    const paramId = searchParams.get('ledgerId');
    if (paramId && paramId !== selectedLedgerId) {
      setSelectedLedgerId(paramId);
    }
  }, [searchParams]);

  // Fetch all ledgers for dropdown selectors
  useEffect(() => {
    const fetchAllLedgers = async () => {
      try {
        const res = await api.get('/ledgers');
        const list = Array.isArray(res?.data) ? res.data : (res?.data?.data || []);
        setAllLedgers(list);
      } catch (err) {
        console.error('Failed to fetch ledgers:', err);
      }
    };
    fetchAllLedgers();
  }, []);

  const fetchReport = async () => {
    try {
      setLoading(true);
      const res = await api.get('/reports/ledger-wise', {
        params: {
          startDate,
          endDate,
          ledgerId: selectedLedgerId || 'all',
          groupName: selectedGroup || 'All',
          includeZero: includeZero ? 'true' : 'false'
        }
      });
      if (res?.data) {
        setReport(res.data);
      }
    } catch (err) {
      console.error('Failed to load ledger-wise report:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, [selectedLedgerId, selectedGroup, includeZero]);

  const groupNames = useMemo(() => {
    const set = new Set(allLedgers.map((l) => l.groupName).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allLedgers]);

  const visibleDropdownLedgers = useMemo(() => {
    if (!selectedGroup || selectedGroup === 'All') return allLedgers;
    return allLedgers.filter((l) => l.groupName === selectedGroup);
  }, [allLedgers, selectedGroup]);

  // Client-side search across ledger name, group, voucher no, type, particulars, narration
  const filteredSections = useMemo(() => {
    const sections = report?.ledgers || [];
    if (!search.trim()) return sections;
    const s = search.trim().toLowerCase();

    return sections
      .map((sec) => {
        const ledgerMatches =
          (sec.ledger?.name || '').toLowerCase().includes(s) ||
          (sec.ledger?.groupName || '').toLowerCase().includes(s);

        if (ledgerMatches) {
          return sec;
        }

        const matchedRecords = (sec.records || []).filter(
          (r) =>
            (r.voucherNumber || '').toLowerCase().includes(s) ||
            (r.voucherType || '').toLowerCase().includes(s) ||
            (r.particulars || '').toLowerCase().includes(s) ||
            (r.narration || '').toLowerCase().includes(s)
        );

        if (matchedRecords.length === 0) return null;

        const filteredDr = matchedRecords.reduce((acc, r) => acc + (Number(r.debit) || 0), 0);
        const filteredCr = matchedRecords.reduce((acc, r) => acc + (Number(r.credit) || 0), 0);

        return {
          ...sec,
          totalDebit: Math.round(filteredDr * 100) / 100,
          totalCredit: Math.round(filteredCr * 100) / 100,
          records: matchedRecords
        };
      })
      .filter(Boolean);
  }, [report, search]);

  const summaryStats = useMemo(() => {
    let entries = 0;
    let debit = 0;
    let credit = 0;
    for (const sec of filteredSections) {
      entries += (sec.records || []).length;
      debit += Number(sec.totalDebit) || 0;
      credit += Number(sec.totalCredit) || 0;
    }
    return {
      ledgerCount: filteredSections.length,
      totalEntries: entries,
      totalDebit: Math.round(debit * 100) / 100,
      totalCredit: Math.round(credit * 100) / 100
    };
  }, [filteredSections]);

  const toggleLedgerCollapse = (id) => {
    setCollapsedMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const setAllCollapsed = (collapsed) => {
    const next = {};
    for (const sec of filteredSections) {
      next[sec.ledger._id] = collapsed;
    }
    setCollapsedMap(next);
  };

  const handleViewVoucher = async (vchId) => {
    if (!vchId) return;
    try {
      const res = await api.get(`/vouchers/${vchId}`);
      const v = res?.data || res;
      if (v) setViewVoucher(v);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load voucher details');
    }
  };

  const handleExportExcel = () => {
    if (filteredSections.length === 0) {
      toast.error('No ledger entries to export');
      return;
    }

    exportLedgerWiseExcel({
      sections: filteredSections,
      startDate,
      endDate,
      company
    });
  };

  const handleExportPDF = () => {
    if (filteredSections.length === 0) {
      toast.error('No ledger entries to export');
      return;
    }

    exportLedgerWisePDF({
      sections: filteredSections,
      startDate,
      endDate,
      company,
      summaryStats
    });
  };

  const handlePrint = () => {
    if (filteredSections.length === 0) {
      toast.error('No ledger entries to print');
      return;
    }
    setPrinting(true);
  };

  return (
    <div className="space-y-4">
      {/* Header & Ledger/Group Selectors */}
      <div className="no-print print:hidden bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex items-center space-x-2.5">
          <div className="p-2 bg-indigo-50 text-indigo-700 rounded border border-indigo-200 shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-[#0D47A1] uppercase tracking-wide">
              Ledger-wise Report &bull; All Entries
            </h1>
            <p className="text-[11px] text-gray-500">
              Complete voucher entries, opening balance, running balance &amp; closing balance across all ledgers
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Group Filter */}
          <div className="min-w-[190px]">
            <SearchableSelect
              size="sm"
              icon={FolderTree}
              value={selectedGroup}
              onChange={(val) => {
                setSelectedGroup(val || 'All');
                setSelectedLedgerId('all');
                setSearchParams({});
              }}
              placeholder="All Account Groups"
              searchPlaceholder="Search group..."
              options={[
                { value: 'All', label: 'All Account Groups' },
                ...groupNames.map((g) => ({ value: g, label: g }))
              ]}
            />
          </div>

          {/* Specific Ledger or All Ledgers Selector */}
          <div className="min-w-[240px]">
            <SearchableSelect
              size="sm"
              icon={Layers}
              value={selectedLedgerId}
              onChange={(val) => {
                const nextId = val || 'all';
                setSelectedLedgerId(nextId);
                if (nextId === 'all') {
                  setSearchParams({});
                } else {
                  setSearchParams({ ledgerId: nextId });
                }
              }}
              placeholder="-- All Ledgers (Ledger-wise) --"
              searchPlaceholder="Search any ledger..."
              options={[
                {
                  value: 'all',
                  label: 'All Ledgers (Ledger-wise)',
                  sublabel: `Show entries for ${selectedGroup === 'All' ? 'all groups' : selectedGroup}`
                },
                ...visibleDropdownLedgers.map((l) => ({
                  value: l._id,
                  label: l.name,
                  group: l.groupName,
                  badge: `${formatCurrency(l.currentBalance)} ${l.balanceType === 'Credit' ? 'Cr' : 'Dr'}`,
                  badgeColor:
                    l.balanceType === 'Credit'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-blue-50 text-blue-700 border-blue-200'
                }))
              ]}
            />
          </div>

          {/* Include zero-entry ledgers */}
          {selectedLedgerId === 'all' && (
            <label className="inline-flex items-center space-x-1.5 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded cursor-pointer select-none text-slate-700 font-medium">
              <input
                type="checkbox"
                checked={includeZero}
                onChange={(e) => setIncludeZero(e.target.checked)}
                className="rounded border-gray-300 text-[#1976D2] focus:ring-[#1976D2] cursor-pointer"
              />
              <span>Show Empty Ledgers</span>
            </label>
          )}
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="no-print print:hidden grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white p-3 rounded border border-gray-200 shadow-sm border-l-4 border-l-[#0A3D62]">
          <div className="flex items-center justify-between text-gray-500 text-[11px] uppercase font-semibold">
            <span>Ledgers Included</span>
            <BookOpen className="w-3.5 h-3.5 text-[#0A3D62]" />
          </div>
          <div className="text-base font-bold font-mono text-gray-900 mt-1">
            {summaryStats.ledgerCount}
          </div>
        </div>

        <div className="bg-white p-3 rounded border border-gray-200 shadow-sm border-l-4 border-l-purple-600">
          <div className="flex items-center justify-between text-gray-500 text-[11px] uppercase font-semibold">
            <span>Total Entries</span>
            <FileText className="w-3.5 h-3.5 text-purple-600" />
          </div>
          <div className="text-base font-bold font-mono text-purple-900 mt-1">
            {summaryStats.totalEntries}
          </div>
        </div>

        <div className="bg-white p-3 rounded border border-gray-200 shadow-sm border-l-4 border-l-blue-600">
          <div className="flex items-center justify-between text-gray-500 text-[11px] uppercase font-semibold">
            <span>Total Debit</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-blue-600" />
          </div>
          <div className="text-base font-bold font-mono text-blue-900 mt-1">
            {formatCurrency(summaryStats.totalDebit)}
          </div>
        </div>

        <div className="bg-white p-3 rounded border border-gray-200 shadow-sm border-l-4 border-l-emerald-600">
          <div className="flex items-center justify-between text-gray-500 text-[11px] uppercase font-semibold">
            <span>Total Credit</span>
            <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600" />
          </div>
          <div className="text-base font-bold font-mono text-emerald-800 mt-1">
            {formatCurrency(summaryStats.totalCredit)}
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <ReportFilterBar
        startDate={startDate}
        setStartDate={setStartDate}
        endDate={endDate}
        setEndDate={setEndDate}
        search={search}
        setSearch={setSearch}
        onApplyFilter={fetchReport}
        onReset={() => {
          setSearch('');
          setSelectedGroup('All');
          setSelectedLedgerId('all');
          setIncludeZero(false);
          setSearchParams({});
        }}
        onPrint={handlePrint}
        onExportExcel={handleExportExcel}
        onExportPDF={handleExportPDF}
      />

      {/* Expand / Collapse All Toolbar when viewing multiple ledgers */}
      {filteredSections.length > 1 && (
        <div className="no-print print:hidden flex items-center justify-between px-1 text-xs">
          <span className="text-gray-600 font-medium">
            Showing <strong className="text-[#0D47A1]">{filteredSections.length}</strong> ledgers with{' '}
            <strong className="text-[#0D47A1]">{summaryStats.totalEntries}</strong> entries
          </span>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => setAllCollapsed(false)}
              className="px-2.5 py-1 rounded bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 font-semibold cursor-pointer"
            >
              Expand All
            </button>
            <button
              type="button"
              onClick={() => setAllCollapsed(true)}
              className="px-2.5 py-1 rounded bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 font-semibold cursor-pointer"
            >
              Collapse All
            </button>
          </div>
        </div>
      )}

      {/* Ledger Sections */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-10 text-center text-gray-500 text-xs">
          <RefreshCw className="w-5 h-5 animate-spin inline mr-2 text-[#0D47A1]" />
          Loading ledger-wise entries report...
        </div>
      ) : filteredSections.length > 0 ? (
        <div className="space-y-4">
          {filteredSections.map((sec) => {
            const lid = sec.ledger._id;
            const isCollapsed = !!collapsedMap[lid];

            return (
              <div
                key={lid}
                className="ledger-card-perf bg-white rounded-xl border border-slate-200/90 shadow-sm overflow-hidden"
              >
                {/* Screen Ledger Section Header */}
                <div
                  onClick={() => toggleLedgerCollapse(lid)}
                  className="bg-[#E8EEF5] hover:bg-[#dce6f2] px-4 py-2.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 cursor-pointer transition-colors"
                >
                  <div className="flex items-center space-x-2">
                    <span className="text-[#0D47A1]">
                      {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </span>
                    <span className="font-bold text-sm text-[#0D47A1]">{sec.ledger.name}</span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-white text-slate-700 border border-slate-300">
                      {sec.ledger.groupName}
                    </span>
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-900">
                      {sec.records.length} {sec.records.length === 1 ? 'Entry' : 'Entries'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
                    <span className="text-slate-700">
                      Op:{' '}
                      <strong className="text-blue-900">
                        {formatCurrency(sec.openingBalance)} {sec.openingBalanceType === 'Credit' ? 'Cr' : 'Dr'}
                      </strong>
                    </span>
                    <span className="text-slate-300">|</span>
                    <span className="text-slate-700">
                      Dr: <strong className="text-slate-900">{formatCurrency(sec.totalDebit)}</strong>
                    </span>
                    <span className="text-slate-700">
                      Cr: <strong className="text-slate-900">{formatCurrency(sec.totalCredit)}</strong>
                    </span>
                    <span className="text-slate-300">|</span>
                    <span className="text-slate-700">
                      Closing:{' '}
                      <strong
                        className={
                          sec.closingBalanceType === 'Credit' ? 'text-emerald-800' : 'text-blue-900'
                        }
                      >
                        {formatCurrency(sec.closingBalance)} {sec.closingBalanceType === 'Credit' ? 'Cr' : 'Dr'}
                      </strong>
                    </span>
                  </div>
                </div>

                {/* Ledger Entries Table */}
                {!isCollapsed && (
                  <div className="overflow-x-auto">
                    <table className="tally-table w-full min-w-[760px]">
                      <thead>
                        <tr>
                          <th className="w-10 text-center">#</th>
                          <th className="w-24">Date</th>
                          <th className="w-24">Type</th>
                          <th className="w-28">Vch No</th>
                          <th>Particulars / Narration</th>
                          <th className="w-32 text-right">Debit (₹)</th>
                          <th className="w-32 text-right">Credit (₹)</th>
                          <th className="w-36 text-right">Running Balance</th>
                          <th className="w-14 text-center no-print print:hidden">View</th>
                        </tr>
                      </thead>
                      <tbody>
                        {/* Opening Balance Row */}
                        <tr className="bg-gray-50 font-semibold border-b border-gray-200">
                          <td className="text-center font-mono text-gray-400">&bull;</td>
                          <td className="font-mono text-gray-600 whitespace-nowrap">{formatDate(startDate)}</td>
                          <td colSpan="3" className="italic text-gray-700">
                            Opening Balance B/F
                          </td>
                          <td className="text-right font-mono">
                            {sec.openingBalanceType === 'Debit' ? formatCurrency(sec.openingBalance) : '-'}
                          </td>
                          <td className="text-right font-mono">
                            {sec.openingBalanceType === 'Credit' ? formatCurrency(sec.openingBalance) : '-'}
                          </td>
                          <td className="text-right font-mono font-bold text-blue-900 whitespace-nowrap">
                            {formatCurrency(sec.openingBalance)} {sec.openingBalanceType}
                          </td>
                          <td className="no-print print:hidden"></td>
                        </tr>

                        {sec.records.length > 0 ? (
                          sec.records.map((r, rIdx) => (
                            <tr key={`${lid}-${r.voucherId}-${rIdx}`}>
                              <td className="text-center text-gray-500 font-mono">{rIdx + 1}</td>
                              <td className="font-mono text-gray-700 whitespace-nowrap">{formatDate(r.date)}</td>
                              <td>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase border ${VOUCHER_BADGES[r.voucherType] ||
                                    'bg-gray-100 text-gray-800 border-gray-200'
                                    }`}
                                >
                                  {r.voucherType}
                                </span>
                              </td>
                              <td className="font-mono font-bold text-blue-900 whitespace-nowrap">
                                {r.voucherNumber}
                              </td>
                              <td className="text-gray-900">
                                <div>{r.particulars}</div>
                                {r.narration && r.narration !== r.particulars && (
                                  <div className="text-[10px] text-gray-500 italic">{r.narration}</div>
                                )}
                              </td>
                              <td className="text-right font-mono font-bold text-gray-900 whitespace-nowrap">
                                {r.debit > 0 ? formatCurrency(r.debit) : '-'}
                              </td>
                              <td className="text-right font-mono font-bold text-gray-900 whitespace-nowrap">
                                {r.credit > 0 ? formatCurrency(r.credit) : '-'}
                              </td>
                              <td className="text-right font-mono font-bold text-indigo-950 whitespace-nowrap">
                                {formatCurrency(r.balance)} {r.balanceType}
                              </td>
                              <td className="text-center no-print print:hidden">
                                <button
                                  type="button"
                                  onClick={() => handleViewVoucher(r.voucherId)}
                                  className="p-1 text-sky-700 hover:bg-sky-50 rounded cursor-pointer"
                                  title="Print / View Voucher"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan="9" className="text-center py-4 text-gray-400 text-xs">
                              No transactions recorded in this date range.
                            </td>
                          </tr>
                        )}
                      </tbody>
                      <tfoot>
                        <tr className="bg-slate-50 font-bold border-t-2 border-slate-200 text-xs">
                          <td colSpan="5" className="p-2 text-right uppercase text-gray-700">
                            {sec.ledger.name} Total &amp; Closing Balance:
                          </td>
                          <td className="p-2 text-right font-mono text-indigo-950 whitespace-nowrap">
                            {formatCurrency(sec.totalDebit)}
                          </td>
                          <td className="p-2 text-right font-mono text-indigo-950 whitespace-nowrap">
                            {formatCurrency(sec.totalCredit)}
                          </td>
                          <td className="p-2 text-right font-mono text-emerald-900 whitespace-nowrap">
                            {formatCurrency(sec.closingBalance)} {sec.closingBalanceType}
                          </td>
                          <td className="no-print print:hidden"></td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </div>
            );
          })}

          {/* Grand Total Bar for Multi-Ledger View */}
          {filteredSections.length > 1 && (
            <div className="bg-[#0A3D62] text-white rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs shadow-sm">
              <div className="font-bold uppercase tracking-wide">
                Grand Total ({summaryStats.ledgerCount} Ledgers &bull; {summaryStats.totalEntries} Entries)
              </div>
              <div className="flex items-center space-x-6 font-mono font-bold text-sm">
                <span>Debit: {formatCurrency(summaryStats.totalDebit)}</span>
                <span>Credit: {formatCurrency(summaryStats.totalCredit)}</span>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-10 text-center text-gray-500 text-xs">
          <BookOpen className="w-8 h-8 mx-auto mb-2 text-gray-300" />
          <p className="font-semibold text-gray-700">No Ledger Entries Found</p>
          <p className="text-gray-400 mt-1">
            Try widening the date range, clearing the search filter, or enabling &quot;Show Empty Ledgers&quot;.
          </p>
        </div>
      )}

      {viewVoucher && (
        <VoucherPrintModal
          voucher={viewVoucher}
          onClose={() => setViewVoucher(null)}
        />
      )}

      {printing && (
        <LedgerWisePrintModal
          sections={filteredSections}
          startDate={startDate}
          endDate={endDate}
          company={company}
          summaryStats={summaryStats}
          onClose={() => setPrinting(false)}
        />
      )}
    </div>
  );
};

export default LedgerWiseReport;
