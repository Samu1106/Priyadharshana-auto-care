import nodemailer from 'nodemailer';

const user = process.env.EMAIL_USER || process.env.GMAIL_USER;
const pass = process.env.EMAIL_PASS || process.env.GMAIL_APP_PASSWORD;

if (!user || !pass) {
  console.warn('⚠️ WARNING: Email credentials are not fully configured in the environment.');
}

const transporter = nodemailer.createTransport({
  service: 'gmail', // Standardizing on gmail per existing codebase pattern
  auth: {
    user: process.env.EMAIL_USER || process.env.GMAIL_USER, // fallback for backward compatibility
    pass: process.env.EMAIL_PASS || process.env.GMAIL_APP_PASSWORD,
  },
});

export const sendEmail = async ({ to, subject, html }) => {
  const mailOptions = {
    from: process.env.EMAIL_FROM || '"Priyadharshana Auto Care" <noreply@priyadharshana.lk>',
    to,
    subject,
    html,
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log('✅ Email sent successfully to', to);
  } catch (error) {
    console.error('❌ Error sending email:', error.message);
    throw error;
  }
};

export default sendEmail;
