import { Hono } from "hono";
import type { Env } from "../types";

const EFFECTIVE_DATE = "November 22, 2026";

function renderLegalLayout(options: {
  title: string;
  description: string;
  canonicalPath: string;
  activeTab: "privacy" | "terms";
  bodyHtml: string;
}): string {
  const { title, description, canonicalPath, activeTab, bodyHtml } = options;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title} | Mundus – Bherville Apps</title>
  <meta name="description" content="${description}" />
  <link rel="canonical" href="https://apps.bherville.com${canonicalPath}" />
  <link rel="icon" type="image/png" href="/appicon.png" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Outfit:wght@600;700;800&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />
  <style>
    :root {
      color-scheme: dark;
      --bg: #0b0e14;
      --surface: rgba(20, 25, 36, 0.85);
      --border: rgba(255, 255, 255, 0.09);
      --text: #f3f4f6;
      --muted: #9ca3af;
      --gold: #d4af37;
      --gold-soft: rgba(212, 175, 55, 0.14);
      --cyan: #22d3ee;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      background: radial-gradient(circle at 20% 0%, rgba(212, 175, 55, 0.08), transparent 45%), var(--bg);
      color: var(--text);
      font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      line-height: 1.65;
    }
    a { color: var(--gold); text-decoration: none; }
    a:hover { text-decoration: underline; }
    header {
      border-bottom: 1px solid var(--border);
      background: rgba(11, 14, 20, 0.85);
      backdrop-filter: blur(12px);
      position: sticky;
      top: 0;
      z-index: 10;
    }
    .nav-inner, main, .footer-inner {
      max-width: 920px;
      width: 100%;
      margin: 0 auto;
      padding-left: 20px;
      padding-right: 20px;
    }
    .nav-inner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      height: 64px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      font-family: "Outfit", sans-serif;
      font-weight: 800;
      font-size: 16px;
      letter-spacing: 0.04em;
      color: #ffffff;
      text-decoration: none;
    }
    .brand-badge {
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      background: var(--gold-soft);
      color: var(--gold);
      border: 1px solid rgba(212, 175, 55, 0.3);
    }
    nav { display: flex; align-items: center; gap: 18px; font-size: 14px; font-weight: 500; }
    nav a { color: var(--muted); }
    nav a.active, nav a:hover { color: #ffffff; text-decoration: none; }
    nav a.active { color: var(--gold); font-weight: 600; }
    main { flex: 1; padding-top: 40px; padding-bottom: 64px; }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 18px;
      padding: 32px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
    }
    h1 {
      font-family: "Outfit", sans-serif;
      font-size: 32px;
      line-height: 1.2;
      margin: 0 0 8px 0;
      color: #ffffff;
    }
    .meta {
      font-size: 13px;
      color: var(--muted);
      margin-bottom: 28px;
      padding-bottom: 20px;
      border-bottom: 1px solid var(--border);
    }
    h2 {
      font-family: "Outfit", sans-serif;
      font-size: 20px;
      margin: 28px 0 10px 0;
      color: var(--gold);
    }
    h3 {
      font-size: 16px;
      margin: 18px 0 8px 0;
      color: #ffffff;
    }
    p, li { color: #d1d5db; font-size: 15px; }
    ul { padding-left: 22px; margin: 10px 0; }
    li { margin-bottom: 6px; }
    code {
      font-family: "JetBrains Mono", monospace;
      font-size: 13px;
      background: rgba(255, 255, 255, 0.06);
      padding: 2px 6px;
      border-radius: 5px;
      color: var(--cyan);
    }
    .callout {
      margin: 18px 0;
      padding: 16px 18px;
      border-radius: 12px;
      background: rgba(212, 175, 55, 0.08);
      border: 1px solid rgba(212, 175, 55, 0.28);
      color: #f3f4f6;
      font-size: 14px;
    }
    footer {
      border-top: 1px solid var(--border);
      padding: 24px 0;
      font-size: 13px;
      color: var(--muted);
    }
    .footer-inner {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .footer-links { display: flex; gap: 18px; }
    @media (max-width: 640px) {
      .card { padding: 22px 18px; }
      h1 { font-size: 26px; }
    }
  </style>
</head>
<body>
  <header>
    <div class="nav-inner">
      <a class="brand" href="https://apps.bherville.com/mundus">
        <span>MUNDUS</span>
        <span class="brand-badge">Bherville Apps</span>
      </a>
      <nav>
        <a href="https://apps.bherville.com/mundus">Home</a>
        <a href="https://apps.bherville.com/mundus/privacy" class="${activeTab === "privacy" ? "active" : ""}">Privacy Policy</a>
        <a href="https://apps.bherville.com/mundus/terms" class="${activeTab === "terms" ? "active" : ""}">Terms of Service</a>
      </nav>
    </div>
  </header>
  <main>
    <article class="card">
      ${bodyHtml}
    </article>
  </main>
  <footer>
    <div class="footer-inner">
      <span>&copy; ${new Date().getFullYear()} bherville. Released under the MIT License.</span>
      <div class="footer-links">
        <a href="https://apps.bherville.com/mundus/privacy">Privacy Policy</a>
        <a href="https://apps.bherville.com/mundus/terms">Terms of Service</a>
        <a href="https://gitlab.com/bherville/mundus" target="_blank" rel="noopener noreferrer">Source Code</a>
      </div>
    </div>
  </footer>
</body>
</html>`;
}

export function renderPrivacyPolicyHtml(): string {
  return renderLegalLayout({
    title: "Privacy Policy",
    description:
      "Privacy Policy for Mundus Addon Manager, Mundus Account, and Google Drive Cloud Backups on apps.bherville.com.",
    canonicalPath: "/mundus/privacy",
    activeTab: "privacy",
    bodyHtml: `
      <h1>Privacy Policy</h1>
      <div class="meta">Effective Date: ${EFFECTIVE_DATE} &bull; Application: Mundus (<code>apps.bherville.com</code>)</div>

      <p>
        <strong>Mundus</strong> is an open-source desktop addon manager, CLI, and companion web platform for
        <em>The Elder Scrolls Online</em>, operated by Brad Herring (<strong>bherville</strong>).
        Mundus is engineered as a local-first application: core addon management, dependency resolution,
        character scanning, and local SavedVariables backups run completely offline on your device without
        transmitting personal data.
      </p>

      <h2>1. Information We Collect (Opt-In Cloud Features Only)</h2>
      <p>
        When you choose to enable optional cloud features in Mundus, we collect only the minimum data necessary
        to provide those capabilities:
      </p>
      <ul>
        <li>
          <strong>Mundus Account Sign-In (Google or GitLab OAuth)</strong>: When you sign in or link an identity
          provider, we receive your basic profile identifier, display name, email address, verification status,
          and avatar URL so we can create and authenticate your passwordless Mundus Account.
        </li>
        <li>
          <strong>GitLab Read-Only Verification</strong>: GitLab OAuth requests strictly the <code>read_user</code>
          scope. Mundus never requests repository write permissions.
        </li>
        <li>
          <strong>Social Sharing (Optional)</strong>: If you claim a public <code>@handle</code>, Mundus stores
          your handle, friend relationships, blocked-user list, and shared addon/profile payloads on Cloudflare D1
          until deleted or expired.
        </li>
        <li>
          <strong>Local Diagnostics &amp; Preferences</strong>: Application settings and backup archives remain
          on your local computer unless you explicitly configure cloud backups or submit feedback.
        </li>
      </ul>

      <h2>2. Google API Services User Data Policy &amp; Limited Use</h2>
      <div class="callout">
        <strong>Google Limited Use Affirmation:</strong> Mundus's use and transfer to any other app of information
        received from Google APIs will adhere to the
        <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer">Google API Services User Data Policy</a>,
        including the Limited Use requirements.
      </div>
      <p>Specifically, when you authenticate with Google in Mundus:</p>
      <ul>
        <li>
          <strong>Identity Scopes (<code>openid</code>, <code>email</code>, <code>profile</code>)</strong>: Used
          solely to authenticate your Mundus Account, display your profile name/avatar in the app, and prevent
          unauthorized access to your account.
        </li>
        <li>
          <strong>Google Drive App Scope (<code>https://www.googleapis.com/auth/drive.file</code>)</strong>: Used
          solely when you select <strong>Google Drive</strong> as your cloud backup provider in Mundus Desktop or
          CLI to create, list, upload, download, and delete compressed <code>SavedVariables</code> backup archives
          inside the dedicated <code>MundusBackups</code> folder created by Mundus. Mundus <strong>cannot and does
          not</strong> view, read, modify, or delete any other personal files or folders in your Google Drive.
        </li>
        <li>
          <strong>No Advertising, No Sale, No AI Training</strong>: We never sell Google user data, never use
          Google user data for targeted advertising or analytics profiling, and never transfer or use Google user
          data to train generalized AI/ML models.
        </li>
      </ul>

      <h2>3. How We Store, Protect, and Share Data</h2>
      <ul>
        <li>
          <strong>Encryption &amp; Infrastructure</strong>: All communication between Mundus Desktop/CLI and
          <code>apps.bherville.com</code> is encrypted via HTTPS/TLS. Account sessions, linked provider metadata,
          and OAuth tokens are stored securely on Cloudflare Workers &amp; Cloudflare D1.
        </li>
        <li>
          <strong>Transport-Level Privacy Controls</strong>: Mundus Desktop and CLI enforce a built-in Privacy
          Framework. You can disable <strong>Mundus Account Sign-In</strong>, <strong>Social Sharing</strong>,
          <strong>Weekly Vendors</strong>, or <strong>Addon Update Checks</strong> at any time in
          <strong>Settings &rarr; Privacy &amp; Network</strong>, which deterministically blocks outbound requests at
          the network transport layer.
        </li>
        <li>
          <strong>Third-Party Sharing</strong>: We do not share your personal information with third parties except
          as strictly required to communicate with the OAuth/cloud providers you explicitly authorize (Google,
          GitLab, or your self-configured S3 storage provider).
        </li>
      </ul>

      <h2>4. Data Retention, Revocation, and Deletion</h2>
      <ul>
        <li>
          <strong>Unlink or Sign Out</strong>: You can unlink Google or GitLab at any time from
          <strong>Settings &rarr; Mundus Account</strong> or via <code>mundus-cli account unlink google</code>.
        </li>
        <li>
          <strong>Revoke Google Permissions</strong>: You can revoke Mundus's access to your Google Account and
          Google Drive at any time via
          <a href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer">Google Account Permissions</a>.
        </li>
        <li>
          <strong>Account &amp; Data Deletion</strong>: To request complete deletion of your Mundus Account and
          associated Cloudflare D1 records, email <a href="mailto:brad@bherville.com">brad@bherville.com</a> or
          open a support request on
          <a href="https://gitlab.com/bherville/apps/mundus/-/issues" target="_blank" rel="noopener noreferrer">GitLab</a>.
        </li>
      </ul>

      <h2>5. Contact</h2>
      <p>
        Questions about this Privacy Policy may be directed to Brad Herring at
        <a href="mailto:brad@bherville.com">brad@bherville.com</a>.
      </p>
    `,
  });
}

export function renderTermsOfServiceHtml(): string {
  return renderLegalLayout({
    title: "Terms of Service",
    description:
      "Terms of Service for Mundus Addon Manager, Mundus Account, and Cloud Services on apps.bherville.com.",
    canonicalPath: "/mundus/terms",
    activeTab: "terms",
    bodyHtml: `
      <h1>Terms of Service</h1>
      <div class="meta">Effective Date: ${EFFECTIVE_DATE} &bull; Application: Mundus (<code>apps.bherville.com</code>)</div>

      <p>
        By downloading, installing, or using <strong>Mundus</strong> (including Mundus Desktop, <code>mundus-cli</code>,
        and companion web services hosted at <code>apps.bherville.com</code>), you agree to these Terms of Service.
      </p>

      <h2>1. Open-Source License</h2>
      <p>
        Mundus is open-source software released under the <strong>MIT License</strong>. Source code is publicly
        available at <a href="https://gitlab.com/bherville/mundus" target="_blank" rel="noopener noreferrer">gitlab.com/bherville/mundus</a>.
        Your use of the software source and binaries is governed by the MIT License in addition to these Terms for
        hosted cloud endpoints.
      </p>

      <h2>2. Mundus Account &amp; Acceptable Use</h2>
      <ul>
        <li>
          <strong>Authentication</strong>: Mundus Account uses passwordless OAuth sign-in via Google or GitLab.
          You are responsible for maintaining the security of your linked Google/GitLab accounts and local device
          session tokens.
        </li>
        <li>
          <strong>Community &amp; Social Features</strong>: When using Social Sharing (<code>@handle</code>, friend
          requests, addon/profile sharing), you agree not to impersonate other players, distribute malicious scripts,
          harass users, or abuse API rate limits. We reserve the right to suspend or remove handles that violate
          these rules.
        </li>
      </ul>

      <h2>3. Cloud Backups &amp; Third-Party Services</h2>
      <ul>
        <li>
          <strong>Your Backup Data</strong>: When you enable Google Drive or S3-compatible cloud backups, your
          <code>SavedVariables</code> archives are stored directly in your own Google Drive (<code>MundusBackups</code>)
          or S3 bucket. You retain full ownership and responsibility for your backup archives and provider quotas.
        </li>
        <li>
          <strong>Third-Party Integrations</strong>: Addon metadata, vendor feeds, and OAuth authentication rely on
          third-party services (including Google, GitLab, ESOUI, and ESO-Hub). Mundus is not responsible for
          outages or policy changes at third-party providers.
        </li>
      </ul>

      <h2>4. Game &amp; Trademark Disclaimer</h2>
      <p>
        Mundus is an independent, fan-made utility and is not affiliated with, endorsed by, or sponsored by
        <strong>ZeniMax Media Inc.</strong> or <strong>Bethesda Softworks LLC</strong>. <em>The Elder Scrolls Online</em>
        is a registered trademark of ZeniMax Media Inc.
      </p>

      <h2>5. Disclaimer of Warranties &amp; Limitation of Liability</h2>
      <p>
        MUNDUS AND ITS HOSTED CLOUD SERVICES ARE PROVIDED &ldquo;AS IS&rdquo;, WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
        IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE,
        AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR MAINTAINERS BE LIABLE FOR ANY CLAIM, DAMAGES, OR
        DATA LOSS ARISING FROM THE USE OF THE SOFTWARE OR CLOUD SERVICES.
      </p>

      <h2>6. Changes &amp; Contact</h2>
      <p>
        We may update these Terms from time to time by posting the revised version at
        <a href="https://apps.bherville.com/mundus/terms">apps.bherville.com/mundus/terms</a>. For questions,
        contact <a href="mailto:brad@bherville.com">brad@bherville.com</a>.
      </p>
    `,
  });
}

export function mountLegalRoutes(app: Hono<{ Bindings: Env }>) {
  const privacyPaths = [
    "/mundus/privacy",
    "/mundus/privacy/",
    "/privacy",
    "/privacy/",
  ];
  const termsPaths = ["/mundus/terms", "/mundus/terms/", "/terms", "/terms/"];

  for (const path of privacyPaths) {
    app.get(path, (c) => {
      return c.html(renderPrivacyPolicyHtml(), 200, {
        "Cache-Control": "public, max-age=3600",
      });
    });
  }

  for (const path of termsPaths) {
    app.get(path, (c) => {
      return c.html(renderTermsOfServiceHtml(), 200, {
        "Cache-Control": "public, max-age=3600",
      });
    });
  }
}
