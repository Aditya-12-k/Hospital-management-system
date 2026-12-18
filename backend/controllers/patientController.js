const Patient = require('../models/Patient');
const User = require('../models/User');
const Doctor = require('../models/Doctor');

exports.createPatient = async (req, res) => {
  try {
    const { userId, age, gender, phone, address, bloodGroup, medicalHistory, allergies, emergencyContact } = req.body;
    const targetUserId = req.user.role === 'patient' ? req.user._id : (userId || req.user._id);

    const existing = await Patient.findOne({ userId: targetUserId });
    if (existing) return res.status(400).json({ message: 'Patient profile already exists' });

    const patient = await Patient.create({
      userId: targetUserId, age, gender, phone, address,
      bloodGroup, medicalHistory: medicalHistory || [],
      allergies: allergies || [], emergencyContact: emergencyContact || {}
    });

    const populated = await Patient.findById(patient._id).populate('userId', 'name email username');
    res.status(201).json({ message: 'Patient profile created', patient: populated });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getAllPatients = async (req, res) => {
  try {
    const { search, page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'desc' } = req.query;
    let query = {};

    if (search) {
      const users = await User.find({
        role: 'patient',
        $or: [
          { name: { $regex: search, $options: 'i' } },
          { email: { $regex: search, $options: 'i' } }
        ]
      }).select('_id');
      const uids = users.map(u => u._id);
      query = {
        $or: [
          { userId: { $in: uids } },
          { phone: { $regex: search, $options: 'i' } },
          { bloodGroup: { $regex: search, $options: 'i' } }
        ]
      };
    }

    const total = await Patient.countDocuments(query);
    const allowedSort = ['createdAt', 'age', 'gender'];
    const safeSort = allowedSort.includes(sortBy) ? sortBy : 'createdAt';
    const sort = { [safeSort]: sortOrder === 'asc' ? 1 : -1 };

    const patients = await Patient.find(query)
      .populate('userId', 'name email username')
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(Number(limit));

    res.json({ patients, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getPatient = async (req, res) => {
  try {
    const patient = await Patient.findById(req.params.id)
      .populate('userId', 'name email username')
      .populate('prescriptions.doctorId');
    if (!patient) return res.status(404).json({ message: 'Patient not found' });
    if (req.user.role === 'patient' && patient.userId?._id?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    res.json(patient);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getPatientByUserId = async (req, res) => {
  try {
    if (req.user.role === 'patient' && req.params.userId !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    const patient = await Patient.findOne({ userId: req.params.userId })
      .populate('userId', 'name email username')
      .populate('prescriptions.doctorId');
    if (!patient) return res.status(404).json({ message: 'Patient profile not found' });
    res.json(patient);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.updatePatient = async (req, res) => {
  try {
    const patient = await Patient.findById(req.params.id);
    if (!patient) return res.status(404).json({ message: 'Patient not found' });

    if (req.user.role === 'patient' && patient.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    ['age','gender','phone','address','bloodGroup','medicalHistory','allergies','emergencyContact'].forEach(f => {
      if (req.body[f] !== undefined) patient[f] = req.body[f];
    });

    await patient.save();
    const updated = await Patient.findById(patient._id).populate('userId', 'name email username');
    res.json({ message: 'Patient updated', patient: updated });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.deletePatient = async (req, res) => {
  try {
    const patient = await Patient.findById(req.params.id);
    if (!patient) return res.status(404).json({ message: 'Patient not found' });
    await Patient.findByIdAndDelete(req.params.id);
    res.json({ message: 'Patient deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.addPrescription = async (req, res) => {
  try {
    const { medicines, diagnosis, notes } = req.body;
    if (!medicines?.length) return res.status(400).json({ message: 'At least one medicine required' });
    if (!diagnosis?.trim()) return res.status(400).json({ message: 'Diagnosis required' });

    const patient = await Patient.findById(req.params.id);
    if (!patient) return res.status(404).json({ message: 'Patient not found' });

    const doctor = await Doctor.findOne({ userId: req.user._id });
    const doctorUser = await User.findById(req.user._id);

    patient.prescriptions.push({
      doctorId: doctor?._id,
      doctorName: doctorUser?.name || 'Doctor',
      medicines, diagnosis, notes: notes || '', date: new Date()
    });

    await patient.save();
    res.json({ message: 'Prescription added', patient });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};