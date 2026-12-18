const { body, query, validationResult } = require('express-validator');

const handle = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      message: 'Validation failed',
      errors: errors.array().map(e => ({ field: e.path, message: e.msg }))
    });
  }
  next();
};

exports.validateRegistration = [
  body('username').trim().notEmpty().withMessage('Username required').isLength({ min: 3 }).withMessage('Min 3 chars').matches(/^[a-z0-9_]+$/).withMessage('Only lowercase, numbers, underscore'),
  body('email').trim().notEmpty().withMessage('Email required').isEmail().withMessage('Invalid email'),
  body('password').notEmpty().withMessage('Password required').isLength({ min: 6 }).withMessage('Min 6 chars'),
  body('name').trim().notEmpty().withMessage('Name required').isLength({ min: 2 }).withMessage('Min 2 chars'),
  body('role').optional().isIn(['patient']).withMessage('Only patient registration allowed'),
  handle
];

exports.validateLogin = [
  body('identifier').trim().notEmpty().withMessage('Username or email required'),
  body('password').notEmpty().withMessage('Password required'),
  handle
];

exports.validatePatient = [
  body('age').notEmpty().withMessage('Age required').isInt({ min: 0, max: 150 }).withMessage('Age 0-150'),
  body('gender').notEmpty().withMessage('Gender required').isIn(['Male', 'Female', 'Other']).withMessage('Invalid gender'),
  body('phone').notEmpty().withMessage('Phone required').matches(/^[0-9]{10}$/).withMessage('10 digits'),
  body('address').trim().notEmpty().withMessage('Address required').isLength({ min: 5 }).withMessage('Min 5 chars'),
  handle
];

exports.validateDoctor = [
  body('specialization').trim().notEmpty().withMessage('Specialization required'),
  body('experience').notEmpty().withMessage('Experience required').isInt({ min: 0 }).withMessage('Invalid'),
  body('fees').notEmpty().withMessage('Fees required').isFloat({ min: 0 }).withMessage('Invalid'),
  body('phone').notEmpty().withMessage('Phone required').matches(/^[0-9]{10}$/).withMessage('10 digits'),
  body('qualification').trim().notEmpty().withMessage('Qualification required'),
  handle
];

exports.validateAppointment = [
  body('doctorId').notEmpty().withMessage('Doctor required'),
  body('date').notEmpty().withMessage('Date required').isDate().withMessage('Invalid date format (YYYY-MM-DD)'),
  body('time').notEmpty().withMessage('Time required'),
  body('reason').trim().notEmpty().withMessage('Reason required').isLength({ min: 3 }).withMessage('Min 3 chars'),
  handle
];

exports.validateBill = [
  body('patientId').notEmpty().withMessage('Patient required'),
  body('doctorId').notEmpty().withMessage('Doctor required'),
  body('appointmentId').notEmpty().withMessage('Appointment required'),
  body('amount').notEmpty().withMessage('Amount required').isFloat({ min: 0 }).withMessage('Invalid'),
  body('paymentMethod').optional().isIn(['cash', 'online', 'card', 'upi']).withMessage('Invalid payment method'),
  handle
];