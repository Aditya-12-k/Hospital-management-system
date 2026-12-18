const mongoose = require('mongoose');

const emergencyContactSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  number: { type: String, required: true, trim: true },
  category: {
    type: String,
    required: true,
    enum: ['ambulance','police','fire','hospital','blood_bank','poison_control','disaster','mental_health','women_helpline','child_helpline','other']
  },
  description: { type: String, default: '', trim: true },
  isActive: { type: Boolean, default: true },
  priority: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model('EmergencyContact', emergencyContactSchema);