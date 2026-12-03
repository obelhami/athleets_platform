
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
    console.log("tookeeen ---->>>> ", token);
    const invitationLink =
    `${process.env.FRONTEND_URL}/activate-account?token=${encodeURIComponent(token)}`;
    
    console.log("token ---> ", invitationLink);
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



export async function sendPasswordResetEmail(email, token) {
    const resetUrl =
        `${process.env.FRONTEND_URL}/reset-password?token=${encodeURIComponent(token)}`;

    await transporter.sendMail({
        from: process.env.SMTP_USER,
        to: email,
        subject: 'Reset your Athleets password',

        html: `
            <!DOCTYPE html>
            <html>
                <body style="font-family: Arial, sans-serif; color: #333;">
                    <h2>Password Reset</h2>

                    <p>
                        We received a request to reset your Athleets account password.
                    </p>

                    <p>
                        Click the button below to choose a new password.
                    </p>

                    <a
                        href="${resetUrl}"
                        style="
                            display: inline-block;
                            padding: 12px 24px;
                            background-color: #2563eb;
                            color: white;
                            text-decoration: none;
                            border-radius: 6px;
                        "
                    >
                        Reset Password
                    </a>

                    <p>
                        This link expires in 15 minutes.
                    </p>

                    <p>
                        If you did not request a password reset, you can ignore this email.
                    </p>
                </body>
            </html>
        `,
    });
}