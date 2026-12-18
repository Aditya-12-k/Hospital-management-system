const Bill = require('../models/Bill');
const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');
const Appointment = require('../models/Appointment');
const crypto = require('crypto');

exports.createBill = async (req, res) => {
  try {
    const { patientId, doctorId, appointmentId, items, amount, discount, tax } = req.body;

    if (!items?.length) return res.status(400).json({ message: 'At least one item required' });
    for (const item of items) {
      if (!item.description?.trim()) return res.status(400).json({ message: 'All items need description' });
      if (item.amount < 0) return res.status(400).json({ message: 'Amounts cannot be negative' });
    }

    if (appointmentId) {
      const existingBill = await Bill.findOne({ appointmentId });
      if (existingBill) return res.status(400).json({ message: 'Bill already exists for this appointment' });
    }

    const bill = await Bill.create({
      patientId, doctorId, appointmentId, items, amount,
      paymentMethod: 'cash', status: 'pending',
      discount: discount || 0, tax: tax || 0
    });

    // Mark appointment as billed
    if (appointmentId) {
      await Appointment.findByIdAndUpdate(appointmentId, { billGenerated: true });
    }

    const populated = await Bill.findById(bill._id)
      .populate({ path: 'patientId', populate: { path: 'userId', select: 'name email' } })
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'name email' } })
      .populate('appointmentId');

    res.status(201).json({ message: 'Bill created', bill: populated });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getAllBills = async (req, res) => {
  try {
    const { status, page = 1, limit = 50, sortBy = 'createdAt', sortOrder = 'desc' } = req.query;
    let query = {};

    if (status) query.status = status;

    if (req.user.role === 'patient') {
      const patient = await Patient.findOne({ userId: req.user._id });
      if (patient) query.patientId = patient._id;
      else return res.json({ bills: [], total: 0, page: 1, pages: 0 });
    } else if (req.user.role === 'doctor') {
      const doctor = await Doctor.findOne({ userId: req.user._id });
      if (doctor) query.doctorId = doctor._id;
      else return res.json({ bills: [], total: 0, page: 1, pages: 0 });
    }

    const total = await Bill.countDocuments(query);
    // Whitelist sortBy to prevent injection
    const allowedSort = ['createdAt', 'amount', 'status', 'paidDate'];
    const safeSort = allowedSort.includes(sortBy) ? sortBy : 'createdAt';
    const sort = { [safeSort]: sortOrder === 'asc' ? 1 : -1 };

    const bills = await Bill.find(query)
      .populate({ path: 'patientId', populate: { path: 'userId', select: 'name email' } })
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'name email' } })
      .populate('appointmentId')
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(Number(limit));

    res.json({ bills, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getBill = async (req, res) => {
  try {
    const bill = await Bill.findById(req.params.id)
      .populate({ path: 'patientId', populate: { path: 'userId', select: 'name email' } })
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'name email' } })
      .populate('appointmentId');
    if (!bill) return res.status(404).json({ message: 'Not found' });
    if (req.user.role === 'patient' && bill.patientId?.userId?._id?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    if (req.user.role === 'doctor' && bill.doctorId?.userId?._id?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    res.json(bill);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.updateBill = async (req, res) => {
  try {
    const { status, items, amount, discount, tax } = req.body;
    const bill = await Bill.findById(req.params.id);
    if (!bill) return res.status(404).json({ message: 'Not found' });

    if (status) { bill.status = status; if (status === 'paid') bill.paidDate = new Date(); }
    if (items) bill.items = items;
    if (amount !== undefined) bill.amount = amount;
    if (discount !== undefined) bill.discount = discount;
    if (tax !== undefined) bill.tax = tax;
    bill.paymentMethod = 'cash';

    await bill.save();
    const updated = await Bill.findById(bill._id)
      .populate({ path: 'patientId', populate: { path: 'userId', select: 'name email' } })
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'name email' } });

    res.json({ message: 'Bill updated', bill: updated });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.deleteBill = async (req, res) => {
  try {
    const bill = await Bill.findById(req.params.id);
    if (!bill) return res.status(404).json({ message: 'Not found' });
    // Reset appointment billGenerated
    if (bill.appointmentId) {
      await Appointment.findByIdAndUpdate(bill.appointmentId, { billGenerated: false });
    }
    await Bill.findByIdAndDelete(req.params.id);
    res.json({ message: 'Bill deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// ═══════════════════════════════════════════════════════════
// ══════════ RAZORPAY ONLINE PAYMENT ═══════════════════════
// ═══════════════════════════════════════════════════════════

// Create payment order (Razorpay if configured, otherwise automatic Demo Mode)
exports.createRazorpayOrder = async (req, res) => {
  try {
    const { billId } = req.body;
    if (!billId) return res.status(400).json({ message: 'Bill ID required' });

    const bill = await Bill.findById(billId);
    if (!bill) return res.status(404).json({ message: 'Bill not found' });

    // Only the bill owner (patient) can pay online
    if (req.user.role !== 'patient') {
      return res.status(403).json({ message: 'Only the patient can initiate online payment for their bill' });
    }
    const patient = await Patient.findOne({ userId: req.user._id });
    if (!patient || bill.patientId.toString() !== patient._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to pay this bill' });
    }

    if (bill.status === 'paid') return res.status(400).json({ message: 'Bill already paid' });
    if (bill.status === 'cancelled') return res.status(400).json({ message: 'Cancelled bill cannot be paid' });

    const payableAmount = bill.finalAmount ?? bill.amount ?? 0;
    const amount = Math.round(payableAmount * 100); // paise mein
    if (amount < 100) {
      return res.status(400).json({ message: 'Minimum payable amount for online payment is ₹1' });
    }

    const hasRazorpayKeys = Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);

    if (!hasRazorpayKeys) {
      // Built-in Demo/Test Gateway Mode (works without PAN or Razorpay keys)
      const demoOrderId = `order_demo_${crypto.randomBytes(8).toString('hex')}`;
      bill.razorpayOrderId = demoOrderId;
      await bill.save();

      return res.json({
        mode: 'demo',
        orderId: demoOrderId,
        amount,
        currency: 'INR',
        billId: bill._id,
        invoiceNumber: bill.invoiceNumber
      });
    }

    const Razorpay = require('razorpay');
    const razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET
    });

    const order = await razorpay.orders.create({
      amount,
      currency: 'INR',
      receipt: bill.invoiceNumber || `bill_${bill._id}`,
      notes: {
        billId: bill._id.toString(),
        patientId: bill.patientId.toString(),
        hospital: process.env.HOSPITAL_NAME || 'City General Hospital'
      }
    });

    // Save order ID to bill
    bill.razorpayOrderId = order.id;
    await bill.save();

    res.json({
      mode: 'razorpay',
      key: process.env.RAZORPAY_KEY_ID,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      billId: bill._id,
      invoiceNumber: bill.invoiceNumber
    });
  } catch (error) {
    console.error('Payment order error:', error);
    res.status(500).json({ message: 'Payment initiation failed', error: error.message });
  }
};

// Verify payment (Razorpay HMAC signature or Demo Mode order) and mark bill as paid
exports.verifyPayment = async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      billId,
      paymentMethod
    } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !billId) {
      return res.status(400).json({ message: 'Order ID, Payment ID and Bill ID required' });
    }

    const bill = await Bill.findById(billId);
    if (!bill) return res.status(404).json({ message: 'Bill not found' });

    if (req.user.role !== 'patient') {
      return res.status(403).json({ message: 'Only the patient can verify online payment for their bill' });
    }
    const patient = await Patient.findOne({ userId: req.user._id });
    if (!patient || bill.patientId.toString() !== patient._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to verify this payment' });
    }

    if (bill.status === 'paid') {
      return res.status(400).json({ message: 'Bill already paid' });
    }

    if (bill.razorpayOrderId && bill.razorpayOrderId !== razorpay_order_id) {
      return res.status(400).json({ message: 'Order ID mismatch for this bill' });
    }

    const hasRazorpayKeys = Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
    const isDemoOrder = razorpay_order_id.startsWith('order_demo_') && !hasRazorpayKeys;

    if (!isDemoOrder) {
      if (!hasRazorpayKeys) {
        return res.status(400).json({ message: 'Razorpay secret not configured on server' });
      }
      if (!razorpay_signature) {
        return res.status(400).json({ message: 'Payment signature required' });
      }

      const body = razorpay_order_id + '|' + razorpay_payment_id;
      const expectedSignature = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(body)
        .digest('hex');

      if (expectedSignature !== razorpay_signature) {
        return res.status(400).json({ message: 'Payment verification failed — invalid signature' });
      }
    }

    const allowedOnlineMethods = ['online', 'card', 'upi'];
    const savedMethod = allowedOnlineMethods.includes(paymentMethod) ? paymentMethod : 'online';

    // Mark bill as paid
    bill.status = 'paid';
    bill.paidDate = new Date();
    bill.paymentMethod = savedMethod;
    bill.razorpayPaymentId = razorpay_payment_id;
    await bill.save();

    const updated = await Bill.findById(bill._id)
      .populate({ path: 'patientId', populate: { path: 'userId', select: 'name email' } })
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'name email' } });

    res.json({ message: 'Payment verified! Bill paid successfully ✅', bill: updated });
  } catch (error) {
    console.error('Payment verify error:', error);
    res.status(500).json({ message: 'Payment verification failed', error: error.message });
  }
};