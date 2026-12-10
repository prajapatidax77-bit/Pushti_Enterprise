export const errorHandler = (err, req, res, next) => {
  console.error(`[Error] ${err.stack || err.message}`);
  if (err.code === 11000) {
    const dupField = err.keyValue ? Object.keys(err.keyValue)[0] : 'value';
    const dupVal = err.keyValue ? Object.values(err.keyValue)[0] : '';
    const message = dupField === 'voucherNumber'
      ? `Voucher number "${dupVal}" already exists`
      : `Duplicate ${dupField} "${dupVal}" already exists`;
    return res.status(400).json({
      success: false,
      message,
      stack: process.env.NODE_ENV === 'production' ? null : err.stack
    });
  }
  const statusCode = res.statusCode === 200 ? 500 : res.statusCode;
  res.status(statusCode).json({
    success: false,
    message: err.message || 'Internal Server Error',
    stack: process.env.NODE_ENV === 'production' ? null : err.stack
  });
};
