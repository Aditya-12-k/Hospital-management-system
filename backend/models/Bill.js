const mongoose = require('mongoose');
const { generateInvoiceNumber } = require('../utils/helpers');

const billSchema = new mongoose.Schema({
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
  appointmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Appointment',
    required: [true, 'Appointment is required']
  },
  items: [{
    description: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 }
  }],
  amount: {
    type: Number,
    required: [true, 'Amount is required'],
    min: [0, 'Invalid amount']
  },
  paymentMethod: {
    type: String,
    enum: ['cash', 'online', 'card', 'upi'],
    default: 'cash',
    required: true
  },
  razorpayOrderId: { type: String },
  razorpayPaymentId: { type: String },
  status: {
    type: String,
    enum: ['pending','paid','cancelled'],
    default: 'pending'
  },
  invoiceNumber: {
    type: String,
    unique: true
  },
  paidDate: { type: Date },
  discount: { type: Number, default: 0, min: 0 },
  tax: { type: Number, default: 0, min: 0 },
  finalAmount: { type: Number, default: 0 }
}, { timestamps: true });

billSchema.pre('save', function(next) {
  if (!this.invoiceNumber) {
    this.invoiceNumber = generateInvoiceNumber();
  }
  this.finalAmount = Math.max(0, this.amount - this.discount + this.tax);
  next();
});

module.exports = mongoose.model('Bill', billSchema);