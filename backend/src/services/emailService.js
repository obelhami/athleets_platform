
import nodemailer from 'nodemailer';

// Create one reusable SMTP transporter
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT),
  secure: Number(process.env.SMTP_PORT) === 465,

  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

// Escape user-provided values before inserting them into HTML
function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };

    return entities[character];
  });
}

// --------------------------------------------------
// 1. BDS ACCOUNT INVITATION
// --------------------------------------------------

export async function sendBDSInvitation(email, firstName, token) {
  const invitationLink =
    `${process.env.FRONTEND_URL}/activate-account?token=${encodeURIComponent(token)}`;

  const safeFirstName = escapeHtml(firstName);

  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to: email,
    subject: 'Your Athleets BDS account has been approved',

    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto;">
        <h2>Hello ${safeFirstName},</h2>

        <p>
          Your request to become a BDS administrator
          on Athleets has been approved.
        </p>

        <p>
          Click the button below to activate your account
          and create your password:
        </p>

        <a
          href="${invitationLink}"
          style="
            display: inline-block;
            background-color: #2563eb;
            color: white;
            padding: 12px 20px;
            text-decoration: none;
            border-radius: 5px;
          "
        >
          Activate my account
        </a>

        <p style="margin-top: 20px;">
          This invitation link expires in 24 hours.
        </p>

        <p>
          If you did not request this account, you can ignore this email.
        </p>

        <hr />

        <p style="color: #777; font-size: 12px;">
          Athleets - 1337 Club of Sports
        </p>
      </div>
    `,
  });
}

// --------------------------------------------------
// 2. PLAYER SET-PASSWORD INVITATION
// --------------------------------------------------

export async function sendPlayerSetPasswordInvitation(
  email,
  firstName,
  token
) {
  const invitationLink =
    `${process.env.FRONTEND_URL}/set-password?token=${encodeURIComponent(token)}`;

  const safeFirstName = escapeHtml(firstName);

  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to: email,
    subject: 'Welcome to Athleets - Create your password',

    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto;">
        <h2>Welcome to Athleets, ${safeFirstName}!</h2>

        <p>
          You have been added to your team on the Athleets
          tournament management platform.
        </p>

        <p>
          To access your account, you need to create your password.
        </p>

        <a
          href="${invitationLink}"
          style="
            display: inline-block;
            background-color: #2563eb;
            color: white;
            padding: 12px 20px;
            text-decoration: none;
            border-radius: 5px;
          "
        >
          Create my password
        </a>

        <p style="margin-top: 20px;">
          This link expires in 24 hours.
        </p>

        <p>
          If you were not expecting this invitation, please ignore this email.
        </p>

        <hr />

        <p style="color: #777; font-size: 12px;">
          Athleets - 1337 Club of Sports
        </p>
      </div>
    `,
  });
}
