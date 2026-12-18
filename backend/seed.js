const dns = require("dns")
dns.setServers(["8.8.8.8"])
// ⚠️ SAFETY GUARD: Never run seed in production
if (process.env.NODE_ENV === 'production') {
  console.error('❌ Seed script cannot run in production! Exiting.');
  process.exit(1);
}


const mongoose = require('mongoose');
const dotenv = require('dotenv');
const User = require('./models/User');
const Patient = require('./models/Patient');
const Doctor = require('./models/Doctor');
const Appointment = require('./models/Appointment');
const Bill = require('./models/Bill');
const EmergencyContact = require('./models/EmergencyContact');

dotenv.config();

const seed = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    await Promise.all([
      User.deleteMany({}), Patient.deleteMany({}), Doctor.deleteMany({}),
      Appointment.deleteMany({}), Bill.deleteMany({}), EmergencyContact.deleteMany({})
    ]);

    // Admin
    await User.create({ username: 'admin', email: 'admin@hospital.com', password: 'admin123', name: 'System Admin', role: 'admin' });

    // Doctors
    const doc1 = await User.create({ username: 'drsmith', email: 'drsmith@hospital.com', password: 'doctor123', name: 'Dr. John Smith', role: 'doctor' });
    const doctor1 = await Doctor.create({
      userId: doc1._id, specialization: 'Cardiology', experience: 12, fees: 500,
      phone: '9876543210', qualification: 'MD Cardiology, AIIMS', department: 'Cardiology',
      availableSlots: [
        { day: 'Monday', startTime: '09:00', endTime: '17:00', maxPatients: 8 },
        { day: 'Wednesday', startTime: '09:00', endTime: '17:00', maxPatients: 8 },
        { day: 'Friday', startTime: '09:00', endTime: '13:00', maxPatients: 5 }
      ], rating: 4.5, totalPatients: 150
    });

    const doc2 = await User.create({ username: 'drjones', email: 'drjones@hospital.com', password: 'doctor123', name: 'Dr. Sarah Jones', role: 'doctor' });
    const doctor2 = await Doctor.create({
      userId: doc2._id, specialization: 'Orthopedics', experience: 8, fees: 600,
      phone: '9876543211', qualification: 'MS Orthopedics', department: 'Orthopedics',
      availableSlots: [
        { day: 'Tuesday', startTime: '10:00', endTime: '18:00', maxPatients: 10 },
        { day: 'Thursday', startTime: '10:00', endTime: '18:00', maxPatients: 10 },
        { day: 'Saturday', startTime: '10:00', endTime: '14:00', maxPatients: 5 }
      ], rating: 4.2, totalPatients: 120
    });

    const doc3 = await User.create({ username: 'drpatel', email: 'drpatel@hospital.com', password: 'doctor123', name: 'Dr. Priya Patel', role: 'doctor' });
    await Doctor.create({
      userId: doc3._id, specialization: 'Dermatology', experience: 6, fees: 400,
      phone: '9876543212', qualification: 'MD Dermatology', department: 'Dermatology',
      availableSlots: [
        { day: 'Monday', startTime: '10:00', endTime: '16:00', maxPatients: 8 },
        { day: 'Tuesday', startTime: '10:00', endTime: '16:00', maxPatients: 8 },
        { day: 'Thursday', startTime: '10:00', endTime: '16:00', maxPatients: 8 }
      ], rating: 4.7, totalPatients: 200
    });

    // Patients
    const pat1 = await User.create({ username: 'patient1', email: 'patient1@email.com', password: 'patient123', name: 'Rahul Kumar', role: 'patient' });
    const patient1 = await Patient.create({
      userId: pat1._id, age: 30, gender: 'Male', phone: '9876543220',
      address: '123 Main Street, New Delhi', bloodGroup: 'O+',
      medicalHistory: [{ condition: 'Hypertension', diagnosedDate: new Date('2022-03-15'), notes: 'Controlled', status: 'active' }],
      allergies: ['Penicillin'], emergencyContact: { name: 'Priya Kumar', phone: '9876543221', relation: 'Spouse' }
    });

    const pat2 = await User.create({ username: 'patient2', email: 'patient2@email.com', password: 'patient123', name: 'Anita Sharma', role: 'patient' });
    const patient2 = await Patient.create({
      userId: pat2._id, age: 45, gender: 'Female', phone: '9876543230',
      address: '456 Park Avenue, Mumbai', bloodGroup: 'B+',
      medicalHistory: [{ condition: 'Diabetes Type 2', diagnosedDate: new Date('2020-01-10'), notes: 'On insulin', status: 'active' }],
      emergencyContact: { name: 'Raj Sharma', phone: '9876543231', relation: 'Husband' }
    });

    // Appointments with bills
    const apt1 = await Appointment.create({
      patientId: patient1._id, doctorId: doctor1._id,
      date: new Date(), time: '10:00', status: 'completed',
      reason: 'Chest pain', billGenerated: true
    });

    await Bill.create({
      patientId: patient1._id, doctorId: doctor1._id, appointmentId: apt1._id,
      items: [{ description: 'Consultation - Dr. John Smith', amount: 500 }, { description: 'ECG', amount: 300 }],
      amount: 800, paymentMethod: 'cash', status: 'paid', paidDate: new Date(), finalAmount: 800
    });

    await Appointment.create({
      patientId: patient2._id, doctorId: doctor2._id,
      date: new Date(Date.now() + 86400000), time: '11:00', status: 'pending',
      reason: 'Knee pain'
    });

    await Appointment.create({
      patientId: patient1._id, doctorId: doctor1._id,
      date: new Date(Date.now() + 172800000), time: '14:00', status: 'approved',
      reason: 'Follow up'
    });

    // Emergency Contacts
    const emergencyData = [
      { name: 'Ambulance', number: '102', category: 'ambulance', description: 'National Ambulance Service', priority: 10 },
      { name: 'Emergency Ambulance', number: '108', category: 'ambulance', description: 'Emergency Response Service', priority: 9 },
      { name: 'Police', number: '100', category: 'police', description: 'Police Emergency', priority: 10 },
      { name: 'Fire Brigade', number: '101', category: 'fire', description: 'Fire Emergency', priority: 10 },
      { name: 'Women Helpline', number: '1091', category: 'women_helpline', description: 'Women in Distress', priority: 8 },
      { name: 'Child Helpline', number: '1098', category: 'child_helpline', description: 'Child Welfare', priority: 8 },
      { name: 'Disaster Management', number: '1078', category: 'disaster', description: 'NDMA Helpline', priority: 7 },
      { name: 'Blood Bank', number: '1910', category: 'blood_bank', description: 'Red Cross Blood Bank', priority: 7 },
      { name: 'Mental Health', number: '08046110007', category: 'mental_health', description: 'iCall Helpline', priority: 6 },
      { name: 'Poison Control', number: '1800-11-6117', category: 'poison_control', description: 'National Poison Centre', priority: 8 },
      { name: 'City General Hospital', number: '1800-123-4567', category: 'hospital', description: 'Our Hospital 24/7', priority: 10 },
      { name: 'Medical Emergency', number: '112', category: 'ambulance', description: 'Unified Emergency Number', priority: 10 }
    ];

    await EmergencyContact.insertMany(emergencyData);

    console.log('\n✅ Seed completed!');
    console.log('\n📋 Login Credentials:');
    console.log('  Admin:   admin / admin123  OR  admin@hospital.com');
    console.log('  Doctor:  drsmith / doctor123  OR  drsmith@hospital.com');
    console.log('  Doctor:  drjones / doctor123');
    console.log('  Doctor:  drpatel / doctor123');
    console.log('  Patient: patient1 / patient123  OR  patient1@email.com');
    console.log('  Patient: patient2 / patient123');
    console.log('\n💡 Login works with username OR email!');
    process.exit(0);
  } catch (error) {
    console.error('Seed error:', error);
    process.exit(1);
  }
};

seed();