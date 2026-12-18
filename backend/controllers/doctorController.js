const Doctor = require('../models/Doctor');
const User = require('../models/User');
const Appointment = require('../models/Appointment');
const mongoose = require('mongoose');
const { parseLocalDate } = require('../utils/helpers');

// Admin creates doctor account + profile in one step
exports.createDoctorFull = async (req, res) => {
  try {
    const {
      // Account fields
      name, username, email, password,
      // Profile fields
      specialization, experience, fees, phone, qualification, department, availableSlots
    } = req.body;

    // Validate required account fields
    if (!name || !username || !email || !password) {
      return res.status(400).json({ message: 'Name, username, email, and password are required' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    // Validate required profile fields
    if (!specialization || experience === undefined || experience === '' || fees === undefined || fees === '' || !phone || !qualification) {
      return res.status(400).json({ message: 'Specialization, experience, fees, phone, and qualification are required' });
    }
    if (!/^[0-9]{10}$/.test(phone)) {
      return res.status(400).json({ message: 'Phone must be exactly 10 digits' });
    }

    // Check username/email uniqueness
    const exists = await User.findOne({ $or: [{ email: email.toLowerCase() }, { username: username.toLowerCase() }] });
    if (exists) return res.status(400).json({ message: 'Username or email already in use' });

    // Validate slots
    if (availableSlots?.length) {
      for (const slot of availableSlots) {
        if (!slot.day || !slot.startTime || !slot.endTime) {
          return res.status(400).json({ message: 'Each slot needs day, start time, end time' });
        }
        if (slot.startTime >= slot.endTime) {
          return res.status(400).json({ message: `Invalid time range for ${slot.day}` });
        }
      }
    }

    // Create the user account
    const user = await User.create({
      username: username.toLowerCase(),
      email: email.toLowerCase(),
      password,
      name,
      role: 'doctor'
    });

    // Create the doctor profile
    const doctor = await Doctor.create({
      userId: user._id,
      specialization,
      experience: Number(experience),
      fees: Number(fees),
      phone,
      qualification,
      department: department || 'General',
      availableSlots: availableSlots || []
    });

    const populated = await Doctor.findById(doctor._id).populate('userId', 'name email username');
    res.status(201).json({ message: 'Doctor account and profile created successfully', doctor: populated });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};



exports.createDoctor = async (req, res) => {
  try {
    const { userId, specialization, experience, fees, phone, qualification, department, availableSlots } = req.body;

    if (!userId) return res.status(400).json({ message: 'User ID required' });

    // Validate if userId is a valid ObjectId
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ message: 'Invalid User ID format' });
    }

    const user = await User.findById(userId);
    if (!user || user.role !== 'doctor') {
      return res.status(400).json({ message: 'Invalid doctor user account' });
    }

    const existing = await Doctor.findOne({ userId });
    if (existing) return res.status(400).json({ message: 'Doctor profile exists' });

    // Validate slots
    if (availableSlots?.length) {
      for (const slot of availableSlots) {
        if (!slot.day || !slot.startTime || !slot.endTime) {
          return res.status(400).json({ message: 'Each slot needs day, start time, end time' });
        }
        if (slot.startTime >= slot.endTime) {
          return res.status(400).json({ message: `Invalid time range for ${slot.day}` });
        }
      }
    }

    const doctor = await Doctor.create({
      userId, specialization, experience, fees, phone, qualification,
      department: department || 'General',
      availableSlots: availableSlots || []
    });

    const populated = await Doctor.findById(doctor._id).populate('userId', 'name email username');
    res.status(201).json({ message: 'Doctor profile created', doctor: populated });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getAllDoctors = async (req, res) => {
  try {
    const { search, specialization, page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'desc' } = req.query;
    let query = {};

    if (specialization) query.specialization = { $regex: specialization, $options: 'i' };

    const allowedSort = ['createdAt', 'specialization', 'experience', 'fees', 'rating', 'totalPatients'];
    const safeSort = allowedSort.includes(sortBy) ? sortBy : 'createdAt';
    const sort = { [safeSort]: sortOrder === 'asc' ? 1 : -1 };

    let doctors = await Doctor.find(query)
      .populate('userId', 'name email username')
      .sort(sort);

    if (search) {
      const users = await User.find({
        role: 'doctor',
        $or: [
          { name: { $regex: search, $options: 'i' } },
          { email: { $regex: search, $options: 'i' } }
        ]
      }).select('_id');
      const uids = users.map(u => u._id.toString());
      doctors = doctors.filter(d =>
        uids.includes(d.userId?._id?.toString()) ||
        d.specialization?.toLowerCase().includes(search.toLowerCase()) ||
        d.qualification?.toLowerCase().includes(search.toLowerCase()) ||
        d.department?.toLowerCase().includes(search.toLowerCase())
      );
    }

    const total = doctors.length;
    const skip = (page - 1) * limit;
    const paginated = doctors.slice(skip, skip + Number(limit));

    res.json({ doctors: paginated, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getDoctor = async (req, res) => {
  try {
    const doctor = await Doctor.findById(req.params.id).populate('userId', 'name email username');
    if (!doctor) return res.status(404).json({ message: 'Doctor not found' });
    res.json(doctor);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getDoctorByUserId = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ userId: req.params.userId }).populate('userId', 'name email username');
    if (!doctor) return res.status(404).json({ message: 'Doctor profile not found' });
    res.json(doctor);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// Get available time slots for a doctor on a specific date
exports.getAvailableSlots = async (req, res) => {
  try {
    const { doctorId, date } = req.query;
    if (!doctorId || !date) return res.status(400).json({ message: 'Doctor ID and date required' });

    const doctor = await Doctor.findById(doctorId);
    if (!doctor) return res.status(404).json({ message: 'Doctor not found' });

    const targetDate = parseLocalDate(date);
    if (Number.isNaN(targetDate.getTime())) {
      return res.status(400).json({ message: 'Invalid date' });
    }

    const dayOfWeek = targetDate.toLocaleDateString('en-US', { weekday: 'long' });
    const daySlots = doctor.availableSlots.filter(s => s.day === dayOfWeek);

    if (!daySlots.length) return res.json({ slots: [], message: `Doctor not available on ${dayOfWeek}` });

    // Generate 30-min time slots
    const allSlots = [];
    for (const slot of daySlots) {
      let [sh, sm] = slot.startTime.split(':').map(Number);
      const [eh, em] = slot.endTime.split(':').map(Number);
      const endMin = eh * 60 + em;

      while (sh * 60 + sm < endMin) {
        allSlots.push(`${String(sh).padStart(2, '0')}:${String(sm).padStart(2, '0')}`);
        sm += 30;
        if (sm >= 60) { sh++; sm -= 60; }
      }
    }

    // Find booked (approved) slots for this date — pending no longer blocks
    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);

    const booked = await Appointment.find({
      doctorId,
      date: { $gte: startOfDay, $lte: endOfDay },
      status: 'approved'          // only approved blocks the slot
    }).select('time');

    const bookedTimes = booked.map(a => a.time);

    // Filter out past time slots if date is today
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const currentMin = now.getHours() * 60 + now.getMinutes();

    const available = allSlots.filter(t => {
      if (bookedTimes.includes(t)) return false;        // booked
      if (date === todayStr) {                            // past
        const [h, m] = t.split(':').map(Number);
        if (h * 60 + m <= currentMin) return false;
      }
      return true;
    });

    res.json({ slots: available, bookedSlots: bookedTimes, totalSlots: allSlots.length });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.updateDoctor = async (req, res) => {
  try {
    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) return res.status(404).json({ message: 'Doctor not found' });

    if (req.user.role === 'doctor' && doctor.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (req.body.availableSlots?.length) {
      for (const slot of req.body.availableSlots) {
        if (slot.startTime >= slot.endTime) {
          return res.status(400).json({ message: `Invalid time range for ${slot.day}` });
        }
      }
    }

    ['specialization', 'experience', 'fees', 'phone', 'qualification', 'department', 'availableSlots', 'isAvailable'].forEach(f => {
      if (req.body[f] !== undefined) doctor[f] = req.body[f];
    });

    await doctor.save();
    const updated = await Doctor.findById(doctor._id).populate('userId', 'name email username');
    res.json({ message: 'Doctor updated', doctor: updated });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.deleteDoctor = async (req, res) => {
  try {
    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) return res.status(404).json({ message: 'Doctor not found' });

    // Check for active appointments
    const activeApts = await Appointment.countDocuments({
      doctorId: doctor._id,
      status: { $in: ['pending', 'approved'] }
    });
    if (activeApts > 0) {
      return res.status(400).json({ message: `Cannot delete: ${activeApts} active appointments exist` });
    }

    await Doctor.findByIdAndDelete(req.params.id);
    res.json({ message: 'Doctor deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};