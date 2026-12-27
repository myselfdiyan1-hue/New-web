import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';
import nodemailer from 'nodemailer';

interface NetlifyEvent {
  httpMethod: string;
  headers?: Record<string, string | undefined>;
  body?: string | null;
}

interface NetlifyResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
}

function normalizeOrigin(value?: string): string {
  return (value || '').trim().replace(/\/+$/, '');
}

function buildCorsHeaders(origin?: string): Record<string, string> {
  const configuredList = (process.env.ALLOWED_ORIGIN || '')
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean);
  const netlifySiteUrl = normalizeOrigin(process.env.URL);
  const normalizedRequestOrigin = normalizeOrigin(origin);

  const allowedList = Array.from(
    new Set(
      [
        ...configuredList,
        netlifySiteUrl,
        'https://myselfdiyan1-hue.github.io',
        'http://localhost:3000',
        'http://localhost:5173',
      ].filter(Boolean)
    )
  );

  const allowOrigin =
    normalizedRequestOrigin && allowedList.includes(normalizedRequestOrigin)
      ? normalizedRequestOrigin
      : allowedList[0] || 'https://myselfdiyan1-hue.github.io';

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json',
    Vary: 'Origin',
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHttpUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 600) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

function parseDriveLinks(rawUrl: string): {
  isDrive: boolean;
  downloadUrl: string;
  viewUrl: string;
} | null {
  const safe = sanitizeHttpUrl(rawUrl);
  if (!safe) return null;

  const fileMatch = safe.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i);
  const openIdMatch = safe.match(/drive\.google\.com\/(?:open|uc)\?[^#]*\bid=([a-zA-Z0-9_-]+)/i);
  const fileId = fileMatch?.[1] || openIdMatch?.[1] || '';

  if (fileId) {
    return {
      isDrive: true,
      downloadUrl: `https://drive.google.com/uc?export=download&id=${fileId}`,
      viewUrl: `https://drive.google.com/file/d/${fileId}/view`,
    };
  }
  return {
    isDrive: false,
    downloadUrl: safe,
    viewUrl: safe,
  };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function amountMatches(haystack: string, expectedAmount: number): boolean {
  const rounded = Math.round(expectedAmount);
  const formattedTwoDec = expectedAmount.toFixed(2);
  const patterns = [
    new RegExp(`(?:₹|rs\\.?|inr)\\s*${escapeRegExp(formattedTwoDec)}(?:\\b|[^0-9])`, 'i'),
    new RegExp(`(?:₹|rs\\.?|inr)\\s*${rounded}(?:\\.0{1,2})?(?:\\b|[^0-9])`, 'i'),
    new RegExp(`\\b${rounded}(?:\\.00)?\\b`),
  ];
  return patterns.some((re) => re.test(haystack));
}

async function confirmPaymentInGmail(params: {
  gmailUser: string;
  gmailAppPassword: string;
  utr: string;
  orderRef: string;
  amountINR: number;
}): Promise<boolean> {
  const client = new ImapFlow({
    host: 'imap.gmail.com',
    port: 993,
    secure: true,
    auth: {
      user: params.gmailUser,
      pass: params.gmailAppPassword,
    },
    logger: false,
  });

  let lock: { release: () => void } | null = null;
  try {
    await client.connect();
    lock = await client.getMailboxLock('INBOX');

    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const rawUids = await client.search({ since }, { uid: true });
    const uids = Array.isArray(rawUids) ? rawUids : [];
    const recentUids = uids.slice(-60).reverse();

    for (const uid of recentUids) {
      const message = await client.fetchOne(String(uid), { source: true }, { uid: true });
      if (!message || !message.source) continue;

      const parsed = await simpleParser(message.source);
      const subject = parsed.subject || '';
      const plainText = parsed.text || '';
      const htmlStripped =
        typeof parsed.html === 'string'
          ? parsed.html
              .replace(/<style[\s\S]*?<\/style>/gi, ' ')
              .replace(/<script[\s\S]*?<\/script>/gi, ' ')
              .replace(/<[^>]+>/g, ' ')
              .replace(/&nbsp;|&#160;/gi, ' ')
              .replace(/\s+/g, ' ')
          : '';
      const combined = `${subject}\n${plainText}\n${htmlStripped}`;
      const combinedUpper = combined.toUpperCase();

      if (!amountMatches(combined, params.amountINR)) continue;
      if (params.utr && combinedUpper.includes(params.utr)) return true;
      if (params.orderRef && combinedUpper.includes(params.orderRef)) return true;
    }

    return false;
  } finally {
    if (lock) {
      try {
        lock.release();
      } catch {
        // ignore lock release error
      }
    }
    try {
      await client.logout();
    } catch {
      // ignore logout error
    }
  }
}

export async function handler(event: NetlifyEvent): Promise<NetlifyResponse> {
  const origin = event.headers?.origin || event.headers?.Origin;
  const headers = buildCorsHeaders(origin);

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ status: 'error', message: 'Method not allowed. Use POST.' }),
    };
  }

  const gmailUser = (process.env.GMAIL_USER || '').trim();
  const gmailAppPassword = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');

  if (!gmailUser || !gmailAppPassword) {
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        status: 'not_configured',
        message: 'Email sender is not configured yet.',
      }),
    };
  }

  let body: {
    toEmail?: unknown;
    userName?: unknown;
    siteName?: unknown;
    courseTitle?: unknown;
    amountINR?: unknown;
    orderId?: unknown;
    orderRef?: unknown;
    utr?: unknown;
    pdfUrl?: unknown;
    supportPhone?: unknown;
    isPdf?: unknown;
    items?: unknown;
  } = {};

  try {
    body = event.body ? (JSON.parse(event.body) as typeof body) : {};
  } catch {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ status: 'error', message: 'Invalid JSON request body.' }),
    };
  }

  const toEmail = typeof body.toEmail === 'string' ? body.toEmail.trim().slice(0, 120) : '';
  const userName =
    typeof body.userName === 'string' ? body.userName.trim().slice(0, 80) || 'Student' : 'Student';
  const siteName =
    typeof body.siteName === 'string'
      ? body.siteName.trim().slice(0, 60) || 'Payment Receipt'
      : 'Payment Receipt';
  const courseTitle =
    typeof body.courseTitle === 'string' ? body.courseTitle.trim().slice(0, 160) : '';
  const amountINR = Number(body.amountINR);
  const orderId = typeof body.orderId === 'string' ? body.orderId.trim().slice(0, 64) : '';
  const orderRef =
    typeof body.orderRef === 'string' ? body.orderRef.trim().toUpperCase().slice(0, 24) : '';
  const utr = typeof body.utr === 'string' ? body.utr.trim().toUpperCase().slice(0, 32) : '';
  const supportPhone =
    typeof body.supportPhone === 'string'
      ? body.supportPhone.replace(/[^0-9+]/g, '').slice(0, 16)
      : '';
  const isPdf = Boolean(body.isPdf);
  const pdfLinks = parseDriveLinks(typeof body.pdfUrl === 'string' ? body.pdfUrl : '');
  const parsedItems: Array<{
    title: string;
    isPdf: boolean;
    links: ReturnType<typeof parseDriveLinks>;
  }> = Array.isArray(body.items)
    ? body.items
        .slice(0, 30)
        .map((raw) => {
          const item = (raw && typeof raw === 'object' ? raw : {}) as {
            title?: unknown;
            pdfUrl?: unknown;
            isPdf?: unknown;
          };
          const title = typeof item.title === 'string' ? item.title.trim().slice(0, 140) : '';
          if (!title) return null;
          return {
            title,
            isPdf: Boolean(item.isPdf),
            links: parseDriveLinks(typeof item.pdfUrl === 'string' ? item.pdfUrl : ''),
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x))
    : [];
  const effectiveItems =
    parsedItems.length > 0
      ? parsedItems
      : courseTitle
      ? [{ title: courseTitle, isPdf, links: pdfLinks }]
      : [];
  const hasAnyPdf = effectiveItems.some((item) => Boolean(item.links) || item.isPdf);

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(toEmail)) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ status: 'error', message: 'Valid recipient email is required.' }),
    };
  }

  if (!courseTitle) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ status: 'error', message: 'Product title is required.' }),
    };
  }

  if (!Number.isFinite(amountINR) || amountINR <= 0 || amountINR > 100000) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ status: 'error', message: 'Invalid payment amount.' }),
    };
  }

  if (!/^[A-Z0-9]{6,32}$/.test(utr)) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ status: 'error', message: 'Valid payment UTR is required.' }),
    };
  }

  if (orderRef && !/^FL-[A-Z0-9]{4,16}$/.test(orderRef)) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ status: 'error', message: 'Invalid Order ID format.' }),
    };
  }

  try {
    // Anti-spam check: confirm this payment actually exists in the admin's Gmail inbox
    const paymentConfirmed = await confirmPaymentInGmail({
      gmailUser,
      gmailAppPassword,
      utr,
      orderRef,
      amountINR,
    });

    if (!paymentConfirmed) {
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          status: 'unverified',
          message: 'Payment not confirmed in inbox yet — invoice email skipped.',
        }),
      };
    }

    const dateLabel = new Date().toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    const safeSite = escapeHtml(siteName);
    const safeUser = escapeHtml(userName);
    const safeEmail = escapeHtml(toEmail);
    const safeTitle = escapeHtml(courseTitle);
    const safeOrderId = escapeHtml(orderId || orderRef || utr);
    const safeOrderRef = escapeHtml(orderRef || '—');
    const safeUtr = escapeHtml(utr);
    const safeDate = escapeHtml(`${dateLabel} IST`);
    const safeAmount = escapeHtml(`₹${amountINR}`);
    const safeSupport = escapeHtml(supportPhone);
    const isMulti = effectiveItems.length > 1;
    const productTypeLabel = isMulti
      ? `${effectiveItems.length} Items`
      : effectiveItems[0]?.isPdf
      ? 'PDF / Sample Paper'
      : 'Course / Batch';

    const pdfBlockHtml = isMulti
      ? `
        <div style="margin:0 0 18px;">
          <p style="margin:0 0 10px;font-size:12px;font-weight:700;letter-spacing:0.6px;text-transform:uppercase;color:#92400e;">
            Your Purchased Items (${effectiveItems.length})
          </p>
          ${effectiveItems
            .map(
              (item) => `
            <div style="border:1px solid #e5e7eb;border-radius:12px;padding:12px 14px;margin-bottom:8px;background:#fffdf5;">
              <p style="margin:0;font-size:13px;font-weight:700;color:#111827;">${escapeHtml(item.title)}</p>
              ${
                item.links
                  ? `<div style="margin-top:8px;">
                      <a href="${escapeHtml(item.links.downloadUrl)}" target="_blank" rel="noopener noreferrer"
                         style="display:inline-block;background:#059669;color:#ffffff;text-decoration:none;font-weight:700;font-size:12px;padding:8px 16px;border-radius:8px;margin-right:8px;">
                        &#11015;&#65039; Download PDF
                      </a>
                      <a href="${escapeHtml(item.links.viewUrl)}" target="_blank" rel="noopener noreferrer"
                         style="color:#b45309;font-size:12px;font-weight:600;text-decoration:underline;">
                        ${item.links.isDrive ? 'Open Drive' : 'View Link'}
                      </a>
                    </div>`
                  : `<p style="margin:4px 0 0;font-size:11px;color:#6b7280;">Unlocked in your account</p>`
              }
            </div>`
            )
            .join('')}
        </div>
      `
      : pdfLinks
      ? `
        <div style="margin:24px 0 12px;text-align:center;">
          <a href="${escapeHtml(pdfLinks.downloadUrl)}" target="_blank" rel="noopener noreferrer"
             style="display:inline-block;background:#059669;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:13px 28px;border-radius:12px;">
            &#11015;&#65039; Download PDF Now
          </a>
        </div>
        <div style="text-align:center;margin-bottom:20px;">
          <a href="${escapeHtml(pdfLinks.viewUrl)}" target="_blank" rel="noopener noreferrer"
             style="color:#b45309;font-size:13px;font-weight:600;text-decoration:underline;">
            ${pdfLinks.isDrive ? 'Open in Google Drive' : 'Open PDF Link'}
          </a>
        </div>
      `
      : '';

    const supportBlockHtml = supportPhone
      ? `<p style="margin:12px 0 0;font-size:12px;color:#6b7280;text-align:center;">Need help? Contact support: <strong style="color:#111827;">${safeSupport}</strong></p>`
      : '';

    const htmlBody = `
<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px 12px;background:#fffdf5;font-family:Arial,Helvetica,sans-serif;color:#111827;">
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #fde68a;border-radius:18px;overflow:hidden;">
      <tr>
        <td style="background:#111827;padding:22px 24px;color:#ffffff;">
          <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#fcd34d;">
            ${safeSite} &middot; Payment Invoice
          </p>
          <h1 style="margin:8px 0 0;font-size:22px;font-weight:800;color:#ffffff;">
            Payment Successful &#10004;
          </h1>
          <p style="margin:6px 0 0;font-size:13px;color:#d1d5db;">
            Hi ${safeUser}, thank you for your purchase! Your invoice details are below.
          </p>
        </td>
      </tr>
      <tr>
        <td style="padding:22px 24px;">
          ${pdfBlockHtml}

          <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border:1px solid #f3f4f6;border-radius:12px;overflow:hidden;font-size:13px;">
            <tr style="background:#fefce8;">
              <td style="padding:10px 14px;font-weight:700;color:#92400e;">Item (${productTypeLabel})</td>
              <td style="padding:10px 14px;text-align:right;font-weight:700;color:#111827;">${safeTitle}</td>
            </tr>
            <tr>
              <td style="padding:9px 14px;color:#6b7280;border-top:1px solid #f3f4f6;">Student Name</td>
              <td style="padding:9px 14px;text-align:right;font-weight:600;color:#111827;border-top:1px solid #f3f4f6;">${safeUser}</td>
            </tr>
            <tr>
              <td style="padding:9px 14px;color:#6b7280;border-top:1px solid #f3f4f6;">Email</td>
              <td style="padding:9px 14px;text-align:right;color:#111827;border-top:1px solid #f3f4f6;">${safeEmail}</td>
            </tr>
            <tr>
              <td style="padding:9px 14px;color:#6b7280;border-top:1px solid #f3f4f6;">Order ID</td>
              <td style="padding:9px 14px;text-align:right;font-family:monospace;font-weight:600;color:#111827;border-top:1px solid #f3f4f6;">${safeOrderId}</td>
            </tr>
            <tr>
              <td style="padding:9px 14px;color:#6b7280;border-top:1px solid #f3f4f6;">Reference Code</td>
              <td style="padding:9px 14px;text-align:right;font-family:monospace;color:#111827;border-top:1px solid #f3f4f6;">${safeOrderRef}</td>
            </tr>
            <tr>
              <td style="padding:9px 14px;color:#6b7280;border-top:1px solid #f3f4f6;">UTR / Transaction ID</td>
              <td style="padding:9px 14px;text-align:right;font-family:monospace;font-weight:700;color:#059669;border-top:1px solid #f3f4f6;">${safeUtr}</td>
            </tr>
            <tr>
              <td style="padding:9px 14px;color:#6b7280;border-top:1px solid #f3f4f6;">Date &amp; Time</td>
              <td style="padding:9px 14px;text-align:right;color:#111827;border-top:1px solid #f3f4f6;">${safeDate}</td>
            </tr>
            <tr style="background:#f0fdf4;">
              <td style="padding:12px 14px;font-weight:800;color:#065f46;border-top:1px solid #bbf7d0;">Total Paid</td>
              <td style="padding:12px 14px;text-align:right;font-size:16px;font-weight:800;color:#059669;border-top:1px solid #bbf7d0;">${safeAmount}</td>
            </tr>
          </table>

          <p style="margin:18px 0 0;font-size:12px;color:#6b7280;line-height:1.6;text-align:center;">
            Please keep this email as your official payment receipt. You can also access your purchased ${hasAnyPdf ? 'PDFs' : 'courses'} anytime from <strong>My Profile</strong> on our website.
          </p>
          ${supportBlockHtml}
        </td>
      </tr>
    </table>
  </body>
</html>`.trim();

    const textLines = [
      `${siteName} — Payment Successful & Invoice`,
      ``,
      `Hi ${userName}, thank you for your purchase!`,
      ``,
      `Summary: ${courseTitle}`,
      `Order ID: ${orderId || orderRef || utr}`,
      `Reference: ${orderRef || '—'}`,
      `UTR / Transaction ID: ${utr}`,
      `Amount Paid: ₹${amountINR}`,
      `Date: ${dateLabel} IST`,
    ];
    if (effectiveItems.length > 0) {
      textLines.push(``, `Items:`);
      effectiveItems.forEach((item, idx) => {
        textLines.push(`${idx + 1}. ${item.title}`);
        if (item.links) {
          textLines.push(`   Download PDF: ${item.links.downloadUrl}`);
          textLines.push(`   View Link: ${item.links.viewUrl}`);
        }
      });
    }
    if (supportPhone) {
      textLines.push(``, `Support: ${supportPhone}`);
    }

    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: {
        user: gmailUser,
        pass: gmailAppPassword,
      },
    });

    await transporter.sendMail({
      from: `"${siteName.replace(/["<>]/g, '')}" <${gmailUser}>`,
      to: toEmail,
      subject: `Invoice & ${hasAnyPdf ? 'PDF Download' : 'Access'} — ${courseTitle} (${orderRef || utr})`,
      text: textLines.join('\n'),
      html: htmlBody,
    });

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        status: 'sent',
        message: `Invoice & ${hasAnyPdf ? 'PDF link(s) ' : ''}sent to ${toEmail}`,
      }),
    };
  } catch (err) {
    console.error('Receipt email error:', err instanceof Error ? err.message : 'Unknown error');
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        status: 'error',
        message: 'Could not send receipt email right now. Your purchase is still unlocked.',
      }),
    };
  }
}
