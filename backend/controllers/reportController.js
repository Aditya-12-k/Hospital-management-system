const Appointment = require('../models/Appointment');
const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');
const Bill = require('../models/Bill');

exports.getDashboardStats = async (req, res) => {
  try {
    const [totalPatients, totalDoctors, totalAppointments, totalBills] = await Promise.all([
      Patient.countDocuments(),
      Doctor.countDocuments(),
      Appointment.countDocuments(),
      Bill.countDocuments()
    ]);

    const [pendingApt, approvedApt, completedApt, cancelledApt] = await Promise.all([
      Appointment.countDocuments({ status: 'pending' }),
      Appointment.countDocuments({ status: 'approved' }),
      Appointment.countDocuments({ status: 'completed' }),
      Appointment.countDocuments({ status: 'cancelled' })
    ]);

    const [pendingBills, paidBills] = await Promise.all([
      Bill.countDocuments({ status: 'pending' }),
      Bill.countDocuments({ status: 'paid' })
    ]);

    const [paidRev, totalBilled, pendingRev] = await Promise.all([
      Bill.aggregate([{ $match: { status: 'paid' } }, { $group: { _id: null, total: { $sum: '$finalAmount' } } }]),
      Bill.aggregate([{ $match: { status: { $in: ['pending', 'paid'] } } }, { $group: { _id: null, total: { $sum: '$finalAmount' } } }]),
      Bill.aggregate([{ $match: { status: 'pending' } }, { $group: { _id: null, total: { $sum: '$finalAmount' } } }])
    ]);

    const today = new Date(); today.setHours(0,0,0,0);
    const tomorrow = new Date(today); tomorrow.setDate(tomorrow.getDate() + 1);
    const todayApts = await Appointment.countDocuments({ date: { $gte: today, $lt: tomorrow } });

    const recentAppointments = await Appointment.find()
      .populate({ path: 'patientId', populate: { path: 'userId', select: 'name' } })
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'name' } })
      .sort({ createdAt: -1 }).limit(10);

    const recentBills = await Bill.find()
      .populate({ path: 'patientId', populate: { path: 'userId', select: 'name' } })
      .sort({ createdAt: -1 }).limit(5);

    const specDistribution = await Doctor.aggregate([
      { $group: { _id: '$specialization', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    res.json({
      stats: {
        totalPatients, totalDoctors, totalAppointments, totalBills,
        pendingAppointments: pendingApt, approvedAppointments: approvedApt,
        completedAppointments: completedApt, cancelledAppointments: cancelledApt,
        pendingBills, paidBills,
        totalRevenue: paidRev[0]?.total || 0,
        totalBilledAmount: totalBilled[0]?.total || 0,
        pendingRevenueAmount: pendingRev[0]?.total || 0,
        todayAppointments: todayApts
      },
      recentAppointments,
      recentBills,
      specDistribution
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getReportData = async (req, res) => {
  try {
    const { type, startDate, endDate, page = 1, limit = 100 } = req.query;
    const filter = {};
    if (startDate && endDate) {
      filter.createdAt = { $gte: new Date(startDate), $lte: new Date(new Date(endDate).setHours(23,59,59)) };
    }

    let data, total;

    switch (type) {
      case 'appointments':
        total = await Appointment.countDocuments(filter);
        data = await Appointment.find(filter)
          .populate({ path: 'patientId', populate: { path: 'userId', select: 'name email' } })
          .populate({ path: 'doctorId', populate: { path: 'userId', select: 'name email' } })
          .sort({ date: -1 }).skip((page-1)*limit).limit(Number(limit));
        break;
      case 'billing':
        total = await Bill.countDocuments(filter);
        data = await Bill.find(filter)
          .populate({ path: 'patientId', populate: { path: 'userId', select: 'name email' } })
          .populate({ path: 'doctorId', populate: { path: 'userId', select: 'name email' } })
          .sort({ createdAt: -1 }).skip((page-1)*limit).limit(Number(limit));
        break;
      case 'revenue':
        total = await Bill.countDocuments({ ...filter, status: 'paid' });
        data = await Bill.find({ ...filter, status: 'paid' })
          .populate({ path: 'patientId', populate: { path: 'userId', select: 'name' } })
          .populate({ path: 'doctorId', populate: { path: 'userId', select: 'name' } })
          .sort({ paidDate: -1 }).skip((page-1)*limit).limit(Number(limit));
        break;
      case 'patients':
        total = await Patient.countDocuments(filter);
        data = await Patient.find(filter).populate('userId', 'name email username')
          .sort({ createdAt: -1 }).skip((page-1)*limit).limit(Number(limit));
        break;
      case 'doctors':
        total = await Doctor.countDocuments(filter);
        data = await Doctor.find(filter).populate('userId', 'name email username')
          .sort({ createdAt: -1 }).skip((page-1)*limit).limit(Number(limit));
        break;
      default:
        return res.status(400).json({ message: 'Invalid report type' });
    }

    res.json({ data, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};