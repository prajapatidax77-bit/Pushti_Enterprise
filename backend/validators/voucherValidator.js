export const validateVoucherPayload = (data) => {
  const errors = [];
  if (!data.voucherType) errors.push('voucherType is required');
  if (!['Purchase', 'Sales', 'Payment', 'Receipt', 'Journal'].includes(data.voucherType)) {
    errors.push('Invalid voucherType');
  }
  if (!data.voucherNumber || !String(data.voucherNumber).trim()) errors.push('voucherNumber is required');
  if (!data.date) errors.push('date is required');

  if (!data.entries || !Array.isArray(data.entries) || data.entries.length < 2) {
    errors.push('At least two entries (Debit and Credit) are required');
  }

  return {
    isValid: errors.length === 0,
    errors
  };
};
