const User = require('../models/User');
const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');
const Otp = require('../models/Otp');
const bcrypt = require('bcryptjs');
const { generateToken } = require('../utils/helpers');
const { sendOtpEmail } = require('../utils/email');

// Generate 6-digit OTP
const generateOtp = () => Math.floor(100000 + Math.random() * 900000).toString();

// Send OTP (for both registration and password reset)
exports.sendOtp = async (req, res) => {
  try {
    const { email, purpose } = req.body;
    if (!email || !purpose) return res.status(400).json({ message: 'Email and purpose required' });
    if (!['register', 'reset'].includes(purpose)) return res.status(400).json({ message: 'Invalid purpose' });

    const emailLower = email.toLowerCase();

    // For registration: check email is NOT already taken
    if (purpose === 'register') {
      const exists = await User.findOne({ email: emailLower });
      if (exists) return res.status(400).json({ message: 'Email already registered' });
    }

    // For reset: check email EXISTS
    if (purpose === 'reset') {
      const exists = await User.findOne({ email: emailLower });
      if (!exists) return res.status(404).json({ message: 'No account found with this email' });
    }

    // Rate limit: prevent spamming (max 1 OTP per 10 seconds for testing)
    const recent = await Otp.findOne({
      email: emailLower,
      purpose,
      createdAt: { $gt: new Date(Date.now() - 10000) }
    });
    if (recent) return res.status(429).json({ message: 'OTP already sent. Please wait 10 seconds before requesting again.' });

    // Delete any old OTPs for this email+purpose
    await Otp.deleteMany({ email: emailLower, purpose });

    // Generate and hash OTP
    const otp = generateOtp();
    const salt = await bcrypt.genSalt(10);
    const hashedOtp = await bcrypt.hash(otp, salt);

    // Store in DB
    await Otp.create({ email: emailLower, otp: hashedOtp, purpose });

    // Send email (Awaiting to capture any errors)
    const emailResult = await sendOtpEmail(emailLower, otp, purpose);

    if (!emailResult.success) {
      return res.status(500).json({
        message: `Email Failed: ${emailResult.error}. Check SMTP settings (User: ${process.env.SMTP_USER || 'Not Set'}).`
      });
    }

    res.json({ message: `OTP sent to ${emailLower}. Valid for 5 minutes.` });
  } catch (error) {
    console.error('sendOtp Error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// Debug Email Route
exports.debugEmail = async (req, res) => {
  try {
    const { email } = req.query;
    const nodemailer = require('nodemailer');

    // Config check
    const config = {
      host: process.env.SMTP_HOST,
      port: process.env.SMTP_PORT,
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS ? '******' : 'MISSING',
      secure: process.env.SMTP_PORT == 465
    };

    if (!email) return res.status(400).json({ message: 'Query param ?email=your@mail.com required', config });

    // Create transporter
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: process.env.SMTP_PORT || 587,
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      },
      tls: { rejectUnauthorized: false },
      connectionTimeout: 30000,
      debug: true,
      logger: true
    });

    // Verify
    try {
      await transporter.verify();
    } catch (verifyError) {
      return res.status(500).json({
        message: 'SMTP Connection Failed',
        error: verifyError.message,
        config
      });
    }

    // Send
    const info = await transporter.sendMail({
      from: process.env.SMTP_USER,
      to: email,
      subject: 'Debug Email Test',
      text: 'If you see this, email is working on the server!'
    });

    res.json({
      message: 'Email Sent Successfully!',
      messageId: info.messageId,
      config
    });

  } catch (error) {
    res.status(500).json({ message: 'Debug Failed', error: error.message });
  }
};

// Verify OTP and Register (for registration flow)
exports.verifyOtpAndRegister = async (req, res) => {
  try {
    const { username, email, password, name, otp } = req.body;
    if (!username || !email || !password || !name || !otp) {
      return res.status(400).json({ message: 'All fields and OTP required' });
    }
    if (password.length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters' });

    const emailLower = email.toLowerCase();

    // Check OTP
    const otpRecord = await Otp.findOne({ email: emailLower, purpose: 'register' }).sort({ createdAt: -1 });
    if (!otpRecord) return res.status(400).json({ message: 'OTP expired or not found. Please request a new OTP.' });

    const isValid = await bcrypt.compare(otp, otpRecord.otp);
    if (!isValid) return res.status(400).json({ message: 'Invalid OTP. Please try again.' });

    // Check username/email uniqueness again
    const exists = await User.findOne({ $or: [{ email: emailLower }, { username: username.toLowerCase() }] });
    if (exists) return res.status(400).json({ message: 'Username or email already exists' });

    // Check if this is the FIRST user ever
    const userCount = await User.countDocuments({});
    const role = userCount === 0 ? 'admin' : 'patient';

    // Create user
    const user = await User.create({
      username: username.toLowerCase(),
      email: emailLower,
      password,
      name,
      role
    });

    // Clean up OTP
    await Otp.deleteMany({ email: emailLower, purpose: 'register' });

    const token = generateToken(user._id, user.role);

    res.status(201).json({
      message: userCount === 0 ? 'First user registered as Admin!' : 'Registration successful! Email verified.',
      token,
      user: { id: user._id, username: user.username, email: user.email, name: user.name, role: user.role, hasProfile: false }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// Keep the old register as a fallback (non-OTP)
exports.register = async (req, res) => {
  try {
    const { username, email, password, name } = req.body;

    const emailLower = email.toLowerCase();
    const exists = await User.findOne({ $or: [{ email: emailLower }, { username: username.toLowerCase() }] });
    if (exists) return res.status(400).json({ message: 'Username or email already exists' });

    // Check if this is the FIRST user ever
    const userCount = await User.countDocuments({});
    const role = userCount === 0 ? 'admin' : 'patient';

    const user = await User.create({
      username: username.toLowerCase(),
      email: emailLower,
      password,
      name,
      role
    });

    const token = generateToken(user._id, user.role);

    res.status(201).json({
      message: userCount === 0 ? 'First user registered as Admin!' : 'Registration successful',
      token,
      user: { id: user._id, username: user.username, email: user.email, name: user.name, role: user.role, hasProfile: false }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// Admin creates doctor account
exports.createDoctorAccount = async (req, res) => {
  try {
    const { username, email, password, name } = req.body;

    if (!username || !email || !password || !name) {
      return res.status(400).json({ message: 'All fields required' });
    }

    const emailLower = email.toLowerCase();
    const exists = await User.findOne({ $or: [{ email: emailLower }, { username: username.toLowerCase() }] });
    if (exists) return res.status(400).json({ message: 'Username or email already exists' });

    const user = await User.create({
      username: username.toLowerCase(),
      email: emailLower,
      password,
      name,
      role: 'doctor'
    });

    res.status(201).json({
      message: 'Doctor account created',
      user: { id: user._id, username: user.username, email: user.email, name: user.name, role: user.role }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// Login via username OR email
exports.login = async (req, res) => {
  try {
    const { identifier, password } = req.body;

    const user = await User.findOne({
      $or: [
        { username: identifier.toLowerCase() },
        { email: identifier.toLowerCase() }
      ]
    });

    if (!user) return res.status(401).json({ message: 'Invalid credentials' });
    if (!user.isActive) return res.status(401).json({ message: 'Account deactivated' });

    const isMatch = await user.matchPassword(password);
    if (!isMatch) return res.status(401).json({ message: 'Invalid credentials' });

    user.lastLogin = new Date();
    await user.save();

    const token = generateToken(user._id, user.role);

    let profileId = null, hasProfile = user.role === 'admin';
    if (user.role === 'patient') {
      const p = await Patient.findOne({ userId: user._id });
      profileId = p?._id;
      hasProfile = !!p;
    } else if (user.role === 'doctor') {
      const d = await Doctor.findOne({ userId: user._id });
      profileId = d?._id;
      hasProfile = !!d;
    }

    res.json({
      message: 'Login successful',
      token,
      user: { id: user._id, username: user.username, email: user.email, name: user.name, role: user.role, profileId, hasProfile }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    let profile = null;
    if (user.role === 'patient') profile = await Patient.findOne({ userId: user._id });
    else if (user.role === 'doctor') profile = await Doctor.findOne({ userId: user._id });
    res.json({ user, profile });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// Forgot password — now requires OTP verification
exports.forgotPassword = async (req, res) => {
  try {
    const { email, newPassword, otp } = req.body;
    if (!email || !newPassword || !otp) return res.status(400).json({ message: 'Email, new password, and OTP are required' });
    if (newPassword.length < 6) return res.status(400).json({ message: 'Password min 6 chars' });

    const emailLower = email.toLowerCase();

    // Verify OTP
    const otpRecord = await Otp.findOne({ email: emailLower, purpose: 'reset' }).sort({ createdAt: -1 });
    if (!otpRecord) return res.status(400).json({ message: 'OTP expired or not found. Please request a new OTP.' });

    const isValid = await bcrypt.compare(otp, otpRecord.otp);
    if (!isValid) return res.status(400).json({ message: 'Invalid OTP. Please try again.' });

    const user = await User.findOne({ email: emailLower });
    if (!user) return res.status(404).json({ message: 'No user with this email' });

    user.password = newPassword;
    await user.save();

    // Clean up OTP
    await Otp.deleteMany({ email: emailLower, purpose: 'reset' });

    res.json({ message: 'Password reset successfully! You can now login.' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) return res.status(400).json({ message: 'Both passwords required' });
    if (newPassword.length < 6) return res.status(400).json({ message: 'Password min 6 chars' });

    const user = await User.findById(req.user._id);
    const isMatch = await user.matchPassword(currentPassword);
    if (!isMatch) return res.status(400).json({ message: 'Current password is incorrect' });

    user.password = newPassword;
    await user.save();
    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getAllUsers = async (req, res) => {
  try {
    const { role, search, page = 1, limit = 20 } = req.query;
    let query = {};
    if (role) query.role = role;
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { username: { $regex: search, $options: 'i' } }
      ];
    }

    const total = await User.countDocuments(query);
    const users = await User.find(query)
      .select('-password')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    res.json({ users, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};