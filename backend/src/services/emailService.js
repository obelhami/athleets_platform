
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
  const baseUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');
  const invitationLink = `${baseUrl}/activate-account?token=${encodeURIComponent(token)}`;
  const safeFirstName = escapeHtml(firstName);

  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to: email,
    subject: 'Your Athleets BDS account has been approved',

    html: `
      <div style="background-color: #F8FAFC; padding: 32px 16px; font-family: Inter, Arial, sans-serif; color: #213448;">
        <div style="max-width: 580px; margin: 0 auto; background-color: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px; overflow: hidden;">
          <div style="background-color: #213448; padding: 24px 28px;">
            <span style="display: inline-block; background-color: #EAE0CF; color: #213448; font-weight: 700; font-size: 13px; padding: 4px 10px; border-radius: 6px; letter-spacing: 0.04em;">
              ATHLEETS · 1337 BDS
            </span>
            <h1 style="margin: 14px 0 0 0; font-size: 20px; line-height: 1.3; color: #FFFFFF;">
              Your BDS coordinator account is approved
            </h1>
          </div>

          <div style="padding: 28px;">
            <p style="margin: 0 0 14px 0; font-size: 15px; line-height: 1.6;">
              Hello ${safeFirstName},
            </p>

            <p style="margin: 0 0 14px 0; font-size: 15px; line-height: 1.6; color: #334155;">
              Your request to join <strong>Athleets</strong> as a Bureau des Sports (BDS)
              coordinator has been approved by a platform administrator.
            </p>

            <p style="margin: 0 0 22px 0; font-size: 15px; line-height: 1.6; color: #334155;">
              To activate your account and create your password, click the button below:
            </p>

            <div style="margin: 0 0 24px 0;">
              <a
                href="${invitationLink}"
                style="
                  display: inline-block;
                  background-color: #213448;
                  color: #FFFFFF;
                  font-size: 14px;
                  font-weight: 600;
                  padding: 12px 24px;
                  text-decoration: none;
                  border-radius: 8px;
                "
              >
                Set Password &amp; Activate Account
              </a>
            </div>

            <div style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 14px 16px; margin-bottom: 20px;">
              <p style="margin: 0 0 6px 0; font-size: 13px; font-weight: 600; color: #213448;">
                Important information
              </p>
              <p style="margin: 0; font-size: 13px; line-height: 1.5; color: #547792;">
                This activation link expires in <strong>24 hours</strong> and can only be used once.
                If your link expires before you activate your account, please contact the platform
                administrator to request a new invitation.
              </p>
            </div>

            <p style="margin: 0; font-size: 12px; line-height: 1.5; color: #64748B;">
              If you did not submit a BDS registration request, you can safely ignore this email.
            </p>
          </div>

          <div style="border-top: 1px solid #E2E8F0; padding: 16px 28px; background-color: #F8FAFC; text-align: center;">
            <p style="margin: 0; color: #547792; font-size: 12px;">
              Athleets · 1337 Bureau des Sports Platform
            </p>
          </div>
        </div>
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