export const formatCurrency = (amount) => {
  if (amount === undefined || amount === null || isNaN(amount)) return '₹ 0.00';
  const num = Number(amount);
  return '₹ ' + num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
};

export const formatWholeCurrency = (amount) => {
  if (amount === undefined || amount === null || isNaN(amount)) return '₹ 0';
  const num = Math.round(Number(amount));
  return '₹ ' + num.toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  });
};

export const formatDate = (date) => {
  if (!date) return '-';
  const d = new Date(date);
  if (isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
};

export const formatInputDate = (date) => {
  const d = date ? new Date(date) : new Date();
  if (isNaN(d.getTime())) return new Date().toLocaleDateString('en-CA');
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const getBalanceBadge = (amount, type) => {
  const isDr = type === 'Debit';
  return {
    text: `${formatCurrency(amount)} ${type === 'Debit' ? 'Dr' : 'Cr'}`,
    color: isDr ? 'text-blue-700 bg-blue-50 border-blue-200' : 'text-emerald-700 bg-emerald-50 border-emerald-200'
  };
};

export const formatCompanyPhones = (company) => {
  const primary = (company?.mobileNumber || company?.phoneNumber || company?.phone || '').trim();
  const alternate = (company?.alternatePhone || '').trim();
  if (primary && alternate && primary !== alternate) {
    return `${primary} , ${alternate}`;
  }
  return primary || alternate || '';
};
