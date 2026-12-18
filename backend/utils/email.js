const nodemailer = require('nodemailer');

// Dual-mode email: Uses Resend (HTTP API) if RESEND_API_KEY is set,
// falls back to nodemailer SMTP for localhost development.

const sendEmail = async (to, subject, html) => {
  try {
    // --- MODE 1: Resend API (for Render/Vercel - SMTP ports are blocked) ---
    if (process.env.RESEND_API_KEY) {
      const { Resend } = require('resend');
      const resend = new Resend(process.env.RESEND_API_KEY);
      const fromAddress = process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev';

      const { data, error } = await resend.emails.send({
        from: `${process.env.HOSPITAL_NAME || 'HMS'} <${fromAddress}>`,
        to,
        subject,
        html
      });

      if (error) {
        console.error(`📧 Resend Error: ${JSON.stringify(error)}`);
        return { success: false, error: error.message };
      }
      console.log(`📧 Email sent via Resend to ${to}, id: ${data.id}`);
      return { success: true };
    }

    // --- MODE 2: Gmail SMTP (for localhost development) ---
    if (process.env.SMTP_USER && process.env.SMTP_PASS) {
      console.log(`📧 Using Gmail SMTP for ${to}...`);
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS
        }
      });
      await transporter.sendMail({
        from: `"${process.env.HOSPITAL_NAME || 'HMS'}" <${process.env.SMTP_USER}>`,
        to,
        subject,
        html
      });
      console.log(`📧 Email sent via Gmail to ${to}`);
      return { success: true };
    }

    // --- MODE 3: No config — simulate (for testing without email) ---
    console.warn(`⚠️ No email config found. Simulating email to ${to}. Set RESEND_API_KEY or SMTP_USER/SMTP_PASS.`);
    return { success: true };

  } catch (error) {
    console.error(`📧 Email exception: ${error.message}`);
    return { success: false, error: error.message || 'Unknown Email Error' };
  }
};

const sendAppointmentConfirmation = async (patientEmail, patientName, doctorName, date, time) => {
  const html = `
    <div style="font-family:Arial;max-width:600px;margin:0 auto;padding:20px;border:1px solid #e2e8f0;border-radius:12px;">
      <h2 style="color:#667eea;">🏥 ${process.env.HOSPITAL_NAME || 'HMS'}</h2>
      <h3>Appointment Confirmation</h3>
      <p>Dear <strong>${patientName}</strong>,</p>
      <p>Your appointment has been booked successfully:</p>
      <table style="width:100%;border-collapse:collapse;margin:16px 0;">
        <tr><td style="padding:8px;border:1px solid #eee;font-weight:bold;">Doctor</td><td style="padding:8px;border:1px solid #eee;">Dr. ${doctorName}</td></tr>
        <tr><td style="padding:8px;border:1px solid #eee;font-weight:bold;">Date</td><td style="padding:8px;border:1px solid #eee;">${new Date(date).toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</td></tr>
        <tr><td style="padding:8px;border:1px solid #eee;font-weight:bold;">Time</td><td style="padding:8px;border:1px solid #eee;">${time}</td></tr>
      </table>
      <p style="color:#718096;">Please arrive 15 minutes before your appointment.</p>
      <p style="color:#a0aec0;font-size:12px;">This is an automated email from ${process.env.HOSPITAL_NAME || 'HMS'}.</p>
    </div>`;
  return sendEmail(patientEmail, 'Appointment Confirmation - ' + (process.env.HOSPITAL_NAME || 'HMS'), html);
};

const sendAppointmentStatusUpdate = async (patientEmail, patientName, doctorName, date, time, status) => {
  const statusColors = { approved: '#38a169', completed: '#3182ce', cancelled: '#e53e3e' };
  const html = `
    <div style="font-family:Arial;max-width:600px;margin:0 auto;padding:20px;border:1px solid #e2e8f0;border-radius:12px;">
      <h2 style="color:#667eea;">🏥 ${process.env.HOSPITAL_NAME || 'HMS'}</h2>
      <h3>Appointment ${status.charAt(0).toUpperCase() + status.slice(1)}</h3>
      <p>Dear <strong>${patientName}</strong>,</p>
      <p>Your appointment with <strong>Dr. ${doctorName}</strong> on <strong>${new Date(date).toLocaleDateString()}</strong> at <strong>${time}</strong> has been <span style="color:${statusColors[status] || '#333'};font-weight:bold;text-transform:uppercase;">${status}</span>.</p>
      ${status === 'completed' ? '<p>A bill has been generated for this visit. Please check your billing section.</p>' : ''}
      ${status === 'cancelled' ? '<p>You can book a new appointment from your dashboard.</p>' : ''}
      <p style="color:#a0aec0;font-size:12px;">${process.env.HOSPITAL_NAME || 'HMS'} | ${process.env.HOSPITAL_PHONE || ''}</p>
    </div>`;
  return sendEmail(patientEmail, `Appointment ${status} - ${process.env.HOSPITAL_NAME || 'HMS'}`, html);
};

const sendBillNotification = async (patientEmail, patientName, invoiceNumber, amount) => {
  const html = `
    <div style="font-family:Arial;max-width:600px;margin:0 auto;padding:20px;border:1px solid #e2e8f0;border-radius:12px;">
      <h2 style="color:#667eea;">🏥 ${process.env.HOSPITAL_NAME || 'HMS'}</h2>
      <h3>Bill Generated</h3>
      <p>Dear <strong>${patientName}</strong>,</p>
      <p>A new bill has been generated:</p>
      <p><strong>Invoice:</strong> ${invoiceNumber}<br/><strong>Amount:</strong> ₹${amount}<br/><strong>Payment:</strong> Cash Only</p>
      <p style="color:#a0aec0;font-size:12px;">${process.env.HOSPITAL_NAME || 'HMS'}</p>
    </div>`;
  return sendEmail(patientEmail, `Bill Generated - ${invoiceNumber}`, html);
};

const sendOtpEmail = async (email, otp, purpose) => {
  const purposeText = purpose === 'register' ? 'Registration' : 'Password Reset';
  const html = `
    <div style="font-family:Arial;max-width:600px;margin:0 auto;padding:20px;border:1px solid #e2e8f0;border-radius:12px;">
      <h2 style="color:#667eea;">🏥 ${process.env.HOSPITAL_NAME || 'HMS'}</h2>
      <h3>Email Verification — ${purposeText}</h3>
      <p>Your OTP for <strong>${purposeText.toLowerCase()}</strong> is:</p>
      <div style="text-align:center;margin:24px 0;">
        <span style="display:inline-block;padding:16px 32px;font-size:32px;font-weight:bold;letter-spacing:8px;background:linear-gradient(135deg,#667eea,#764ba2);color:#fff;border-radius:12px;">${otp}</span>
      </div>
      <p style="color:#e53e3e;font-weight:bold;">⏰ This OTP expires in 5 minutes.</p>
      <p style="color:#718096;">If you did not request this, please ignore this email.</p>
      <p style="color:#a0aec0;font-size:12px;">${process.env.HOSPITAL_NAME || 'Hospital Management System'}</p>
    </div>`;
  return sendEmail(email, `OTP Verification — ${purposeText} | ${process.env.HOSPITAL_NAME || 'HMS'}`, html);
};

module.exports = {
  sendEmail,
  sendOtpEmail,
  sendAppointmentConfirmation,
  sendAppointmentStatusUpdate,
  sendBillNotification
};