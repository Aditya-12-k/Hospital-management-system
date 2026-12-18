const express = require('express');
const router = express.Router();
const c = require('../controllers/reportController');
const { protect, authorize } = require('../middleware/auth');

router.get('/dashboard', protect, authorize('admin'), c.getDashboardStats);
router.get('/data', protect, authorize('admin'), c.getReportData);

module.exports = router;