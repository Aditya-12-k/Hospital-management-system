const jwt = require('jsonwebtoken');

const generateToken = (id, role) => {
  return jwt.sign({ id, role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE
  });
};

// Invoice: INV-DDMMYYYY-XXXX (unique, date-based, no repeat)
const generateInvoiceNumber = () => {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  const ms = String(now.getMilliseconds()).padStart(3, '0');
  return `INV-${dd}${mm}${yyyy}-${rand}${ms}`;
};

const parseLocalDate = (dateInput) => {
  if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
    const [y, m, d] = dateInput.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  return new Date(dateInput);
};

module.exports = { generateToken, generateInvoiceNumber, parseLocalDate };