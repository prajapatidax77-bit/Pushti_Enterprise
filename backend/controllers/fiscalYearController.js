import mongoose from 'mongoose';
import { FiscalYear } from '../models/FiscalYear.js';
import { Company } from '../models/Company.js';

export const getFiscalYears = async (req, res, next) => {
  try {
    let years = await FiscalYear.find().sort({ startDate: -1 });
    if (years.length === 0) {
      // Seed default fiscal years if empty
      years = await FiscalYear.create([
        {
          year: '2025-2026',
          startDate: new Date('2025-04-01'),
          endDate: new Date('2026-03-31'),
          status: 'Previous',
          isActive: true
        },
        {
          year: '2026-2027',
          startDate: new Date('2026-04-01'),
          endDate: new Date('2027-03-31'),
          status: 'Current',
          isActive: false
        },
        {
          year: '2024-2025',
          startDate: new Date('2024-04-01'),
          endDate: new Date('2025-03-31'),
          status: 'Previous',
          isActive: false
        }
      ]);
    }
    res.json({ success: true, data: years });
  } catch (error) {
    next(error);
  }
};

export const createFiscalYear = async (req, res, next) => {
  try {
    const { year, startDate, endDate, isActive } = req.body;
    if (!year || !startDate || !endDate) {
      return res.status(400).json({ success: false, message: 'Fiscal Year, Start Date, and End Date are required' });
    }

    const cleanYear = year.trim();
    const existing = await FiscalYear.findOne({ year: cleanYear });
    if (existing) {
      return res.status(400).json({ success: false, message: `Fiscal Year ${cleanYear} already exists` });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    const now = new Date();
    let status = 'Current';
    if (end < now) status = 'Previous';
    else if (start > now) status = 'Upcoming';

    if (isActive) {
      await FiscalYear.updateMany({}, { isActive: false });
    }

    const newFY = await FiscalYear.create({
      year: cleanYear,
      startDate: start,
      endDate: end,
      status,
      isActive: !!isActive
    });

    if (isActive) {
      await Company.findOneAndUpdate({}, { financialYear: cleanYear });
    }

    res.status(201).json({ success: true, message: 'Fiscal Year created successfully', data: newFY });
  } catch (error) {
    next(error);
  }
};

export const activateFiscalYear = async (req, res, next) => {
  try {
    const { id } = req.params;
    let fy = null;
    if (typeof id === 'string' && id.match(/^[0-9a-fA-F]{24}$/)) {
      fy = await FiscalYear.findById(id);
    }
    if (!fy) {
      fy = await FiscalYear.findOne({ year: id });
    }
    if (!fy) {
      return res.status(404).json({ success: false, message: 'Fiscal Year not found' });
    }

    await FiscalYear.updateMany({}, { isActive: false });
    fy.isActive = true;
    await fy.save();

    await Company.findOneAndUpdate({}, { financialYear: fy.year });

    const allYears = await FiscalYear.find().sort({ startDate: -1 });
    res.json({ success: true, message: `Fiscal Year ${fy.year} activated!`, data: allYears, activeYear: fy.year });
  } catch (error) {
    next(error);
  }
};

export const deleteFiscalYear = async (req, res, next) => {
  try {
    const { id } = req.params;
    await FiscalYear.findByIdAndDelete(id);
    res.json({ success: true, message: 'Fiscal Year deleted' });
  } catch (error) {
    next(error);
  }
};