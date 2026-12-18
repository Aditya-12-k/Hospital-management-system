const mongoose = require('mongoose');

const appointmentSchema = new mongoose.Schema({
  patientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Patient',
    required: [true, 'Patient is required']
  },
  doctorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Doctor',
    required: [true, 'Doctor is required']
  },
  date: {
    type: Date,
    required: [true, 'Date is required']
  },
  time: {
    type: String,
    required: [true, 'Time is required']
  },
  endTime: {
    type: String,
    default: ''
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'completed', 'cancelled', 'rescheduled'],
    default: 'pending'
  },
  reason: {
    type: String,
    required: [true, 'Reason is required'],
    trim: true,
    minlength: [3, 'Reason too short']
  },
  notes: { type: String, trim: true, default: '' },
  billGenerated: { type: Boolean, default: false },
  rescheduledFrom: {
    date: { type: Date },
    time: { type: String }
  },
  slotIndex: { type: Number, default: -1 },
  isWalkIn: { type: Boolean, default: false },
  walkInPatientInfo: {
    name: { type: String, default: '' },
    phone: { type: String, default: '' },
    age: { type: Number },
    gender: { type: String, default: '' },
    address: { type: String, default: '' },
    bloodGroup: { type: String, default: '' }
  }
}, { timestamps: true });

// Compound index to prevent double booking
appointmentSchema.index(
  { doctorId: 1, date: 1, time: 1 },
  { unique: false }
);

module.exports = mongoose.model('Appointment', appointmentSchema);