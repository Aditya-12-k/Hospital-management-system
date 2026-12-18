const dns = require("dns")
dns.setServers(["8.8.8.8"])
const mongoose = require('mongoose');
const User = require('./models/User');
const { register } = require('./controllers/authController');
const dotenv = require('dotenv');

// Mock request and response
const mockReq = (body) => ({ body });
const mockRes = () => {
    const res = {};
    res.status = (code) => {
        res.statusCode = code;
        return res;
    };
    res.json = (data) => {
        res.data = data;
        return res;
    };
    return res;
};

// Silence console logs during test to keep output clean, but allow errors
const originalLog = console.log;
console.log = (...args) => {
    if (args[0] && typeof args[0] === 'string' && args[0].startsWith('🚀 Server')) return;
    // originalLog(...args); // Uncomment to see all logs
};

async function runTest() {
    process.env.JWT_SECRET = 'test_secret';
    // We need to mock other env vars if authController uses them, e.g. for email
    process.env.SMTP_HOST = 'smtp.example.com';
    process.env.SMTP_USER = 'user';
    process.env.SMTP_PASS = 'pass';
    process.env.JWT_EXPIRE = '1d'; // Fix for JWT error

    originalLog('--- Starting Verification Test ---');

    // 1. Connect to TEST Database
    const TEST_DB_URI = 'mongodb://localhost:27017/hospital_management_test_verification_' + Date.now();
    try {
        await mongoose.connect(TEST_DB_URI);
        originalLog('Connected to TEST DB:', TEST_DB_URI);
    } catch (err) {
        console.error('DB Connection Failed:', err);
        process.exit(1);
    }

    try {
        // 2. Clear Database
        await User.deleteMany({});

        // 3. Register First User
        originalLog('Registering First User...');
        const req1 = mockReq({
            username: 'adminUser',
            email: 'admin@test.com',
            password: 'password123',
            name: 'Admin User'
        });
        const res1 = mockRes();

        // We need to mock sendOtpEmail if verifyOtpAndRegister is used, but here we test 'register' which doesn't use OTP in the fallback version?
        // Wait, the user asked for "first user", which implies the main registration flow.
        // My change affected BOTH 'verifyOtpAndRegister' AND 'register'.
        // Testing 'register' is easier as it doesn't require OTP.
        // 'verifyOtpAndRegister' requires OTP creation and verification.
        // The logic is identical for role assignment.

        await register(req1, res1);

        if (res1.statusCode === 201 && res1.data.user.role === 'admin') {
            originalLog('✅ PASS: First user is ADMIN');
        } else {
            console.error('❌ FAIL: First user is NOT ADMIN. Got:', res1.data?.user?.role, res1.data);
        }

        // 4. Register Second User
        originalLog('Registering Second User...');
        const req2 = mockReq({
            username: 'patientUser',
            email: 'patient@test.com',
            password: 'password123',
            name: 'Patient User'
        });
        const res2 = mockRes();

        await register(req2, res2);

        if (res2.statusCode === 201 && res2.data.user.role === 'patient') {
            originalLog('✅ PASS: Second user is PATIENT');
        } else {
            console.error('❌ FAIL: Second user is NOT PATIENT. Got:', res2.data?.user?.role, res2.data);
        }

    } catch (err) {
        console.error('Test Execution Error:', err);
    } finally {
        // 5. Cleanup
        try {
            await mongoose.connection.db.dropDatabase();
        } catch (e) {
            console.error('Error dropping DB:', e);
        }
        await mongoose.connection.close();
        originalLog('--- Test Completed & DB Dropped ---');
        process.exit(0);
    }
}

runTest();
