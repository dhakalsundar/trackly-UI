import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env';

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
}

let transporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  if (!env.SMTP_HOST || !env.SMTP_USER) return null;
  transporter ??= nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT ?? 587,
    secure: (env.SMTP_PORT ?? 587) === 465,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  });
  return transporter;
}

/** Sends an email, or logs it to the console when SMTP is not configured (dev). */
export async function sendEmail({ to, subject, html }: EmailMessage): Promise<void> {
  const t = getTransporter();
  if (!t) {
    console.log(
      `\n📧 [dev email — SMTP not configured, not sent]\n   To: ${to}\n   Subject: ${subject}\n`,
    );
    return;
  }
  await t.sendMail({
    from: env.SMTP_FROM ?? 'Trackly <no-reply@trackly.app>',
    to,
    subject,
    html,
  });
}

// ── Branded templates (design-system colours, calm tone) ──────────────
const PRIMARY = '#4338CA';
const BG = '#F8FAFC';
const TEXT = '#0F172A';
const MUTED = '#64748B';

function layout(heading: string, body: string): string {
  return `
  <div style="background:${BG};padding:32px;font-family:Inter,Arial,sans-serif;color:${TEXT}">
    <div style="max-width:480px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;padding:32px">
      <div style="font-size:20px;font-weight:700;color:${PRIMARY};margin-bottom:24px">Trackly</div>
      <h1 style="font-size:18px;margin:0 0 12px">${heading}</h1>
      ${body}
      <p style="font-size:12px;color:${MUTED};margin-top:32px">Trackly — your subscriptions, clearly.</p>
    </div>
  </div>`;
}

export function verificationEmail(name: string, code: string): { subject: string; html: string } {
  return {
    subject: 'Your Trackly verification code',
    html: layout(
      `Welcome, ${name}`,
      `<p style="color:${MUTED}">Enter this code to verify your email. It expires in 15 minutes.</p>
       <div style="font-size:32px;font-weight:700;letter-spacing:6px;color:${PRIMARY};margin:16px 0">${code}</div>`,
    ),
  };
}

export function notificationEmail(title: string, body: string): { subject: string; html: string } {
  return {
    subject: title,
    html: layout(title, `<p style="color:${MUTED}">${body}</p>`),
  };
}

export function passwordResetEmail(name: string, url: string): { subject: string; html: string } {
  return {
    subject: 'Reset your Trackly password',
    html: layout(
      `Hi ${name}`,
      `<p style="color:${MUTED}">Use the button below to set a new password. This link expires in 30 minutes. If you didn't request it, you can ignore this email.</p>
       <a href="${url}" style="display:inline-block;margin-top:16px;background:${PRIMARY};color:#FFFFFF;text-decoration:none;padding:12px 20px;border-radius:12px;font-weight:600">Reset password</a>`,
    ),
  };
}
