const dns = require("dns")
dns.setServers(["8.8.8.8"])
// ✅ SAFE SEED — Sirf Doctors Add Karta Hai, Existing Data Delete Nahi Karta
// Run: node seed_doctors.js

if (process.env.NODE_ENV === 'production') {
  console.error('❌ Seed script cannot run in production! Exiting.');
  process.exit(1);
}

const mongoose = require('mongoose');
const dotenv = require('dotenv');
const User = require('./models/User');
const Doctor = require('./models/Doctor');

dotenv.config();

const doctorsData = [
  {
    user: {
      username: 'dr_arjun_sharma',
      email: 'arjun.sharma@cityhospital.com',
      password: 'doctor123',
      name: 'Arjun Sharma',
      role: 'doctor'
    },
    profile: {
      specialization: 'Cardiology',
      experience: 14,
      fees: 800,
      phone: '9871234501',
      qualification: 'MD Cardiology, MBBS - AIIMS New Delhi',
      department: 'Cardiology',
      availableSlots: [
        { day: 'Monday',    startTime: '09:00', endTime: '13:00', maxPatients: 8 },
        { day: 'Wednesday', startTime: '09:00', endTime: '13:00', maxPatients: 8 },
        { day: 'Friday',    startTime: '14:00', endTime: '18:00', maxPatients: 8 }
      ],
      rating: 4.8,
      totalPatients: 320,
      isAvailable: true
    }
  },
  {
    user: {
      username: 'dr_priya_mehta',
      email: 'priya.mehta@cityhospital.com',
      password: 'doctor123',
      name: 'Priya Mehta',
      role: 'doctor'
    },
    profile: {
      specialization: 'Gynecology',
      experience: 11,
      fees: 700,
      phone: '9871234502',
      qualification: 'MS Gynecology & Obstetrics - KEM Mumbai',
      department: 'Gynecology',
      availableSlots: [
        { day: 'Monday',    startTime: '10:00', endTime: '14:00', maxPatients: 10 },
        { day: 'Tuesday',   startTime: '10:00', endTime: '14:00', maxPatients: 10 },
        { day: 'Thursday',  startTime: '10:00', endTime: '14:00', maxPatients: 10 },
        { day: 'Saturday',  startTime: '09:00', endTime: '12:00', maxPatients: 6 }
      ],
      rating: 4.9,
      totalPatients: 540,
      isAvailable: true
    }
  },
  {
    user: {
      username: 'dr_rohit_verma',
      email: 'rohit.verma@cityhospital.com',
      password: 'doctor123',
      name: 'Rohit Verma',
      role: 'doctor'
    },
    profile: {
      specialization: 'Orthopedics',
      experience: 9,
      fees: 650,
      phone: '9871234503',
      qualification: 'MS Orthopedics - PGI Chandigarh',
      department: 'Orthopedics',
      availableSlots: [
        { day: 'Tuesday',   startTime: '09:00', endTime: '17:00', maxPatients: 12 },
        { day: 'Thursday',  startTime: '09:00', endTime: '17:00', maxPatients: 12 },
        { day: 'Saturday',  startTime: '09:00', endTime: '13:00', maxPatients: 6 }
      ],
      rating: 4.6,
      totalPatients: 210,
      isAvailable: true
    }
  },
  {
    user: {
      username: 'dr_sneha_iyer',
      email: 'sneha.iyer@cityhospital.com',
      password: 'doctor123',
      name: 'Sneha Iyer',
      role: 'doctor'
    },
    profile: {
      specialization: 'Dermatology',
      experience: 7,
      fees: 500,
      phone: '9871234504',
      qualification: 'MD Dermatology - Madras Medical College',
      department: 'Dermatology',
      availableSlots: [
        { day: 'Monday',    startTime: '11:00', endTime: '17:00', maxPatients: 10 },
        { day: 'Wednesday', startTime: '11:00', endTime: '17:00', maxPatients: 10 },
        { day: 'Friday',    startTime: '11:00', endTime: '15:00', maxPatients: 7 }
      ],
      rating: 4.7,
      totalPatients: 380,
      isAvailable: true
    }
  },
  {
    user: {
      username: 'dr_vikram_nair',
      email: 'vikram.nair@cityhospital.com',
      password: 'doctor123',
      name: 'Vikram Nair',
      role: 'doctor'
    },
    profile: {
      specialization: 'Neurology',
      experience: 16,
      fees: 1000,
      phone: '9871234505',
      qualification: 'DM Neurology, MD Medicine - CMC Vellore',
      department: 'Neurology',
      availableSlots: [
        { day: 'Monday',    startTime: '09:00', endTime: '12:00', maxPatients: 6 },
        { day: 'Thursday',  startTime: '14:00', endTime: '18:00', maxPatients: 6 },
        { day: 'Saturday',  startTime: '09:00', endTime: '12:00', maxPatients: 4 }
      ],
      rating: 4.9,
      totalPatients: 410,
      isAvailable: true
    }
  },
  {
    user: {
      username: 'dr_kavya_reddy',
      email: 'kavya.reddy@cityhospital.com',
      password: 'doctor123',
      name: 'Kavya Reddy',
      role: 'doctor'
    },
    profile: {
      specialization: 'Pediatrics',
      experience: 8,
      fees: 500,
      phone: '9871234506',
      qualification: 'MD Pediatrics - Osmania Medical College',
      department: 'Pediatrics',
      availableSlots: [
        { day: 'Monday',    startTime: '09:00', endTime: '17:00', maxPatients: 15 },
        { day: 'Tuesday',   startTime: '09:00', endTime: '17:00', maxPatients: 15 },
        { day: 'Wednesday', startTime: '09:00', endTime: '17:00', maxPatients: 15 },
        { day: 'Thursday',  startTime: '09:00', endTime: '17:00', maxPatients: 15 },
        { day: 'Friday',    startTime: '09:00', endTime: '13:00', maxPatients: 8 }
      ],
      rating: 4.8,
      totalPatients: 650,
      isAvailable: true
    }
  },
  {
    user: {
      username: 'dr_suresh_gupta',
      email: 'suresh.gupta@cityhospital.com',
      password: 'doctor123',
      name: 'Suresh Gupta',
      role: 'doctor'
    },
    profile: {
      specialization: 'General Medicine',
      experience: 20,
      fees: 400,
      phone: '9871234507',
      qualification: 'MD General Medicine, MBBS - GSVM Kanpur',
      department: 'General Medicine',
      availableSlots: [
        { day: 'Monday',    startTime: '08:00', endTime: '20:00', maxPatients: 20 },
        { day: 'Tuesday',   startTime: '08:00', endTime: '20:00', maxPatients: 20 },
        { day: 'Wednesday', startTime: '08:00', endTime: '20:00', maxPatients: 20 },
        { day: 'Thursday',  startTime: '08:00', endTime: '20:00', maxPatients: 20 },
        { day: 'Friday',    startTime: '08:00', endTime: '20:00', maxPatients: 20 },
        { day: 'Saturday',  startTime: '09:00', endTime: '14:00', maxPatients: 10 }
      ],
      rating: 4.5,
      totalPatients: 1200,
      isAvailable: true
    }
  },
  {
    user: {
      username: 'dr_ananya_bose',
      email: 'ananya.bose@cityhospital.com',
      password: 'doctor123',
      name: 'Ananya Bose',
      role: 'doctor'
    },
    profile: {
      specialization: 'Ophthalmology',
      experience: 10,
      fees: 600,
      phone: '9871234508',
      qualification: 'MS Ophthalmology - RG Kar Medical College Kolkata',
      department: 'Ophthalmology',
      availableSlots: [
        { day: 'Tuesday',   startTime: '10:00', endTime: '16:00', maxPatients: 10 },
        { day: 'Wednesday', startTime: '10:00', endTime: '16:00', maxPatients: 10 },
        { day: 'Friday',    startTime: '10:00', endTime: '16:00', maxPatients: 10 }
      ],
      rating: 4.6,
      totalPatients: 290,
      isAvailable: true
    }
  },
  {
    user: {
      username: 'dr_manish_joshi',
      email: 'manish.joshi@cityhospital.com',
      password: 'doctor123',
      name: 'Manish Joshi',
      role: 'doctor'
    },
    profile: {
      specialization: 'ENT',
      experience: 12,
      fees: 550,
      phone: '9871234509',
      qualification: 'MS ENT - SMS Medical College Jaipur',
      department: 'ENT',
      availableSlots: [
        { day: 'Monday',    startTime: '09:00', endTime: '15:00', maxPatients: 12 },
        { day: 'Wednesday', startTime: '09:00', endTime: '15:00', maxPatients: 12 },
        { day: 'Saturday',  startTime: '10:00', endTime: '13:00', maxPatients: 6 }
      ],
      rating: 4.4,
      totalPatients: 340,
      isAvailable: true
    }
  },
  {
    user: {
      username: 'dr_deepika_singh',
      email: 'deepika.singh@cityhospital.com',
      password: 'doctor123',
      name: 'Deepika Singh',
      role: 'doctor'
    },
    profile: {
      specialization: 'Psychiatry',
      experience: 9,
      fees: 700,
      phone: '9871234510',
      qualification: 'MD Psychiatry - NIMHANS Bangalore',
      department: 'Psychiatry',
      availableSlots: [
        { day: 'Monday',    startTime: '11:00', endTime: '18:00', maxPatients: 8 },
        { day: 'Thursday',  startTime: '11:00', endTime: '18:00', maxPatients: 8 },
        { day: 'Friday',    startTime: '11:00', endTime: '15:00', maxPatients: 5 }
      ],
      rating: 4.7,
      totalPatients: 180,
      isAvailable: true
    }
  }
];

const seed = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB\n');

    let added = 0;
    let skipped = 0;

    for (const data of doctorsData) {
      // Check if username ya email already exist karta hai
      const existingUser = await User.findOne({
        $or: [
          { username: data.user.username },
          { email: data.user.email }
        ]
      });

      if (existingUser) {
        console.log(`⏭️  Skip: ${data.user.name} (already exists)`);
        skipped++;
        continue;
      }

      // User create karo
      const user = await User.create(data.user);

      // Doctor profile create karo
      await Doctor.create({
        ...data.profile,
        userId: user._id
      });

      console.log(`✅ Added: Dr. ${data.user.name} — ${data.profile.specialization} (₹${data.profile.fees})`);
      added++;
    }

    console.log('\n════════════════════════════════════════');
    console.log(`🏥 Seed Complete!`);
    console.log(`   ✅ Added  : ${added} doctors`);
    console.log(`   ⏭️  Skipped: ${skipped} doctors (already in DB)`);
    console.log('════════════════════════════════════════');
    console.log('\n📋 Doctor Login Credentials (password: doctor123):');
    doctorsData.forEach(d => {
      console.log(`   ${d.user.username} | ${d.user.email}`);
    });
    console.log('');

    process.exit(0);
  } catch (error) {
    console.error('❌ Seed error:', error.message);
    process.exit(1);
  }
};

seed();
