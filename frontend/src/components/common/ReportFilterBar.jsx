import React from 'react';
import {
  Search,
  Calendar,
  Printer,
  FileSpreadsheet,
  FileText,
  RotateCcw,
  Filter
} from 'lucide-react';
import { formatInputDate } from '../../utils/formatters';
import SearchableSelect from './SearchableSelect';

const ReportFilterBar = ({
  startDate,
  setStartDate,
  endDate,
  setEndDate,
  search,
  setSearch,
  partyOptions = [],
  selectedParty,
  setSelectedParty,
  onApplyFilter,
  onReset,
  onPrint,
  onExportExcel,
  onExportPDF,
  showPartyFilter = false,
  partyLabel = 'Party'
}) => {

  const setPreset = (type) => {
    const today = new Date();
    if (type === 'today') {
      const d = formatInputDate(today);
      setStartDate(d);
      setEndDate(d);
    } else if (type === 'month') {
      const first = new Date(today.getFullYear(), today.getMonth(), 1);
      const last = new Date(today.getFullYear(), today.getMonth() + 1, 0);
      setStartDate(formatInputDate(first));
      setEndDate(formatInputDate(last));
    } else if (type === 'fy') {
      setStartDate('2026-04-01');
      setEndDate('2027-03-31');
    }
  };

  return (
    <div className="no-print bg-white p-3 rounded border border-[#D6D6D6] shadow-sm mb-4 select-none space-y-2.5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        {/* Date Filter & Presets */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center space-x-1.5 text-xs">
            <Calendar className="w-3.5 h-3.5 text-sky-600 shrink-0" />
            <span className="font-semibold text-gray-700">From:</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="border border-[#D6D6D6] rounded px-2 py-1 text-xs focus:outline-none focus:border-[#1976D2]"
            />
          </div>

          <div className="flex items-center space-x-1.5 text-xs">
            <span className="font-semibold text-gray-700">To:</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="border border-[#D6D6D6] rounded px-2 py-1 text-xs focus:outline-none focus:border-[#1976D2]"
            />
          </div>

          {/* Quick Date Presets */}
          <div className="flex items-center space-x-1 bg-gray-100 p-0.5 rounded border border-gray-200 text-[11px]">
            <button
              onClick={() => setPreset('today')}
              className="px-2 py-0.5 rounded hover:bg-white text-gray-700 hover:text-[#1976D2] font-medium"
            >
              Today
            </button>
            <button
              onClick={() => setPreset('month')}
              className="px-2 py-0.5 rounded hover:bg-white text-gray-700 hover:text-[#1976D2] font-medium"
            >
              This Month
            </button>
            <button
              onClick={() => setPreset('fy')}
              className="px-2 py-0.5 rounded hover:bg-white text-gray-700 hover:text-[#1976D2] font-medium"
            >
              This FY
            </button>
          </div>

          <button
            onClick={onApplyFilter}
            className="flex items-center space-x-1 bg-[#1976D2] hover:bg-[#0D47A1] text-white px-3 py-1 rounded text-xs font-semibold shadow-sm cursor-pointer"
          >
            <Filter className="w-3 h-3" />
            <span>Filter</span>
          </button>

          {onReset && (
            <button
              onClick={onReset}
              className="p-1 rounded text-gray-500 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
              title="Reset Filters"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Action Buttons: Print, PDF, Excel */}
        <div className="flex flex-wrap items-center gap-2">
          {onPrint && (
            <button
              onClick={onPrint}
              className="flex items-center space-x-1 border border-gray-300 hover:border-gray-400 bg-white hover:bg-gray-50 text-gray-700 px-2.5 py-1 rounded text-xs font-medium shadow-sm cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-gray-600" />
              <span>Print</span>
            </button>
          )}

          {onExportPDF && (
            <button
              onClick={onExportPDF}
              className="flex items-center space-x-1 border border-rose-200 hover:border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 px-2.5 py-1 rounded text-xs font-medium shadow-sm cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-rose-600" />
              <span>PDF Export</span>
            </button>
          )}

          {onExportExcel && (
            <button
              onClick={onExportExcel}
              className="flex items-center space-x-1 border border-emerald-200 hover:border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 px-2.5 py-1 rounded text-xs font-medium shadow-sm cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>Excel Export</span>
            </button>
          )}
        </div>
      </div>

      {/* Row 2: Search & Party Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-2 border-t border-gray-100 text-xs">
        {setSearch && (
          <div className="flex-1 min-w-[200px] w-full relative">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2" />
            <input
              type="text"
              placeholder="Search by Party, Voucher No, Bill No or Narration..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-1 border border-[#D6D6D6] rounded text-xs focus:outline-none focus:border-[#1976D2]"
            />
          </div>
        )}

        {showPartyFilter && setSelectedParty && (
          <div className="flex items-center space-x-2 w-full sm:w-auto">
            <span className="font-semibold text-gray-700 whitespace-nowrap">{partyLabel}:</span>
            <div className="w-full sm:w-auto min-w-[200px]">
              <SearchableSelect
                size="sm"
                value={selectedParty || ''}
                onChange={(val) => setSelectedParty(val)}
                clearable
                emptyOptionLabel="All Parties"
                placeholder="All Parties"
                searchPlaceholder={`Search ${partyLabel.toLowerCase()}...`}
                options={partyOptions.map((p) => ({
                  value: p._id,
                  label: p.name
                }))}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ReportFilterBar;
