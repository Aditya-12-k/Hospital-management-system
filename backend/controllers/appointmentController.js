const Appointment = require('../models/Appointment');
const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');
const Bill = require('../models/Bill');
const User = require('../models/User');
const { sendAppointmentConfirmation, sendAppointmentStatusUpdate, sendBillNotification } = require('../utils/email');
const { parseLocalDate } = require('../utils/helpers');

const canAccessAppointment = async (req, appointment) => {
  if (req.user.role === 'admin') return true;
  if (req.user.role === 'patient') {
    const patient = await Patient.findOne({ userId: req.user._id });
    const aptPatId = (appointment.patientId?._id || appointment.patientId)?.toString();
    return Boolean(patient && aptPatId === patient._id.toString());
  }
  if (req.user.role === 'doctor') {
    const doctor = await Doctor.findOne({ userId: req.user._id });
    const aptDocId = (appointment.doctorId?._id || appointment.doctorId)?.toString();
    return Boolean(doctor && aptDocId === doctor._id.toString());
  }
  return false;
};

exports.createAppointment = async (req, res) => {
  try {
    const { patientId, doctorId, date, time, reason, notes } = req.body;

    let actualPatientId = patientId;
    if (req.user.role === 'patient') {
      const patient = await Patient.findOne({ userId: req.user._id });
      if (!patient) return res.status(400).json({ message: 'Create your patient profile first' });
      actualPatientId = patient._id;
    }

    const doctor = await Doctor.findById(doctorId).populate('userId', 'name email');
    if (!doctor) return res.status(404).json({ message: 'Doctor not found' });
    if (!doctor.isAvailable) return res.status(400).json({ message: 'Doctor currently unavailable' });

    // Validate date not in past
    const aptDate = parseLocalDate(date);
    if (Number.isNaN(aptDate.getTime())) return res.status(400).json({ message: 'Invalid date' });
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (aptDate < today) return res.status(400).json({ message: 'Cannot book past dates' });

    // Check doctor available on this day
    const dayOfWeek = aptDate.toLocaleDateString('en-US', { weekday: 'long' });
    const daySlots = doctor.availableSlots.filter(s => s.day === dayOfWeek);
    if (!daySlots.length) {
      return res.status(400).json({ message: `Doctor not available on ${dayOfWeek}` });
    }

    // Check time within doctor's available hours
    let timeInSlot = false;
    for (const slot of daySlots) {
      if (time >= slot.startTime && time < slot.endTime) {
        timeInSlot = true;
        break;
      }
    }
    if (!timeInSlot) {
      return res.status(400).json({ message: 'Selected time is outside doctor\'s available hours' });
    }

    // Double booking prevention (approved appointments block the slot; competing pending ones are auto-cancelled on approval)
    const startOfDay = new Date(aptDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(aptDate);
    endOfDay.setHours(23, 59, 59, 999);

    const existingApt = await Appointment.findOne({
      doctorId,
      date: { $gte: startOfDay, $lte: endOfDay },
      time,
      status: 'approved'
    });
    if (existingApt) {
      return res.status(400).json({ message: 'This time slot is already booked. Choose another time.' });
    }

    // Check max patients per slot
    const maxPerSlot = daySlots[0]?.maxPatients || 10;
    const bookedCount = await Appointment.countDocuments({
      doctorId,
      date: { $gte: startOfDay, $lte: endOfDay },
      time,
      status: { $in: ['pending', 'approved'] }
    });
    if (bookedCount >= maxPerSlot) {
      return res.status(400).json({ message: 'Maximum bookings reached for this slot' });
    }

    // Prevent patient from booking same doctor same day
    const patientSameDayApt = await Appointment.findOne({
      patientId: actualPatientId,
      doctorId,
      date: { $gte: startOfDay, $lte: endOfDay },
      status: { $in: ['pending', 'approved'] }
    });
    if (patientSameDayApt) {
      return res.status(400).json({ message: 'You already have an appointment with this doctor on this date' });
    }

    const appointment = await Appointment.create({
      patientId: actualPatientId,
      doctorId,
      date: aptDate,
      time,
      reason,
      notes: notes || '',
      status: 'pending'
    });

    const populated = await Appointment.findById(appointment._id)
      .populate({ path: 'patientId', populate: { path: 'userId', select: 'name email' } })
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'name email' } });

    // Send email notification
    const patientUser = populated.patientId?.userId;
    if (patientUser?.email) {
      sendAppointmentConfirmation(patientUser.email, patientUser.name, doctor.userId.name, date, time);
    }

    res.status(201).json({ message: 'Appointment booked successfully', appointment: populated });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getAllAppointments = async (req, res) => {
  try {
    const { status, date, page = 1, limit = 50, sortBy = 'date', sortOrder = 'desc' } = req.query;
    let query = {};

    if (status) query.status = status;
    if (date) {
      const s = parseLocalDate(date); s.setHours(0, 0, 0, 0);
      const e = parseLocalDate(date); e.setHours(23, 59, 59, 999);
      query.date = { $gte: s, $lte: e };
    }

    if (req.user.role === 'patient') {
      const patient = await Patient.findOne({ userId: req.user._id });
      if (patient) query.patientId = patient._id;
      else return res.json({ appointments: [], total: 0, page: 1, pages: 0 });
    } else if (req.user.role === 'doctor') {
      const doctor = await Doctor.findOne({ userId: req.user._id });
      if (doctor) query.doctorId = doctor._id;
      else return res.json({ appointments: [], total: 0, page: 1, pages: 0 });
    }

    const total = await Appointment.countDocuments(query);
    // Whitelist sortBy to prevent injection
    const allowedSort = ['date', 'createdAt', 'status', 'time'];
    const safeSort = allowedSort.includes(sortBy) ? sortBy : 'date';
    const sort = { [safeSort]: sortOrder === 'asc' ? 1 : -1 };

    const appointments = await Appointment.find(query)
      .populate({ path: 'patientId', populate: { path: 'userId', select: 'name email' } })
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'name email' } })
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(Number(limit));

    res.json({ appointments, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getAppointment = async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id)
      .populate({ path: 'patientId', populate: { path: 'userId', select: 'name email' } })
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'name email' } });
    if (!appointment) return res.status(404).json({ message: 'Not found' });
    if (!(await canAccessAppointment(req, appointment))) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    res.json(appointment);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// Update with auto bill generation
exports.updateAppointment = async (req, res) => {
  try {
    const { status, notes } = req.body;

    const appointment = await Appointment.findById(req.params.id)
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'name email' } })
      .populate({ path: 'patientId', populate: { path: 'userId', select: 'name email' } });

    if (!appointment) return res.status(404).json({ message: 'Not found' });
    if (!(await canAccessAppointment(req, appointment))) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    if (req.user.role === 'patient' && status && status !== 'cancelled') {
      return res.status(403).json({ message: 'Patients can only cancel appointments' });
    }

    const oldStatus = appointment.status;

    if (status) appointment.status = status;
    if (notes !== undefined) appointment.notes = notes;

    let generatedBill = null;

    // Auto-generate bill on completion
    if (status === 'completed' && oldStatus !== 'completed' && !appointment.billGenerated) {
      const doctor = await Doctor.findById(appointment.doctorId._id || appointment.doctorId);
      const doctorUser = doctor ? await User.findById(doctor.userId) : null;
      const doctorFees = doctor?.fees || 500;

      generatedBill = await Bill.create({
        patientId: appointment.patientId._id || appointment.patientId,
        doctorId: appointment.doctorId._id || appointment.doctorId,
        appointmentId: appointment._id,
        items: [{ description: `Consultation - Dr. ${doctorUser?.name || 'Doctor'}`, amount: doctorFees }],
        amount: doctorFees,
        paymentMethod: 'cash',
        status: 'pending',
        discount: 0,
        tax: 0
      });

      appointment.billGenerated = true;

      if (doctor) {
        doctor.totalPatients = (doctor.totalPatients || 0) + 1;
        await doctor.save();
      }
    }

    await appointment.save();

    // Email notifications after save succeeds
    const patEmail = appointment.patientId?.userId?.email;
    const patName = appointment.patientId?.userId?.name;
    const docName = appointment.doctorId?.userId?.name;
    if (generatedBill && patEmail) {
      sendBillNotification(patEmail, patName, generatedBill.invoiceNumber, generatedBill.finalAmount);
    }
    if (status && status !== oldStatus && patEmail) {
      sendAppointmentStatusUpdate(patEmail, patName, docName, appointment.date, appointment.time, status);
    }

    // ── Auto-cancel competing pending appointments when a slot is approved ──
    if (status === 'approved' && oldStatus !== 'approved') {
      const aptDate = new Date(appointment.date);
      const startOfDay = new Date(aptDate); startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(aptDate); endOfDay.setHours(23, 59, 59, 999);

      const competing = await Appointment.find({
        _id: { $ne: appointment._id },
        doctorId: appointment.doctorId._id || appointment.doctorId,
        date: { $gte: startOfDay, $lte: endOfDay },
        time: appointment.time,
        status: 'pending'
      });

      if (competing.length > 0) {
        await Appointment.updateMany(
          { _id: { $in: competing.map(c => c._id) } },
          { $set: { status: 'cancelled' } }
        );
        console.log(`Auto-cancelled ${competing.length} competing pending appointment(s) for slot ${appointment.time} on ${appointment.date}`);
      }
    }

    const updated = await Appointment.findById(appointment._id)
      .populate({ path: 'patientId', populate: { path: 'userId', select: 'name email' } })
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'name email' } });

    res.json({ message: `Appointment ${status || 'updated'}`, appointment: updated });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// Reschedule appointment
exports.rescheduleAppointment = async (req, res) => {
  try {
    const { date, time } = req.body;
    if (!date || !time) return res.status(400).json({ message: 'New date and time required' });

    const appointment = await Appointment.findById(req.params.id)
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'name email' } })
      .populate({ path: 'patientId', populate: { path: 'userId', select: 'name email' } });

    if (!appointment) return res.status(404).json({ message: 'Not found' });
    if (!(await canAccessAppointment(req, appointment))) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    if (!['pending', 'approved'].includes(appointment.status)) {
      return res.status(400).json({ message: 'Can only reschedule pending/approved appointments' });
    }

    // Validate new date
    const newDate = parseLocalDate(date);
    if (Number.isNaN(newDate.getTime())) return res.status(400).json({ message: 'Invalid date' });
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (newDate < today) return res.status(400).json({ message: 'Cannot reschedule to past' });

    // Check doctor availability
    const doctorId = appointment.doctorId._id || appointment.doctorId;
    const doctor = await Doctor.findById(doctorId);
    if (!doctor || !doctor.isAvailable) {
      return res.status(400).json({ message: 'Doctor currently unavailable' });
    }
    const dayOfWeek = newDate.toLocaleDateString('en-US', { weekday: 'long' });
    const daySlots = doctor.availableSlots?.filter(s => s.day === dayOfWeek) || [];

    if (!daySlots.length) return res.status(400).json({ message: `Doctor not available on ${dayOfWeek}` });

    let timeInSlot = false;
    for (const slot of daySlots) {
      if (time >= slot.startTime && time < slot.endTime) { timeInSlot = true; break; }
    }
    if (!timeInSlot) return res.status(400).json({ message: 'Time outside available hours' });

    // Check double booking
    const sod = new Date(newDate); sod.setHours(0, 0, 0, 0);
    const eod = new Date(newDate); eod.setHours(23, 59, 59, 999);

    const conflict = await Appointment.findOne({
      _id: { $ne: appointment._id },
      doctorId,
      date: { $gte: sod, $lte: eod },
      time,
      status: 'approved'
    });
    if (conflict) return res.status(400).json({ message: 'New time slot already booked' });

    // Save old info
    appointment.rescheduledFrom = {
      date: appointment.date,
      time: appointment.time
    };
    appointment.date = newDate;
    appointment.time = time;
    appointment.status = 'pending';

    await appointment.save();

    // Email
    const patEmail = appointment.patientId?.userId?.email;
    if (patEmail) {
      sendAppointmentStatusUpdate(
        patEmail,
        appointment.patientId?.userId?.name,
        appointment.doctorId?.userId?.name,
        date, time, 'rescheduled'
      );
    }

    const updated = await Appointment.findById(appointment._id)
      .populate({ path: 'patientId', populate: { path: 'userId', select: 'name email' } })
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'name email' } });

    res.json({ message: 'Appointment rescheduled', appointment: updated });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.deleteAppointment = async (req, res) => {
  try {
    const a = await Appointment.findById(req.params.id);
    if (!a) return res.status(404).json({ message: 'Not found' });
    if (a.billGenerated) return res.status(400).json({ message: 'Cannot delete: bill exists' });
    await Appointment.findByIdAndDelete(req.params.id);
    res.json({ message: 'Appointment deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// ─── Walk-In / Offline Appointment (Admin Only) ───────────────────────────────
exports.createWalkInAppointment = async (req, res) => {
  try {
    const {
      // Patient identification — either existing patientId OR fresh details
      existingPatientId,
      patientName,
      age,
      gender,
      phone,
      address,
      bloodGroup,
      // Appointment details
      doctorId,
      date,
      time,
      reason,
      notes
    } = req.body;

    if (!doctorId || !date || !time || !reason) {
      return res.status(400).json({ message: 'doctorId, date, time and reason are required' });
    }

    const doctor = await Doctor.findById(doctorId).populate('userId', 'name email');
    if (!doctor) return res.status(404).json({ message: 'Doctor not found' });

    let actualPatientId = existingPatientId;
    let walkInInfo = {};
    let isNewPatient = false;

    if (!existingPatientId) {
      // Validate required fields for new walk-in patient
      if (!patientName || !age || !gender || !phone || !address) {
        return res.status(400).json({
          message: 'For new walk-in patients: patientName, age, gender, phone and address are required'
        });
      }

      // Look up an existing patient by phone number to avoid duplicates
      const existingPatient = await Patient.findOne({ phone });
      if (existingPatient) {
        actualPatientId = existingPatient._id;
        walkInInfo = { name: patientName, phone, age, gender, address, bloodGroup: bloodGroup || '' };
      } else {
        // Create a guest User account
        const crypto = require('crypto');
        const randomPass = crypto.randomBytes(10).toString('hex');
        const sanitizedName = patientName.trim().toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8);
        const suffix = Date.now().toString().slice(-6);          // 6-digit suffix
        // username must be <= 30 chars:  wk_ (3) + name (<=8) + _ (1) + suffix (6) = max 18
        const username = `wk_${sanitizedName}_${suffix}`;
        const email = `wk${suffix}@walkin.in`;

        const newUser = await User.create({
          name: patientName.trim(),
          username,
          email,
          password: randomPass,
          role: 'patient',
          isActive: true
        });

        const newPatient = await Patient.create({
          userId: newUser._id,
          age: Number(age),
          gender,
          phone,
          address: address.trim(),
          bloodGroup: bloodGroup || ''
        });

        actualPatientId = newPatient._id;
        isNewPatient = true;
        walkInInfo = { name: patientName.trim(), phone, age: Number(age), gender, address: address.trim(), bloodGroup: bloodGroup || '' };
      }
    } else {
      // Existing patient — still capture walkInInfo for display
      const existingPatient = await Patient.findById(existingPatientId).populate('userId', 'name');
      if (!existingPatient) return res.status(404).json({ message: 'Patient not found' });
      walkInInfo = {
        name: existingPatient.userId?.name || '',
        phone: existingPatient.phone,
        age: existingPatient.age,
        gender: existingPatient.gender,
        address: existingPatient.address,
        bloodGroup: existingPatient.bloodGroup || ''
      };
    }

    const aptDate = parseLocalDate(date);
    if (Number.isNaN(aptDate.getTime())) {
      return res.status(400).json({ message: 'Invalid date' });
    }

    // Check for double-booking for this doctor at the same time
    const startOfDay = new Date(aptDate); startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(aptDate); endOfDay.setHours(23, 59, 59, 999);

    const existingApt = await Appointment.findOne({
      doctorId,
      date: { $gte: startOfDay, $lte: endOfDay },
      time,
      status: 'approved'
    });
    if (existingApt) {
      return res.status(400).json({ message: 'This time slot is already booked for this doctor. Choose another time.' });
    }

    const appointment = await Appointment.create({
      patientId: actualPatientId,
      doctorId,
      date: aptDate,
      time,
      reason,
      notes: notes || '',
      status: 'approved',   // walk-in is immediately approved
      isWalkIn: true,
      walkInPatientInfo: walkInInfo
    });

    // Auto-cancel competing pending appointments for this walk-in approved slot
    await Appointment.updateMany(
      {
        _id: { $ne: appointment._id },
        doctorId,
        date: { $gte: startOfDay, $lte: endOfDay },
        time,
        status: 'pending'
      },
      { $set: { status: 'cancelled' } }
    );

    const populated = await Appointment.findById(appointment._id)
      .populate({ path: 'patientId', populate: { path: 'userId', select: 'name email' } })
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'name email' } });

    res.status(201).json({
      message: 'Walk-in appointment registered successfully',
      appointment: populated,
      isNewPatient
    });
  } catch (error) {
    console.error('Walk-in error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};