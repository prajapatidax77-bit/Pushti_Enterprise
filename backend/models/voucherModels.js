import './Ledger.js';
import { PurchaseVoucher } from './PurchaseVoucher.js';
import { SalesVoucher } from './SalesVoucher.js';
import { PaymentVoucher } from './PaymentVoucher.js';
import { ReceiptVoucher } from './ReceiptVoucher.js';
import { JournalVoucher } from './JournalVoucher.js';

export const VOUCHER_MODELS = {
  Purchase: PurchaseVoucher,
  Sales: SalesVoucher,
  Payment: PaymentVoucher,
  Receipt: ReceiptVoucher,
  Journal: JournalVoucher
};

export const getModelByVoucherType = (type) => {
  return VOUCHER_MODELS[type] || null;
};

export const generateNextVoucherNumber = async (type) => {
  const Model = getModelByVoucherType(type);
  const prefix = {
    Purchase: 'PUR-',
    Sales: 'SAL-',
    Payment: 'PMT-',
    Receipt: 'RCT-',
    Journal: 'JRN-'
  }[type] || 'VCH-';

  if (!Model) return `${prefix}0001`;

  const docs = await Model.find({}, { voucherNumber: 1 }).lean();
  const existingSet = new Set(docs.map(d => String(d.voucherNumber || '').trim()));

  const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const prefixRegex = new RegExp(`^${escapedPrefix}(\\d+)$`, 'i');
  let maxNum = 0;

  for (const numStr of existingSet) {
    const match = numStr.match(prefixRegex);
    if (match) {
      const parsed = parseInt(match[1], 10);
      if (parsed > maxNum) maxNum = parsed;
    }
  }

  let candidateNum = Math.max(maxNum + 1, 1);
  let nextNumber = `${prefix}${String(candidateNum).padStart(4, '0')}`;
  while (existingSet.has(nextNumber)) {
    candidateNum += 1;
    nextNumber = `${prefix}${String(candidateNum).padStart(4, '0')}`;
  }

  return nextNumber;
};

const compareVoucherField = (a, b, field, dir) => {
  const direction = dir >= 0 ? 1 : -1;
  if (field === 'date' || field === 'createdAt' || field === 'updatedAt') {
    const timeA = a[field] ? new Date(a[field]).getTime() : 0;
    const timeB = b[field] ? new Date(b[field]).getTime() : 0;
    if (timeA !== timeB) return (timeA - timeB) * direction;
    return 0;
  }
  if (field === '_id') {
    return String(a._id || '').localeCompare(String(b._id || '')) * direction;
  }
  const valA = String(a[field] ?? '');
  const valB = String(b[field] ?? '');
  if (valA !== valB) {
    return valA.localeCompare(valB, undefined, { numeric: true, sensitivity: 'base' }) * direction;
  }
  return 0;
};

export const getAllVouchers = async (query = {}, sort = { date: 1, voucherNumber: 1 }, options = {}) => {
  const { lean = true, populate = true, limitPerModel = 0 } = options;

  const buildQuery = (Model, populateFields = []) => {
    let q = Model.find(query).sort(sort);
    if (limitPerModel > 0) {
      q = q.limit(limitPerModel);
    }
    if (populate) {
      for (const field of populateFields) {
        q = q.populate(field);
      }
    }
    if (lean) {
      q = q.lean();
    }
    return q;
  };

  const [purchases, sales, payments, receipts, journals] = await Promise.all([
    buildQuery(PurchaseVoucher, ['partyLedger', 'entries.ledger']),
    buildQuery(SalesVoucher, ['partyLedger', 'entries.ledger']),
    buildQuery(PaymentVoucher, ['partyLedger', 'bankCashLedger', 'entries.ledger']),
    buildQuery(ReceiptVoucher, ['partyLedger', 'bankCashLedger', 'entries.ledger']),
    buildQuery(JournalVoucher, ['entries.ledger'])
  ]);

  const all = [...purchases, ...sales, ...payments, ...receipts, ...journals];
  const sortEntries = Object.entries(sort || { date: 1 });

  return all.sort((a, b) => {
    for (const [field, dir] of sortEntries) {
      const cmp = compareVoucherField(a, b, field, dir);
      if (cmp !== 0) return cmp;
    }
    return 0;
  });
};

export const countAllVouchers = async (query = {}) => {
  const counts = await Promise.all([
    PurchaseVoucher.countDocuments(query),
    SalesVoucher.countDocuments(query),
    PaymentVoucher.countDocuments(query),
    ReceiptVoucher.countDocuments(query),
    JournalVoucher.countDocuments(query)
  ]);
  return counts.reduce((acc, c) => acc + c, 0);
};

export const findVoucherByIdAcrossAll = async (id) => {
  for (const Model of Object.values(VOUCHER_MODELS)) {
    const doc = await Model.findById(id);
    if (doc) {
      if (Model.schema.paths['partyLedger']) await doc.populate('partyLedger');
      if (Model.schema.paths['bankCashLedger']) await doc.populate('bankCashLedger');
      if (Model.schema.paths['entries.ledger']) await doc.populate('entries.ledger');
      return doc;
    }
  }
  return null;
};

export const deleteVoucherByIdAcrossAll = async (id) => {
  for (const Model of Object.values(VOUCHER_MODELS)) {
    const v = await Model.findById(id);
    if (v) {
      await Model.findByIdAndDelete(id);
      return v;
    }
  }
  return null;
};

export const hasLedgerTransactions = async (ledgerId) => {
  for (const Model of Object.values(VOUCHER_MODELS)) {
    const found = await Model.findOne({
      $or: [
        { 'entries.ledger': ledgerId },
        { partyLedger: ledgerId },
        { bankCashLedger: ledgerId }
      ]
    });
    if (found) return true;
  }
  return false;
};
