const dns = require("dns")
dns.setServers(["8.8.8.8"])
// ✅ Admin + Test Patient add karo — existing data delete nahi hoga
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const User = require('./models/User');
const Patient = require('./models/Patient');

dotenv.config();

const seed = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB\n');

    // ═══ ADMIN ═══
    const existingAdmin = await User.findOne({ username: 'admin' });
    if (existingAdmin) {
      console.log('⏭️  Admin already exists');
    } else {
      await User.create({
        username: 'admin',
        email: 'admin@hospital.com',
        password: 'admin123',
        name: 'System Admin',
        role: 'admin'
      });
      console.log('✅ Admin created — admin / admin123');
    }

    // ═══ PATIENT 1 ═══
    const existingPat1 = await User.findOne({ username: 'patient1' });
    if (existingPat1) {
      console.log('⏭️  Patient1 already exists');
    } else {
      const pat1 = await User.create({
        username: 'patient1',
        email: 'patient1@email.com',
        password: 'patient123',
        name: 'Rahul Kumar',
        role: 'patient'
      });
      await Patient.create({
        userId: pat1._id,
        age: 28,
        gender: 'Male',
        phone: '9876543220',
        address: '123 Main Street, New Delhi',
        bloodGroup: 'O+',
        medicalHistory: [{ condition: 'Hypertension', diagnosedDate: new Date('2024-03-15'), notes: 'Controlled', status: 'active' }],
        allergies: ['Penicillin'],
        emergencyContact: { name: 'Priya Kumar', phone: '9876543221', relation: 'Spouse' }
      });
      console.log('✅ Patient created — patient1 / patient123 (Rahul Kumar)');
    }

    // ═══ PATIENT 2 ═══
    const existingPat2 = await User.findOne({ username: 'patient2' });
    if (existingPat2) {
      console.log('⏭️  Patient2 already exists');
    } else {
      const pat2 = await User.create({
        username: 'patient2',
        email: 'patient2@email.com',
        password: 'patient123',
        name: 'Anita Sharma',
        role: 'patient'
      });
      await Patient.create({
        userId: pat2._id,
        age: 35,
        gender: 'Female',
        phone: '9876543230',
        address: '456 Park Avenue, Mumbai',
        bloodGroup: 'B+',
        medicalHistory: [{ condition: 'Diabetes Type 2', diagnosedDate: new Date('2023-01-10'), notes: 'On medication', status: 'active' }],
        emergencyContact: { name: 'Raj Sharma', phone: '9876543231', relation: 'Husband' }
      });
      console.log('✅ Patient created — patient2 / patient123 (Anita Sharma)');
    }

    console.log('\n════════════════════════════════════════');
    console.log('🏥 All Accounts Ready!');
    console.log('════════════════════════════════════════');
    console.log('\n📋 Login Credentials:');
    console.log('   Admin:    admin / admin123');
    console.log('   Patient:  patient1 / patient123');
    console.log('   Patient:  patient2 / patient123');
    console.log('   Doctors:  dr_arjun_sharma / doctor123 (+ 9 more)');
    console.log('');

    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
};

seed();
