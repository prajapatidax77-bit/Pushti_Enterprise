import React, { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Search, Check, X } from 'lucide-react';

const ACCENT_THEMES = {
  navy: {
    ring: 'border-[#0A3D62] ring-2 ring-[#0A3D62]/15',
    hover: 'hover:border-slate-400',
    iconFocus: 'text-[#0A3D62]',
    activeItem: 'bg-sky-50 text-[#0A3D62]',
    check: 'text-[#0A3D62]',
    groupHeader: 'text-[#0A3D62] bg-slate-100/95'
  },
  emerald: {
    ring: 'border-emerald-600 ring-2 ring-emerald-500/15',
    hover: 'hover:border-emerald-400',
    iconFocus: 'text-emerald-600',
    activeItem: 'bg-emerald-50 text-emerald-800',
    check: 'text-emerald-700',
    groupHeader: 'text-emerald-800 bg-emerald-50/95'
  },
  rose: {
    ring: 'border-rose-600 ring-2 ring-rose-500/15',
    hover: 'hover:border-rose-400',
    iconFocus: 'text-rose-600',
    activeItem: 'bg-rose-50 text-rose-800',
    check: 'text-rose-700',
    groupHeader: 'text-rose-800 bg-rose-50/95'
  },
  amber: {
    ring: 'border-amber-600 ring-2 ring-amber-500/15',
    hover: 'hover:border-amber-400',
    iconFocus: 'text-amber-600',
    activeItem: 'bg-amber-50 text-amber-900',
    check: 'text-amber-700',
    groupHeader: 'text-amber-900 bg-amber-50/95'
  }
};

/**
 * Single-box searchable combobox / dropdown for Tally Prime ERP.
 * Typing happens directly inside the main input field (no duplicate search box in the menu).
 * Uses a portal menu so it never clips inside modals or horizontal-scroll tables.
 */
const SearchableSelect = ({
  value = '',
  onChange,
  options = [],
  placeholder = '-- Select Option --',
  searchPlaceholder = '',
  required = false,
  disabled = false,
  searchable = true,
  clearable = false,
  emptyOptionLabel = '',
  emptyText = 'No matching options found',
  accent = 'navy',
  icon: LeadingIcon = null,
  className = '',
  menuMinWidth = 260,
  size = 'md'
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightIndex, setHighlightIndex] = useState(0);
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 260, openUp: false });

  const containerRef = useRef(null);
  const triggerBoxRef = useRef(null);
  const inputRef = useRef(null);
  const menuRef = useRef(null);
  const itemRefs = useRef([]);

  const theme = ACCENT_THEMES[accent] || ACCENT_THEMES.navy;

  const selectedOption = useMemo(
    () => options.find((opt) => String(opt.value) === String(value)),
    [options, value]
  );

  // Build filtered flat list (for keyboard navigation) and grouped view (for rendering)
  const { filteredOptions, groupedSections } = useMemo(() => {
    const q = searchable ? query.trim().toLowerCase() : '';
    const base = [];

    if (emptyOptionLabel && (!q || emptyOptionLabel.toLowerCase().includes(q))) {
      base.push({
        value: '',
        label: emptyOptionLabel,
        isEmptyOption: true,
        group: ''
      });
    }

    for (const opt of options) {
      if (!q) {
        base.push(opt);
        continue;
      }
      const haystack = `${opt.label || ''} ${opt.sublabel || ''} ${opt.group || ''} ${opt.badge || ''}`.toLowerCase();
      if (haystack.includes(q)) {
        base.push(opt);
      }
    }

    const sections = [];
    const sectionMap = new Map();

    for (const opt of base) {
      const grp = opt.group || '';
      if (!sectionMap.has(grp)) {
        const sec = { group: grp, items: [] };
        sectionMap.set(grp, sec);
        sections.push(sec);
      }
      sectionMap.get(grp).items.push(opt);
    }

    return { filteredOptions: base, groupedSections: sections };
}, [options, query, emptyOptionLabel, searchable]);

const updatePosition = () => {
  if (!triggerBoxRef.current) return;
  const rect = triggerBoxRef.current.getBoundingClientRect();
  const viewportHeight = window.innerHeight;
  const viewportWidth = window.innerWidth;
  const estimatedMenuHeight = Math.min(280, Math.max(120, filteredOptions.length * 42 + 24));
  const spaceBelow = viewportHeight - rect.bottom;
  const spaceAbove = rect.top;
  const openUp = spaceBelow < estimatedMenuHeight && spaceAbove > spaceBelow;

  const width = Math.max(rect.width, menuMinWidth);
  const maxLeft = Math.max(8, viewportWidth - width - 8);
  const left = Math.min(rect.left, maxLeft);

  setCoords({
    top: openUp ? rect.top - 4 : rect.bottom + 4,
    left,
    width,
    openUp
  });
};

useEffect(() => {
  if (!open) return;
  updatePosition();

  const idx = filteredOptions.findIndex((o) => String(o.value) === String(value));
  setHighlightIndex(idx >= 0 ? idx : 0);

  const handleScrollOrResize = (e) => {
    if (menuRef.current && menuRef.current.contains(e?.target)) return;
    updatePosition();
  };

  const handleClickOutside = (e) => {
    if (
      containerRef.current &&
      !containerRef.current.contains(e.target) &&
      (!menuRef.current || !menuRef.current.contains(e.target))
    ) {
      setOpen(false);
      setQuery('');
    }
  };

  window.addEventListener('resize', handleScrollOrResize);
  window.addEventListener('scroll', handleScrollOrResize, true);
  document.addEventListener('mousedown', handleClickOutside);

  return () => {
    window.removeEventListener('resize', handleScrollOrResize);
    window.removeEventListener('scroll', handleScrollOrResize, true);
    document.removeEventListener('mousedown', handleClickOutside);
  };
}, [open]);

useEffect(() => {
  if (open) {
    updatePosition();
    setHighlightIndex(0);
  }
}, [query]);

useEffect(() => {
  if (!open) return;
  const el = itemRefs.current[highlightIndex];
  if (el && el.scrollIntoView) {
    el.scrollIntoView({ block: 'nearest' });
  }
}, [highlightIndex, open]);

const handleSelect = (opt) => {
  if (opt.disabled) return;
  onChange?.(opt.value);
  setOpen(false);
  setQuery('');
  if (searchable) {
    inputRef.current?.blur();
  } else {
    triggerBoxRef.current?.focus();
  }
};

const handleKeyDown = (e) => {
  if (disabled) return;

  if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || (!searchable && (e.key === 'Enter' || e.key === ' '))) {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      setQuery('');
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIndex((prev) =>
        filteredOptions.length > 0 ? (prev + 1) % filteredOptions.length : 0
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIndex((prev) =>
        filteredOptions.length > 0
          ? (prev - 1 + filteredOptions.length) % filteredOptions.length
          : 0
      );
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = filteredOptions[highlightIndex];
      if (target) {
        handleSelect(target);
      }
    } else if (e.key === 'Tab') {
      setOpen(false);
      setQuery('');
    }
  };

  const paddingClass = size === 'sm' ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-xs';
  const IconToRender = LeadingIcon || (searchable ? Search : null);

  let flatCounter = -1;

  // Placeholder shown while user hasn't typed a query yet inside open searchable combobox
  const activePlaceholder = selectedOption
    ? selectedOption.label
    : (open && searchPlaceholder) || placeholder || emptyOptionLabel;

  return (
    <div ref={containerRef} className="relative w-full">
      {/* Hidden input to preserve native HTML5 required validation against actual selected value */}
      {required && (
        <input
          tabIndex={-1}
          type="text"
          required
          value={value ?? ''}
          onChange={() => { }}
          aria-hidden="true"
          className="absolute inset-0 opacity-0 pointer-events-none h-full w-full"
        />
      )}

        {/* Single Trigger / Search Input Box */}
      <div
        ref={triggerBoxRef}
        tabIndex={searchable ? -1 : disabled ? -1 : 0}
        role={searchable ? 'combobox' : 'button'}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          if (disabled) return;
          if (searchable) {
            setOpen(true);
            inputRef.current?.focus();
          } else {
            setOpen((prev) => !prev);
          }
        }}
        onKeyDown={!searchable ? handleKeyDown : undefined}
        className={`w-full flex items-center justify-between gap-2 rounded-lg border bg-white text-left transition-all ${disabled ? 'opacity-60 cursor-not-allowed bg-slate-50' : searchable ? 'cursor-text' : 'cursor-pointer'
          } ${paddingClass} ${open ? theme.ring : `border-slate-300 ${theme.hover}`} ${className}`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {IconToRender && (
            <IconToRender
              className={`w-3.5 h-3.5 flex-shrink-0 transition-colors ${open ? theme.iconFocus : 'text-slate-400'
                }`}
            />
          )}

            {
              searchable?(
            <input
              ref = { inputRef }
              type = "text"
              disabled = { disabled }
              value = { open? query: selectedOption ? selectedOption.label : '' }
              onFocus = {() => {
                if (!disabled) setOpen(true);
              }}
          onChange={(e) => {
            if (!open) setOpen(true);
            setQuery(e.target.value);
          }}
          onKeyDown={handleKeyDown}
          placeholder={activePlaceholder}
          autoComplete="off"
          className={`w-full bg-transparent outline-none border-0 p-0 text-xs min-w-0 ${open
              ? `text-slate-900 font-medium ${selectedOption
                ? 'placeholder:text-slate-700 placeholder:font-semibold'
                : 'placeholder:text-slate-400 placeholder:font-normal'
              }`
              : 'font-semibold text-slate-900 placeholder:text-slate-400 placeholder:font-medium cursor-pointer'
            }`}
            />
          ) : selectedOption ? (
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <span className="font-semibold text-slate-900 truncate">
              {selectedOption.label}
            </span>
            {selectedOption.sublabel && (
              <span className="text-[11px] text-slate-400 truncate hidden sm:inline">
                {selectedOption.sublabel}
              </span>
            )}
          </div>
          ) : (
          <span className="text-slate-400 font-medium truncate">
            {emptyOptionLabel && value === '' ? emptyOptionLabel : placeholder}
          </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
            { selectedOption?.badge && !query && (
              <span
                className={`hidden sm:inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold border ${selectedOption.badgeColor || 'bg-slate-100 text-slate-700 border-slate-200'
                  }`}
              >
                {selectedOption.badge}
              </span>
            )}

              {((clearable && value) || (open && query)) && !disabled && (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (open && query) {
                      setQuery('');
                      inputRef.current?.focus();
                    } else {
                      onChange?.('');
                      setQuery('');
                    }
                  }}
                  className="p-0.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                  title={open && query ? 'Clear search' : 'Clear selection'}
                >
                  <X className="w-3 h-3" />
            </button>
          )}

        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          onClick={(e) => {
            e.stopPropagation();
            if (disabled) return;
            if (open) {
              setOpen(false);
              setQuery('');
            } else {
              setOpen(true);
              if (searchable) {
                inputRef.current?.focus();
              }
            }
          }}
          className="flex items-center justify-center text-slate-500 hover:text-slate-700 focus:outline-none cursor-pointer"
          aria-label="Toggle options"
        >
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform duration-150 ${open ? `rotate-180 ${theme.iconFocus}` : ''
              }`}
          />
        </button>
      </div>
      </div >

{/* Portal Dropdown Options List (No duplicate search input inside) */ }
{
  open &&
  createPortal(
    <div
      ref={menuRef}
      onMouseDown={(e) => {
        e.preventDefault();
      }}
      style={{
        position: 'fixed',
        top: coords.top,
        left: coords.left,
        width: coords.width,
        transform: coords.openUp ? 'translateY(-100%)' : 'none',
        zIndex: 9999
      }}
      className="bg-white rounded-xl shadow-[0_14px_38px_-10px_rgba(15,23,42,0.28)] border border-slate-200 overflow-hidden text-xs"
      role="listbox"
    >
      <div className="max-h-64 overflow-y-auto py-1 divide-y divide-slate-50">
        {filteredOptions.length === 0 ? (
            <div className="px-4 py-5 text-center text-slate-400 text-xs">
              {emptyText}
            </div>
            ) : (
                groupedSections.map((section) => (
            <div key={section.group || '__default'}>
              {section.group && (
                <div
                  className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider sticky top-0 z-10 border-y border-slate-100 ${theme.groupHeader}`}
                >
                  {section.group}
                </div>
              )}
              <div className="py-0.5">
                {section.items.map((opt) => {
                  flatCounter += 1;
                  const currentFlatIdx = flatCounter;
                  const isSelected = String(opt.value) === String(value);
                  const isHighlighted = currentFlatIdx === highlightIndex;

                  return (
                    <button
                      key={`${opt.group || ''}-${String(opt.value)}-${opt.label}`}
                      ref={(el) => {
                        itemRefs.current[currentFlatIdx] = el;
                      }}
                      type="button"
                      disabled={opt.disabled}
                      onMouseEnter={() => setHighlightIndex(currentFlatIdx)}
                      onClick={() => handleSelect(opt)}
                      className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${isSelected
                          ? `${theme.activeItem} font-semibold`
                          : isHighlighted
                            ? 'bg-slate-100/80 text-slate-900'
                            : opt.highlightClass || 'text-slate-700 hover:bg-slate-50'
                        }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`truncate ${opt.isActionOption
                                ? 'font-bold text-[#0A3D62]'
                                : opt.isEmptyOption
                                  ? 'italic text-slate-500'
                                  : ''
                              }`}
                          >
                            {opt.label}
                          </span>
                        </div>
                        {opt.sublabel && (
                          <p className="text-[10px] text-slate-400 truncate mt-0.5">
                            {opt.sublabel}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        {opt.badge && (
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold border ${opt.badgeColor ||
                              'bg-slate-100 text-slate-600 border-slate-200'
                              }`}
                          >
                            {opt.badge}
                          </span>
                        )}
                        {isSelected && (
                          <Check className={`w-3.5 h-3.5 flex-shrink-0 ${theme.check}`} />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
            ))
              )}
          </div>
          </div>,
      document.body
        )}
    </div>
  );
};

export default SearchableSelect;
