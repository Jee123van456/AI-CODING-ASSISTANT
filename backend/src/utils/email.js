const nodemailer = require('nodemailer');
const { logger } = require('./logger');

const createTransporter = () => {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT) || 587,
    secure: false,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
};

const sendPasswordResetEmail = async (email, name, resetToken) => {
  const transporter = createTransporter();
  const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`;

  await transporter.sendMail({
    from: process.env.EMAIL_FROM || 'AI Coding Assistant <noreply@codeai.dev>',
    to: email,
    subject: 'Reset Your Password - AI Coding Assistant',
    html: `
      <div style="font-family: 'SF Mono', monospace; max-width: 600px; margin: 0 auto; background: #0d1117; color: #c9d1d9; padding: 40px; border-radius: 12px;">
        <h1 style="color: #58a6ff; font-size: 24px; margin-bottom: 24px;">🔐 Password Reset</h1>
        <p>Hi ${name},</p>
        <p>You requested a password reset for your AI Coding Assistant account.</p>
        <p>Click the button below to reset your password. This link expires in 1 hour.</p>
        <a href="${resetUrl}" style="display: inline-block; background: #238636; color: white; padding: 12px 24px; border-radius: 6px; text-decoration: none; margin: 24px 0; font-weight: bold;">Reset Password</a>
        <p style="color: #8b949e; font-size: 14px;">If you didn't request this, please ignore this email.</p>
        <hr style="border-color: #30363d; margin: 24px 0;" />
        <p style="color: #8b949e; font-size: 12px;">AI Coding Assistant Platform</p>
      </div>
    `,
  });
  logger.info(`Password reset email sent to ${email}`);
};

const sendWelcomeEmail = async (email, name) => {
  const transporter = createTransporter();
  await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to: email,
    subject: 'Welcome to AI Coding Assistant! 🚀',
    html: `
      <div style="font-family: 'SF Mono', monospace; max-width: 600px; margin: 0 auto; background: #0d1117; color: #c9d1d9; padding: 40px; border-radius: 12px;">
        <h1 style="color: #58a6ff;">Welcome, ${name}! 🎉</h1>
        <p>Your AI Coding Assistant account has been created successfully.</p>
        <p>Start building amazing projects with AI-powered assistance!</p>
        <a href="${process.env.FRONTEND_URL}/dashboard" style="display: inline-block; background: #238636; color: white; padding: 12px 24px; border-radius: 6px; text-decoration: none; margin: 24px 0;">Go to Dashboard →</a>
      </div>
    `,
  });
};

module.exports = { sendPasswordResetEmail, sendWelcomeEmail };
