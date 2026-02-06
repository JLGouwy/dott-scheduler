import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";

// Email configuration from environment variables
const SMTP_HOST = process.env.SMTP_HOST;
const SMTP_PORT = parseInt(process.env.SMTP_PORT || "587", 10);
const SMTP_USER = process.env.SMTP_USER;
const SMTP_PASS = process.env.SMTP_PASS;
const SMTP_FROM = process.env.SMTP_FROM || "noreply@example.com";
const ADMIN_EMAIL = process.env.ADMIN_EMAIL;

// Check if we're in development mode without SMTP config
const isDev = process.env.NODE_ENV !== "production";
const hasSmtpConfig = SMTP_HOST && SMTP_USER && SMTP_PASS;

/**
 * Email options for sending
 */
export interface EmailOptions {
  to: string | string[];
  subject: string;
  text: string;
  html?: string;
  cc?: string | string[];
}

/**
 * Get or create the email transporter.
 * In development without SMTP config, uses Ethereal (fake SMTP for testing).
 * In production, uses the configured SMTP server.
 */
let transporter: Transporter | null = null;
let etherealAccount: { user: string; pass: string } | null = null;

async function getTransporter(): Promise<Transporter> {
  if (transporter) return transporter;

  if (hasSmtpConfig) {
    // Production/configured SMTP
    transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: SMTP_PORT,
      secure: SMTP_PORT === 465,
      auth: {
        user: SMTP_USER,
        pass: SMTP_PASS,
      },
    });
    console.log(`[Email] Using SMTP server: ${SMTP_HOST}:${SMTP_PORT}`);
  } else if (isDev) {
    // Development: use Ethereal for testing
    console.log("[Email] No SMTP config found, creating Ethereal test account...");
    etherealAccount = await nodemailer.createTestAccount();
    transporter = nodemailer.createTransport({
      host: "smtp.ethereal.email",
      port: 587,
      secure: false,
      auth: {
        user: etherealAccount.user,
        pass: etherealAccount.pass,
      },
    });
    console.log(`[Email] Ethereal test account created: ${etherealAccount.user}`);
  } else {
    throw new Error(
      "SMTP configuration missing. Set SMTP_HOST, SMTP_USER, and SMTP_PASS environment variables."
    );
  }

  return transporter;
}

/**
 * Send an email.
 * In development without SMTP config, emails are captured by Ethereal and a preview URL is logged.
 *
 * @param options - Email options (to, subject, text, html, cc)
 * @returns The message ID if sent successfully
 */
export async function sendEmail(options: EmailOptions): Promise<string | null> {
  try {
    const transport = await getTransporter();

    const info = await transport.sendMail({
      from: SMTP_FROM,
      to: options.to,
      cc: options.cc,
      subject: options.subject,
      text: options.text,
      html: options.html,
    });

    console.log(`[Email] Sent: ${options.subject} -> ${options.to}`);

    // In development with Ethereal, log the preview URL
    if (isDev && !hasSmtpConfig && etherealAccount) {
      const previewUrl = nodemailer.getTestMessageUrl(info);
      console.log(`[Email] Preview URL: ${previewUrl}`);
    }

    return info.messageId;
  } catch (error) {
    console.error("[Email] Failed to send:", error);
    // Don't throw - email failures should not break the booking flow
    return null;
  }
}

/**
 * Get the configured admin email address.
 */
export function getAdminEmail(): string | undefined {
  return ADMIN_EMAIL;
}

/**
 * Format a date for display in emails (Brussels timezone).
 */
export function formatDateForEmail(date: Date): string {
  return date.toLocaleDateString("fr-BE", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Europe/Brussels",
  });
}

/**
 * Format a time for display in emails (Brussels timezone).
 */
export function formatTimeForEmail(date: Date): string {
  return date.toLocaleTimeString("fr-BE", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Brussels",
  });
}
