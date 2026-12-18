const express = require('express');
const router = express.Router();
const c = require('../controllers/patientController');
const { protect, authorize } = require('../middleware/auth');
const { validatePatient } = require('../middleware/validate');

router.post('/', protect, validatePatient, c.createPatient);
router.get('/', protect, authorize('admin', 'doctor'), c.getAllPatients);
router.get('/user/:userId', protect, c.getPatientByUserId);
router.get('/:id', protect, c.getPatient);
router.put('/:id', protect, c.updatePatient);
router.delete('/:id', protect, authorize('admin'), c.deletePatient);
router.post('/:id/prescription', protect, authorize('doctor','admin'), c.addPrescription);

module.exports = router;