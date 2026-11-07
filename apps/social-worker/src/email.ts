export interface EmailEnv {
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
  EMAIL_WEBHOOK_URL?: string;
  EMAIL_WEBHOOK_SECRET?: string;
}

export interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface SendEmailResult {
  success: boolean;
  id?: string;
  error?: string;
}

export async function sendTransactionalEmail(
  env: EmailEnv,
  options: EmailOptions,
): Promise<SendEmailResult> {
  const from = env.EMAIL_FROM || "Mundus Social <noreply@bherville.com>";

  // 1. Resend API (Primary)
  if (env.RESEND_API_KEY) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [options.to],
          subject: options.subject,
          html: options.html,
          text: options.text,
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        return {
          success: false,
          error: `Resend API returned status ${res.status}: ${errText}`,
        };
      }

      const data: any = await res.json().catch(() => ({}));
      return { success: true, id: data.id };
    } catch (err: any) {
      return {
        success: false,
        error: err.message || "Failed to call Resend API",
      };
    }
  }

  // 2. HTTP Webhook fallback
  if (env.EMAIL_WEBHOOK_URL) {
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (env.EMAIL_WEBHOOK_SECRET) {
        headers["X-Webhook-Secret"] = env.EMAIL_WEBHOOK_SECRET;
      }

      const res = await fetch(env.EMAIL_WEBHOOK_URL, {
        method: "POST",
        headers,
        body: JSON.stringify({
          from,
          to: options.to,
          subject: options.subject,
          html: options.html,
          text: options.text,
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        return {
          success: false,
          error: `Email webhook returned status ${res.status}: ${errText}`,
        };
      }

      const data: any = await res.json().catch(() => ({}));
      return { success: true, id: data.id || "webhook-sent" };
    } catch (err: any) {
      return {
        success: false,
        error: err.message || "Failed to dispatch email webhook",
      };
    }
  }

  // 3. Fallback for test / dev environment without credentials
  return {
    success: true,
    id: "mock-email-dev",
  };
}

export function buildRecoveryEmail(
  handle: string,
  code: string,
): { subject: string; html: string; text: string } {
  const uri = `mundus://social-recover?identifier=${encodeURIComponent(handle)}&code=${code}`;
  const subject = `Mundus Social - Your Recovery Code is ${code}`;
  const text = `Hello @${handle},

We received a request to recover your Mundus Social account.

Your 6-digit recovery code is:
${code}

This code expires in 15 minutes.

If you are on the device running Mundus Desktop, you can restore your account directly by clicking or opening this link:
${uri}

If you did not request this recovery, you can safely ignore this email.`;

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${subject}</title>
</head>
<body style="margin: 0; padding: 32px 16px; background-color: #0f172a; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #f8fafc;">
  <div style="max-width: 520px; margin: 0 auto; background-color: #1e293b; border: 1px solid #334155; border-radius: 16px; padding: 32px; box-shadow: 0 10px 25px rgba(0,0,0,0.5);">
    <div style="text-align: center; margin-bottom: 24px;">
      <h1 style="color: #f59e0b; font-size: 24px; margin: 0; font-weight: 700; letter-spacing: -0.5px;">Mundus Social</h1>
      <p style="color: #94a3b8; font-size: 14px; margin-top: 4px;">Account Recovery Request</p>
    </div>
    <p style="font-size: 15px; line-height: 1.5; color: #cbd5e1; margin-bottom: 20px;">
      Hello <strong style="color: #f8fafc;">@${handle}</strong>,
    </p>
    <p style="font-size: 14px; line-height: 1.5; color: #94a3b8; margin-bottom: 24px;">
      We received a request to reclaim your Mundus Social account. Enter this 6-digit one-time code in Mundus Desktop or CLI to recover your identity:
    </p>
    <div style="text-align: center; margin: 28px 0; background-color: #0f172a; border: 1px solid #f59e0b; border-radius: 12px; padding: 18px 24px;">
      <span style="font-family: monospace; font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #f59e0b;">${code}</span>
    </div>
    <div style="text-align: center; margin: 28px 0;">
      <a href="${uri}" style="display: inline-block; background-color: #f59e0b; color: #0f172a; font-weight: bold; font-size: 14px; padding: 12px 24px; border-radius: 8px; text-decoration: none;">
        Recover Account in Mundus Desktop
      </a>
    </div>
    <p style="font-size: 13px; color: #64748b; line-height: 1.4; margin-top: 24px; border-top: 1px solid #334155; padding-top: 16px;">
      This verification code expires in <strong>15 minutes</strong>. If you did not request this code, no action is needed.
    </p>
  </div>
</body>
</html>`;

  return { subject, html, text };
}

export function buildEmailVerificationEmail(
  handle: string,
  code: string,
  userId?: string,
): { subject: string; html: string; text: string } {
  const clickUrl = userId
    ? `https://apps.bherville.com/mundus/api/v1/users/verify-email/click?id=${encodeURIComponent(userId)}&code=${encodeURIComponent(code)}`
    : `https://apps.bherville.com/mundus/api/v1/users/verify-email/click?code=${encodeURIComponent(code)}`;

  const subject = `Mundus Social - Verify Your Email Address (${code})`;
  const text = `Hello @${handle},

Please verify your email address for your Mundus Social account.

Click the link below to verify your email address:
${clickUrl}

Or enter your 6-digit verification code in Mundus Desktop or CLI:
${code}

This verification link and code expire in 15 minutes.

If you did not initiate this request or create a Mundus Social account, you can safely ignore this email.`;

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
</head>
<body style="margin: 0; padding: 32px 16px; background-color: #0f172a; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #f8fafc;">
  <div style="max-width: 520px; margin: 0 auto; background-color: #1e293b; border: 1px solid #334155; border-radius: 16px; padding: 32px; box-shadow: 0 10px 25px rgba(0,0,0,0.5);">
    <div style="text-align: center; margin-bottom: 24px;">
      <h1 style="color: #f59e0b; font-size: 24px; margin: 0; font-weight: 700; letter-spacing: -0.5px;">Mundus Social</h1>
      <p style="color: #94a3b8; font-size: 14px; margin-top: 4px;">Email Verification</p>
    </div>
    <p style="font-size: 15px; line-height: 1.5; color: #cbd5e1; margin-bottom: 20px;">
      Hello <strong style="color: #f8fafc;">@${handle}</strong>,
    </p>
    <p style="font-size: 14px; line-height: 1.5; color: #94a3b8; margin-bottom: 24px;">
      Please confirm this email address to enable fast account recovery, notifications, and security notices for your Mundus Social account.
    </p>
    <div style="text-align: center; margin: 28px 0;">
      <a href="${clickUrl}" style="display: inline-block; background-color: #f59e0b; color: #0f172a; font-weight: 700; font-size: 15px; padding: 14px 28px; border-radius: 8px; text-decoration: none; box-shadow: 0 4px 12px rgba(245, 158, 11, 0.3);">
        Verify Email Address
      </a>
    </div>
    <div style="text-align: center; margin: 24px 0 16px 0;">
      <p style="font-size: 13px; color: #94a3b8; margin-bottom: 8px;">Or enter this 6-digit verification code in Mundus:</p>
      <div style="display: inline-block; background-color: #0f172a; border: 1px solid #f59e0b; border-radius: 12px; padding: 14px 24px;">
        <span style="font-family: monospace; font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #f59e0b;">${code}</span>
      </div>
    </div>
    <p style="font-size: 13px; color: #64748b; line-height: 1.4; margin-top: 24px; border-top: 1px solid #334155; padding-top: 16px;">
      This verification link and code expire in <strong>15 minutes</strong>. If you did not initiate this request, no action is needed and you can safely ignore this email.
    </p>
  </div>
</body>
</html>`;

  return { subject, html, text };
}

export function buildDormancyWarningEmail(
  handle: string,
  daysRemaining: number,
): { subject: string; html: string; text: string } {
  const subject = `Mundus Social - Inactivity Notice for @${handle} (${daysRemaining} days remaining)`;
  const text = `Hello @${handle},

Your Mundus Social account has been inactive for an extended period.

In accordance with our dormancy policy, your @${handle} handle will be released and made available to other users in ${daysRemaining} days unless you log into Mundus Social.

To keep your handle, simply launch Mundus Desktop or use 'mundus-cli social profile' before the deadline.`;

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${subject}</title>
</head>
<body style="margin: 0; padding: 32px 16px; background-color: #0f172a; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #f8fafc;">
  <div style="max-width: 520px; margin: 0 auto; background-color: #1e293b; border: 1px solid #334155; border-radius: 16px; padding: 32px; box-shadow: 0 10px 25px rgba(0,0,0,0.5);">
    <div style="text-align: center; margin-bottom: 24px;">
      <h1 style="color: #f59e0b; font-size: 24px; margin: 0; font-weight: 700;">Mundus Social</h1>
      <p style="color: #ef4444; font-size: 14px; margin-top: 4px; font-weight: 600;">Handle Dormancy Notice</p>
    </div>
    <p style="font-size: 15px; line-height: 1.5; color: #cbd5e1; margin-bottom: 16px;">
      Hello <strong style="color: #f8fafc;">@${handle}</strong>,
    </p>
    <p style="font-size: 14px; line-height: 1.5; color: #94a3b8; margin-bottom: 20px;">
      Your Mundus Social handle has been inactive for nearly a year. Under our account lifecycle policy, inactive handles are automatically released so they can be reclaimed.
    </p>
    <div style="text-align: center; margin: 24px 0; background-color: #451a03; border: 1px solid #b45309; border-radius: 12px; padding: 16px;">
      <p style="color: #fcd34d; font-size: 16px; font-weight: 600; margin: 0;">
        Time remaining before release: <strong>${daysRemaining} days</strong>
      </p>
    </div>
    <p style="font-size: 14px; line-height: 1.5; color: #94a3b8; margin-bottom: 20px;">
      To keep your handle active, simply launch the Mundus Desktop application or run <code>mundus-cli social profile</code> on your device.
    </p>
  </div>
</body>
</html>`;

  return { subject, html, text };
}
