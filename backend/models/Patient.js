const mongoose = require('mongoose');

const patientSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  age: {
    type: Number,
    required: [true, 'Age is required'],
    min: [0, 'Invalid age'],
    max: [150, 'Invalid age']
  },
  gender: {
    type: String,
    required: [true, 'Gender is required'],
    enum: ['Male', 'Female', 'Other']
  },
  phone: {
    type: String,
    required: [true, 'Phone is required'],
    match: [/^[0-9]{10}$/, 'Phone must be 10 digits']
  },
  address: {
    type: String,
    required: [true, 'Address is required'],
    trim: true,
    minlength: [5, 'Address too short']
  },
  bloodGroup: {
    type: String,
    enum: ['A+','A-','B+','B-','AB+','AB-','O+','O-',''],
    default: ''
  },
  emergencyContact: {
    name: { type: String, default: '' },
    phone: { type: String, default: '' },
    relation: { type: String, default: '' }
  },
  medicalHistory: [{
    condition: { type: String, trim: true },
    diagnosedDate: { type: Date },
    notes: { type: String, trim: true },
    status: { type: String, enum: ['active','resolved'], default: 'active' }
  }],
  prescriptions: [{
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor' },
    doctorName: { type: String },
    date: { type: Date, default: Date.now },
    medicines: [{
      name: { type: String, required: true },
      dosage: { type: String, required: true },
      duration: { type: String, required: true },
      instructions: { type: String, default: '' }
    }],
    diagnosis: { type: String, required: true },
    notes: { type: String, default: '' }
  }],
  allergies: [{ type: String, trim: true }]
}, { timestamps: true });

module.exports = mongoose.model('Patient', patientSchema);