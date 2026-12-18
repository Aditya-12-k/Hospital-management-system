const express = require('express');
const router = express.Router();
const c = require('../controllers/emergencyController');
const { protect, authorize } = require('../middleware/auth');

router.get('/', protect, c.getAll);
router.post('/', protect, authorize('admin'), c.create);
router.put('/:id', protect, authorize('admin'), c.update);
router.delete('/:id', protect, authorize('admin'), c.remove);

module.exports = router;