const express = require('express');
const router = express.Router();
const c = require('../controllers/billController');
const { protect, authorize } = require('../middleware/auth');
const { validateBill } = require('../middleware/validate');

router.post('/', protect, authorize('admin','doctor'), validateBill, c.createBill);
router.post('/create-order', protect, c.createRazorpayOrder);
router.post('/verify-payment', protect, c.verifyPayment);
router.get('/', protect, c.getAllBills);
router.get('/:id', protect, c.getBill);
router.put('/:id', protect, authorize('admin'), c.updateBill);
router.delete('/:id', protect, authorize('admin'), c.deleteBill);

module.exports = router;