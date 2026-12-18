const express = require('express');
const router = express.Router();
const c = require('../controllers/doctorController');
const { protect, authorize } = require('../middleware/auth');
const { validateDoctor } = require('../middleware/validate');

router.post('/', protect, authorize('admin'), validateDoctor, c.createDoctor);
router.post('/create-full', protect, authorize('admin'), c.createDoctorFull);
router.get('/', protect, c.getAllDoctors);
router.get('/available-slots', protect, c.getAvailableSlots);
router.get('/user/:userId', protect, c.getDoctorByUserId);
router.get('/:id', protect, c.getDoctor);
router.put('/:id', protect, authorize('admin', 'doctor'), c.updateDoctor);
router.delete('/:id', protect, authorize('admin'), c.deleteDoctor);

module.exports = router;