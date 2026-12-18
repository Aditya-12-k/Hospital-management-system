const dns = require("dns")
dns.setServers(["8.8.8.8"])
require('dotenv').config();
const nodemailer = require('nodemailer');

const testEmail = async () => {
    console.log('--- Testing Email Delivery ---');
    console.log('SMTP Host:', process.env.SMTP_HOST);
    console.log('SMTP User:', process.env.SMTP_USER);

    try {
        const transporter = nodemailer.createTransport({
            host: process.env.SMTP_HOST,
            port: 587,
            secure: false, // true for 465, false for 587
            auth: {
                user: process.env.SMTP_USER,
                pass: process.env.SMTP_PASS
            },
            debug: true, // Enable debug output
            logger: true // Log to console
        });

        console.log('Verifying transporter connection...');
        await transporter.verify();
        console.log('✅ Connection successful!');

        const info = await transporter.sendMail({
            from: `"${process.env.HOSPITAL_NAME}" <${process.env.SMTP_USER}>`,
            to: process.env.SMTP_USER, // Send to self to test
            subject: 'Test Email - Fast Delivery Check',
            text: 'If you receive this, email sending is working.'
        });

        console.log('✅ Message sent: %s', info.messageId);
    } catch (error) {
        console.error('❌ Error occurred:', error);
    }
};

testEmail();
