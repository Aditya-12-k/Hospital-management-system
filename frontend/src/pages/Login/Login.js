// Login.jsx
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  loginAPI,
  registerAPI,
  sendOtpAPI,
  forgotPasswordAPI,
} from '../../services/api';
import {
  FiUser, FiLock, FiMail, FiEye, FiEyeOff,
  FiShield, FiArrowLeft,
} from 'react-icons/fi';
import './Login.css';

/* ─── Canvas Grid Hook ─── */
const useGridCanvas = (canvasRef) => {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const squareSize = 80;
    let grid = [];
    let animId;
    let mouse = { x: -9999, y: -9999 };

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      initGrid();
    };

    const initGrid = () => {
      grid = [];
      for (let x = 0; x < canvas.width; x += squareSize) {
        for (let y = 0; y < canvas.height; y += squareSize) {
          grid.push({ x, y, alpha: 0, fading: false, lastTouched: 0 });
        }
      }
    };

    const getCellAt = (mx, my) =>
      grid.find(
        (c) =>
          mx >= c.x && mx < c.x + squareSize &&
          my >= c.y && my < c.y + squareSize
      );

    const onMouseMove = (e) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      const cell = getCellAt(mouse.x, mouse.y);
      if (cell && cell.alpha === 0) {
        cell.alpha = 1;
        cell.lastTouched = Date.now();
        cell.fading = false;
      }
    };

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const now = Date.now();

      for (const cell of grid) {
        if (cell.alpha > 0 && !cell.fading && now - cell.lastTouched > 500) {
          cell.fading = true;
        }
        if (cell.fading) {
          cell.alpha -= 0.02;
          if (cell.alpha <= 0) { cell.alpha = 0; cell.fading = false; }
        }
        if (cell.alpha > 0) {
          const cx = cell.x + squareSize / 2;
          const cy = cell.y + squareSize / 2;
          const grad = ctx.createRadialGradient(cx, cy, 5, cx, cy, squareSize);
          grad.addColorStop(0, `rgba(0,255,204,${cell.alpha})`);
          grad.addColorStop(1, `rgba(0,255,204,0)`);
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.3;
          ctx.strokeRect(cell.x + 0.5, cell.y + 0.5, squareSize - 1, squareSize - 1);
        }
      }
      animId = requestAnimationFrame(draw);
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', onMouseMove);
    draw();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', onMouseMove);
    };
  }, [canvasRef]);
};

/* ─── Component ─── */
const Login = () => {
  const [mode, setMode] = useState('login');
  const [showPwd, setShowPwd] = useState(false);
  const [form, setForm] = useState({
    identifier: '', password: '', email: '',
    name: '', username: '', newPassword: '', otp: '',
  });
  const [loading, setLoading] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  const { login } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const canvasRef = useRef(null);

  useGridCanvas(canvasRef);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const redirect = (role) => navigate(role === 'admin' ? '/dashboard' : '/appointments');

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const switchMode = (newMode) => {
    setMode(newMode);
    setForm({ identifier: '', password: '', email: '', name: '', username: '', newPassword: '', otp: '' });
    setCooldown(0);
  };

  /* Login */
  const handleLogin = async (e) => {
    e.preventDefault(); setLoading(true);
    try {
      const res = await loginAPI({ identifier: form.identifier, password: form.password });
      login(res.data.user, res.data.token);
      addToast(`Welcome back, ${res.data.user.name}!`, 'success');
      redirect(res.data.user.role);
    } catch (err) { addToast(err.response?.data?.message || 'Login failed', 'error'); }
    finally { setLoading(false); }
  };

  /* Register — direct (no OTP) */
  const handleRegister = async (e) => {
    e.preventDefault();
    if (!form.name || !form.username || !form.email || !form.password) {
      addToast('Please fill all fields', 'error'); return;
    }
    if (form.password.length < 6) {
      addToast('Password must be at least 6 characters', 'error'); return;
    }
    const usernameClean = form.username.toLowerCase().trim();
    if (!/^[a-z0-9_]+$/.test(usernameClean)) {
      addToast('Username can only contain lowercase letters, numbers, and underscore (_)', 'error'); return;
    }
    setLoading(true);
    try {
      const res = await registerAPI({
        username: usernameClean, email: form.email.trim(),
        password: form.password, name: form.name.trim(),
      });
      login(res.data.user, res.data.token);
      addToast('Registration successful! Welcome 🎉', 'success');
      redirect(res.data.user.role);
    } catch (err) {
      const errData = err.response?.data;
      // Show first validation error detail if available
      const msg = errData?.errors?.[0]?.message || errData?.message || 'Registration failed';
      addToast(msg, 'error');
    }
    finally { setLoading(false); }
  };

  /* Forgot Step 1 */
  const handleSendResetOtp = async (e) => {
    e.preventDefault();
    if (!form.email) { addToast('Enter your email', 'error'); return; }
    setOtpSending(true);
    try {
      const res = await sendOtpAPI({ email: form.email, purpose: 'reset' });
      addToast(res.data.message, 'success');
      setMode('forgot-otp'); setCooldown(60);
    } catch (err) { addToast(err.response?.data?.message || 'Failed to send OTP', 'error'); }
    finally { setOtpSending(false); }
  };

  /* Forgot Step 2 */
  const handleVerifyAndReset = async (e) => {
    e.preventDefault(); setLoading(true);
    try {
      await forgotPasswordAPI({ email: form.email, newPassword: form.newPassword, otp: form.otp });
      addToast('Password reset successfully! Login with your new password.', 'success');
      setForm({ ...form, otp: '', newPassword: '' });
      setMode('login');
    } catch (err) { addToast(err.response?.data?.message || 'Reset failed', 'error'); }
    finally { setLoading(false); }
  };

  /* Resend OTP */
  const resendOtp = useCallback(async (purpose) => {
    if (cooldown > 0) return;
    setOtpSending(true);
    try {
      const res = await sendOtpAPI({ email: form.email, purpose });
      addToast(res.data.message, 'success'); setCooldown(60);
    } catch (err) { addToast(err.response?.data?.message || 'Failed', 'error'); }
    finally { setOtpSending(false); }
  }, [cooldown, form.email, addToast]);

  return (
    <div className="login-page">
      {/* ── Canvas Background ── */}
      <canvas ref={canvasRef} className="grid-canvas" />

      {/* ── Card ── */}
      <div className="login-container">
        <div className="login-brand">
          <img
            src={require('../../assets/logo.svg').default}
            alt="Logo"
            style={{ width: 64, height: 64, marginBottom: 12 }}
          />
          <h1>HMS</h1>
          <p>Hospital Management System</p>
        </div>

        {/* LOGIN */}
        {mode === 'login' && (
          <form onSubmit={handleLogin} className="login-form">
            <div className="input-group">
              <FiUser className="input-icon" />
              <input name="identifier" value={form.identifier} onChange={change} placeholder="Username or Email" required />
            </div>
            <div className="input-group">
              <FiLock className="input-icon" />
              <input
                type={showPwd ? 'text' : 'password'}
                name="password" value={form.password} onChange={change}
                placeholder="Password" required
              />
              <button type="button" className="pwd-toggle" onClick={() => setShowPwd(!showPwd)}>
                {showPwd ? <FiEyeOff size={16} /> : <FiEye size={16} />}
              </button>
            </div>
            <div className="login-forgot"><span onClick={() => switchMode('forgot')}>Forgot Password?</span></div>
            <button type="submit" className="login-btn" disabled={loading}>
              {loading ? 'Signing in…' : 'Sign In'}
            </button>
          </form>
        )}

        {/* REGISTER — Direct (no OTP) */}
        {mode === 'register' && (
          <form onSubmit={handleRegister} className="login-form">
            <div className="input-group"><FiUser className="input-icon" /><input name="name" value={form.name} onChange={change} placeholder="Full Name" required /></div>
            <div className="input-group"><FiUser className="input-icon" /><input name="username" value={form.username} onChange={change} placeholder="Username (lowercase)" required minLength={3} /></div>
            <div className="input-group"><FiMail className="input-icon" /><input type="email" name="email" value={form.email} onChange={change} placeholder="Email" required /></div>
            <div className="input-group"><FiLock className="input-icon" /><input type="password" name="password" value={form.password} onChange={change} placeholder="Password" required minLength={6} /></div>
            <p className="register-note">📋 Only patient accounts can be registered. Doctor accounts are created by admin.</p>
            <button type="submit" className="login-btn" disabled={loading}>
              {loading ? 'Creating Account…' : '🚀 Create Account'}
            </button>
          </form>
        )}

        {/* FORGOT STEP 1 */}
        {mode === 'forgot' && (
          <form onSubmit={handleSendResetOtp} className="login-form">
            <div className="input-group">
              <FiMail className="input-icon" />
              <input type="email" name="email" value={form.email} onChange={change} placeholder="Email Address" required />
            </div>
            <button type="submit" className="login-btn" disabled={otpSending}>
              {otpSending ? 'Sending OTP…' : '📧 Send OTP'}
            </button>
          </form>
        )}

        {/* FORGOT STEP 2 */}
        {mode === 'forgot-otp' && (
          <form onSubmit={handleVerifyAndReset} className="login-form">
            <div className="otp-header">
              <button type="button" className="back-btn" onClick={() => setMode('forgot')}><FiArrowLeft size={18} /></button>
              <div>
                <h3 className="otp-title">Reset Password</h3>
                <p className="otp-subtitle">OTP sent to <strong>{form.email}</strong></p>
              </div>
            </div>
            <div className="input-group">
              <FiShield className="input-icon" />
              <input name="otp" value={form.otp} onChange={change} placeholder="Enter 6-digit OTP"
                required maxLength={6} minLength={6} pattern="[0-9]{6}"
                inputMode="numeric" autoComplete="one-time-code" className="otp-input" />
            </div>
            <div className="input-group">
              <FiLock className="input-icon" />
              <input type="password" name="newPassword" value={form.newPassword} onChange={change}
                placeholder="New Password" required minLength={6} />
            </div>
            <div className="otp-actions">
              <button type="button" className="resend-btn" onClick={() => resendOtp('reset')} disabled={cooldown > 0 || otpSending}>
                {otpSending ? 'Sending…' : cooldown > 0 ? `Resend in ${cooldown}s` : '🔄 Resend OTP'}
              </button>
            </div>
            <button type="submit" className="login-btn" disabled={loading || form.otp.length !== 6}>
              {loading ? 'Resetting…' : '🔐 Reset Password'}
            </button>
          </form>
        )}

        <div className="login-toggle">
          {mode === 'login'
            ? <p>No account? <span onClick={() => switchMode('register')}>Register</span></p>
            : <p>Have account? <span onClick={() => switchMode('login')}>Sign In</span></p>
          }
        </div>
      </div>
    </div>
  );
};

export default Login;