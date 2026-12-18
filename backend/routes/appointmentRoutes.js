const express = require('express');
const router = express.Router();
const c = require('../controllers/appointmentController');
const { protect, authorize } = require('../middleware/auth');
const { validateAppointment } = require('../middleware/validate');

router.post('/', protect, validateAppointment, c.createAppointment);
router.post('/walk-in', protect, authorize('admin'), c.createWalkInAppointment);
router.get('/', protect, c.getAllAppointments);
router.get('/:id', protect, c.getAppointment);
router.put('/:id', protect, c.updateAppointment);
router.put('/:id/reschedule', protect, c.rescheduleAppointment);
router.delete('/:id', protect, authorize('admin'), c.deleteAppointment);

module.exports = router;