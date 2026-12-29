import nodemailer from 'nodemailer';

export interface EmailSendResult {
  sent: boolean;
  configured: boolean;
  provider?: 'resend' | 'smtp';
}

function getFromAddress(): string {
  return process.env['EMAIL_FROM']?.trim() || 'Skillvex <no-reply@skillvex.app>';
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isEmailDeliveryConfigured(): boolean {
  if (process.env['RESEND_API_KEY']?.trim()) return true;
  if (
    process.env['SMTP_HOST']?.trim() &&
    process.env['SMTP_USER']?.trim() &&
    process.env['SMTP_PASS']?.trim()
  ) {
    return true;
  }
  return false;
}

async function sendEmail(to: string, subject: string, html: string, text: string): Promise<EmailSendResult> {
  const resendKey = process.env['RESEND_API_KEY']?.trim();
  if (resendKey) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: getFromAddress(),
        to: [to],
        subject,
        html,
        text,
      }),
    });
    if (!res.ok) {
      throw new Error(`Email provider rejected delivery (${res.status}).`);
    }
    return { sent: true, configured: true, provider: 'resend' };
  }

  const host = process.env['SMTP_HOST']?.trim();
  const user = process.env['SMTP_USER']?.trim();
  const pass = process.env['SMTP_PASS']?.trim();
  if (host && user && pass) {
    const port = Number(process.env['SMTP_PORT'] ?? 587);
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
    await transporter.sendMail({
      from: getFromAddress(),
      to,
      subject,
      html,
      text,
    });
    return { sent: true, configured: true, provider: 'smtp' };
  }

  return { sent: false, configured: false };
}

function buildEmailLayout(title: string, greeting: string, body: string, ctaLabel: string, ctaUrl: string, footerNote: string) {
  const safeUrl = escapeHtml(ctaUrl);
  const html = `<!doctype html>
<html>
  <body style="margin:0;padding:32px;background:#050714;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#E2E8F0;">
    <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#0B0F24;border:1px solid rgba(139,92,246,0.35);border-radius:16px;overflow:hidden;">
      <tr>
        <td style="padding:28px 32px;">
          <p style="margin:0 0 18px;font-size:18px;font-weight:700;color:#FFFFFF;">Skillvex</p>
          <h1 style="margin:0 0 12px;font-size:20px;color:#FFFFFF;">${escapeHtml(title)}</h1>
          <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#CBD5E1;">${escapeHtml(greeting)}</p>
          <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#CBD5E1;">${escapeHtml(body)}</p>
          <a href="${safeUrl}" style="display:inline-block;padding:12px 24px;border-radius:999px;background:linear-gradient(95deg,#C026D3,#7C3AED,#2563EB);color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;">${escapeHtml(ctaLabel)}</a>
          <p style="margin:24px 0 0;font-size:12px;line-height:1.5;color:#94A3B8;">${escapeHtml(footerNote)}</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
  const text = `${title}\n\n${greeting}\n\n${body}\n\n${ctaLabel}: ${ctaUrl}\n\n${footerNote}`;
  return { html, text };
}

export async function sendVerificationEmail(to: string, fullName: string, verifyUrl: string): Promise<EmailSendResult> {
  const name = fullName.trim() || 'there';
  const { html, text } = buildEmailLayout(
    'Verify your Skillvex email',
    `Hi ${name},`,
    'Click the button below to verify your email address and secure your Skillvex workspace. This link expires in 24 hours.',
    'Verify Email Address',
    verifyUrl,
    'If you did not create a Skillvex account, you can safely ignore this email.',
  );
  return sendEmail(to, 'Verify your Skillvex email address', html, text);
}

export async function sendPasswordResetEmail(to: string, fullName: string, resetUrl: string): Promise<EmailSendResult> {
  const name = fullName.trim() || 'there';
  const { html, text } = buildEmailLayout(
    'Reset your Skillvex password',
    `Hi ${name},`,
    'We received a request to reset the password for your Skillvex account. Use the button below within the next 60 minutes to choose a new password.',
    'Reset Password',
    resetUrl,
    'If you did not request a password reset, you can safely ignore this email and your password will stay unchanged.',
  );
  return sendEmail(to, 'Reset your Skillvex password', html, text);
}
