import { Company } from '../models/Company.js';

export const getCompany = async (req, res, next) => {
  try {
    let company = await Company.findOne();
    if (!company) {
      company = await Company.create({
        companyName: 'Tally Prime Solutions Pvt. Ltd.',
        financialYear: '2026-2027'
      });
    }
    res.json({ success: true, data: company });
  } catch (error) {
    next(error);
  }
};

export const updateCompany = async (req, res, next) => {
  try {
    let company = await Company.findOne();
    if (!company) {
      company = await Company.create(req.body);
    } else {
      Object.assign(company, req.body);
      await company.save();
    }
    res.json({ success: true, message: 'Company updated successfully', data: company });
  } catch (error) {
    next(error);
  }
};
