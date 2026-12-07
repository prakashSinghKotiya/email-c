import nodemailer from "nodemailer";
import { env } from "../config/env.js";

const transporter = nodemailer.createTransport({
  host: env.SMTP_HOST,
  port: env.SMTP_PORT,
  secure: env.SMTP_PORT === 465,
  auth: {
    user: env.SMTP_USER,
    pass: env.SMTP_PASS,
  },
});

export async function sendMail({ to, subject, text, replyTo }) {
  const from = `"${env.MAIL_FROM_NAME}" <${env.SMTP_USER}>`;
  return transporter.sendMail({
    from,
    to,
    subject,
    text,
    replyTo,
  });
}
