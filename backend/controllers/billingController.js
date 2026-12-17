import { Billing } from '../models/Billing.js';

const buildBillingPayload = (body = {}) => {
  const customerName = String(body.customerName || '').trim();
  const itemName = String(body.itemName || '').trim();
  const unit = body.unit === 'LTR' ? 'LTR' : 'KG';
  const qty = Number(body.qty);
  const rate = Number(body.rate);
  const otherCharges = Number(body.otherCharges) || 0;

  if (!customerName) {
    return { error: 'Customer name is required' };
  }
  if (!itemName) {
    return { error: 'Item name is required' };
  }
  if (!Number.isFinite(qty) || qty <= 0) {
    return { error: 'Valid quantity (> 0) is required' };
  }
  if (!Number.isFinite(rate) || rate <= 0) {
    return { error: 'Valid rate (> 0) is required' };
  }
  if (!Number.isFinite(otherCharges) || otherCharges < 0) {
    return { error: 'Other charges cannot be negative' };
  }

  const effectiveQty = unit === 'KG' ? qty / 1.03 : qty;
  const computedAmount = Math.round(effectiveQty * rate + otherCharges);
  const parsedDate = body.date ? new Date(body.date) : new Date();

  return {
    data: {
      customerName,
      customerAddress: String(body.customerAddress || '').trim(),
      customerContact: String(body.customerContact || '').trim(),
      date: isNaN(parsedDate.getTime()) ? new Date() : parsedDate,
      driverName: String(body.driverName || '').trim(),
      vehicleNo: String(body.vehicleNo || '').trim(),
      driverNo: String(body.driverNo || '').trim(),
      itemName,
      qty,
      unit,
      rate,
      otherCharges,
      remarks: String(body.remarks || '').trim(),
      effectiveQty,
      amount: Number.isFinite(Number(body.amount)) ? Math.round(Number(body.amount)) : computedAmount
    }
  };
};

export const getBillings = async (req, res, next) => {
  try {
    const billings = await Billing.find().sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: billings });
  } catch (error) {
    next(error);
  }
};

export const createBilling = async (req, res, next) => {
  try {
    const parsed = buildBillingPayload(req.body);
    if (parsed.error) {
      return res.status(400).json({ success: false, message: parsed.error });
    }

    const bill = await Billing.create(parsed.data);
    res.status(201).json({
      success: true,
      message: `Bill for ${bill.customerName} saved successfully`,
      data: bill
    });
  } catch (error) {
    next(error);
  }
};

export const bulkCreateBillings = async (req, res, next) => {
  try {
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    const validDocs = [];

    for (const item of items) {
      const parsed = buildBillingPayload(item);
      if (!parsed.error) {
        validDocs.push(parsed.data);
      }
    }

    if (validDocs.length === 0) {
      return res.json({ success: true, data: [], insertedCount: 0 });
    }

    const inserted = await Billing.insertMany(validDocs);
    res.status(201).json({
      success: true,
      insertedCount: inserted.length,
      data: inserted
    });
  } catch (error) {
    next(error);
  }
};

export const updateBilling = async (req, res, next) => {
  try {
    const parsed = buildBillingPayload(req.body);
    if (parsed.error) {
      return res.status(400).json({ success: false, message: parsed.error });
    }

    const updated = await Billing.findByIdAndUpdate(
      req.params.id,
      parsed.data,
      { new: true, runValidators: true }
    );

    if (!updated) {
      return res.status(404).json({ success: false, message: 'Billing record not found' });
    }

    res.json({
      success: true,
      message: `Bill for ${updated.customerName} updated successfully`,
      data: updated
    });
  } catch (error) {
    next(error);
  }
};

export const deleteBilling = async (req, res, next) => {
  try {
    const deleted = await Billing.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Billing record not found' });
    }

    res.json({
      success: true,
      message: 'Billing record deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

export const clearAllBillings = async (req, res, next) => {
  try {
    await Billing.deleteMany({});
    res.json({
      success: true,
      message: 'All billing records cleared successfully'
    });
  } catch (error) {
    next(error);
  }
};
