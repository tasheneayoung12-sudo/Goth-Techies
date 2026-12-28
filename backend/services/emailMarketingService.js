import nodemailer from "nodemailer";
import { isValidEmail, sanitizeText } from "../middleware/inputValidator.js";

const DEFAULT_NOTIFY_EMAIL = "gothtechies26@gmail.com";

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getEmailConfig() {
  const notifyEmail = (process.env.NOTIFY_EMAIL || DEFAULT_NOTIFY_EMAIL).trim();
  const smtpHost = (process.env.SMTP_HOST || "smtp.gmail.com").trim();
  const smtpPort = Number(process.env.SMTP_PORT || 465);
  const smtpUser = (process.env.SMTP_USER || notifyEmail).trim();
  const smtpPass = (process.env.SMTP_PASS || "").trim();

  return {
    notifyEmail,
    smtpHost,
    smtpPort: Number.isFinite(smtpPort) ? smtpPort : 465,
    smtpUser,
    smtpPass,
    smtpConfigured: Boolean(smtpUser && smtpPass)
  };
}

let cachedTransporter = null;
let cachedTransporterKey = "";

function getTransporter(config) {
  const key = `${config.smtpHost}:${config.smtpPort}:${config.smtpUser}:${Boolean(config.smtpPass)}`;
  if (cachedTransporter && cachedTransporterKey === key) {
    return cachedTransporter;
  }

  cachedTransporter = nodemailer.createTransport({
    host: config.smtpHost,
    port: config.smtpPort,
    secure: config.smtpPort === 465,
    auth: {
      user: config.smtpUser,
      pass: config.smtpPass
    }
  });
  cachedTransporterKey = key;
  return cachedTransporter;
}

/**
 * Forward a website form submission directly to gothtechies26@gmail.com (or NOTIFY_EMAIL).
 * Requires SMTP_PASS (e.g., a Gmail App Password) in server-side Settings -> Secrets.
 */
export async function sendOwnerEmailNotification({
  subject,
  exactSubject = false,
  verbatimBody = null,
  submitterEmail,
  submitterName,
  formType,
  fields = {}
}) {
  const config = getEmailConfig();
  const safeSubject = sanitizeText(subject || `New ${formType || "Website"} Submission`, 160);
  const finalSubject = exactSubject ? safeSubject : `[Goth Techies] ${safeSubject}`;
  const safeEmail = isValidEmail(submitterEmail) ? submitterEmail.trim().toLowerCase() : "";

  if (!config.smtpConfigured) {
    return {
      sent: false,
      recipient: config.notifyEmail,
      subject: finalSubject,
      previewBody: verbatimBody !== null ? String(verbatimBody) : undefined,
      reason: "SMTP_PASS not configured yet (submission still saved to database)"
    };
  }

  let textBody;
  let htmlBody;

  if (verbatimBody !== null && verbatimBody !== undefined) {
    const exactMessage = String(verbatimBody);
    textBody = exactMessage;
    htmlBody = `<div style="font-family:Arial,sans-serif;color:#111;white-space:pre-wrap;line-height:1.5;">${escapeHtml(exactMessage)}</div>`;
  } else {
    const safeName = submitterName ? sanitizeText(String(submitterName), 120) : "Website Visitor";
    const safeFormType = sanitizeText(String(formType || "Website Form"), 80);

    const fieldEntries = Object.entries(fields)
      .filter(([, val]) => val !== undefined && val !== null && String(val).trim() !== "")
      .map(([k, v]) => [sanitizeText(String(k), 64), sanitizeText(String(v), 2000)]);

    const textLines = [
      `New submission from your website (${safeFormType})`,
      `--------------------------------------------------`,
      `Name: ${safeName}`,
      `Email: ${safeEmail || "Not provided"}`,
      ...fieldEntries.map(([k, v]) => `${k}: ${v}`),
      `--------------------------------------------------`,
      `Timestamp: ${new Date().toISOString()}`
    ];

    const htmlRows = [
      `<tr><td style="padding:6px 10px;font-weight:bold;color:#444;">Form</td><td style="padding:6px 10px;">${escapeHtml(safeFormType)}</td></tr>`,
      `<tr><td style="padding:6px 10px;font-weight:bold;color:#444;">Name</td><td style="padding:6px 10px;">${escapeHtml(safeName)}</td></tr>`,
      `<tr><td style="padding:6px 10px;font-weight:bold;color:#444;">Email</td><td style="padding:6px 10px;">${escapeHtml(safeEmail || "Not provided")}</td></tr>`,
      ...fieldEntries.map(
        ([k, v]) =>
          `<tr><td style="padding:6px 10px;font-weight:bold;color:#444;">${escapeHtml(k)}</td><td style="padding:6px 10px;white-space:pre-wrap;">${escapeHtml(v)}</td></tr>`
      )
    ].join("");

    textBody = textLines.join("\n");
    htmlBody = `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#111;">
        <h2 style="margin-bottom:12px;">New Website Submission: ${escapeHtml(safeFormType)}</h2>
        <table style="border-collapse:collapse;width:100%;border:1px solid #ddd;">
          ${htmlRows}
        </table>
        <p style="font-size:12px;color:#666;margin-top:14px;">
          Received at ${escapeHtml(new Date().toISOString())}
        </p>
      </div>
    `;
  }

  try {
    const transporter = getTransporter(config);
    await transporter.sendMail({
      from: `"Goth Techies Website" <${config.smtpUser}>`,
      to: config.notifyEmail,
      ...(safeEmail ? { replyTo: safeEmail } : {}),
      subject: finalSubject,
      text: textBody,
      html: htmlBody
    });

    return {
      sent: true,
      recipient: config.notifyEmail,
      subject: finalSubject
    };
  } catch (err) {
    console.error("Email forwarding error:", err?.message || err);
    return {
      sent: false,
      recipient: config.notifyEmail,
      subject: finalSubject,
      reason: "Email delivery failed (check SMTP settings)"
    };
  }
}

/**
 * MARKETING PROVIDER PLACEHOLDER
 * ---------------------------------------------------------------------------
 * Ready for future integration with Klaviyo, Mailchimp, Kit (ConvertKit),
 * Brevo, Beehiiv, or another email marketing tool.
 *
 * When you are ready to hook up a marketing tool:
 * 1. Add MARKETING_PROVIDER, MARKETING_API_KEY, and MARKETING_LIST_ID in
 *    Settings -> Secrets.
 * 2. Implement the API request for your chosen provider inside this function.
 */
export async function syncToMarketingProvider({
  email,
  firstName,
  eventName,
  subscribeToList = false,
  properties = {}
}) {
  const provider = (process.env.MARKETING_PROVIDER || "placeholder").trim().toLowerCase();
  const hasApiKey = Boolean((process.env.MARKETING_API_KEY || "").trim());

  if (!email || !isValidEmail(email)) {
    return { provider, active: false, synced: false, reason: "Invalid email" };
  }

  // Placeholder no-op until a marketing platform is connected
  return {
    provider,
    active: hasApiKey && provider !== "placeholder",
    synced: false,
    placeholder: true,
    queuedEvent: sanitizeText(String(eventName || "Lead Captured"), 100),
    subscribeRequested: Boolean(subscribeToList),
    hasFirstName: Boolean(firstName),
    propertyCount: Object.keys(properties || {}).length
  };
}

/**
 * Combined helper: forwards submission to gothtechies26@gmail.com
 * and passes data through the marketing provider placeholder hook.
 */
export async function processLeadAndNotify({
  email,
  firstName,
  formType,
  subject,
  exactSubject = false,
  verbatimBody = null,
  eventName,
  subscribeToList = false,
  fields = {}
}) {
  const [emailNotification, marketing] = await Promise.all([
    sendOwnerEmailNotification({
      subject,
      exactSubject,
      verbatimBody,
      submitterEmail: email,
      submitterName: firstName,
      formType,
      fields
    }),
    syncToMarketingProvider({
      email,
      firstName,
      eventName,
      subscribeToList,
      properties: fields
    })
  ]);

  return {
    emailNotification,
    marketing
  };
}

/**
 * Read-only status summary (never exposes credentials).
 */
export function getEmailMarketingStatus() {
  const config = getEmailConfig();
  const provider = (process.env.MARKETING_PROVIDER || "placeholder").trim();
  const hasMarketingKey = Boolean((process.env.MARKETING_API_KEY || "").trim());
  const hasMarketingList = Boolean((process.env.MARKETING_LIST_ID || "").trim());

  return {
    emailForwarding: {
      configured: config.smtpConfigured,
      recipient: config.notifyEmail,
      mode: config.smtpConfigured ? "ACTIVE_SMTP" : "WAITING_FOR_SMTP_SECRET"
    },
    marketingPlaceholder: {
      provider,
      connected: hasMarketingKey && provider.toLowerCase() !== "placeholder",
      hasApiKey: hasMarketingKey,
      hasListId: hasMarketingList
    }
  };
}
