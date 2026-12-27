import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';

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
    new Set([
      ...configuredList,
      netlifySiteUrl,
      'https://myselfdiyan1-hue.github.io',
      'http://localhost:3000',
      'http://localhost:5173',
    ].filter(Boolean))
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

/**
 * Extracts the currency amount mentioned in a FamPay / UPI credit alert email.
 */
function extractReceivedAmount(haystack: string): number | null {
  const patterns = [
    /(?:received|credited|paid(?:\s+you)?|amount)\D{0,24}(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)/i,
    /(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)/i,
  ];
  for (const re of patterns) {
    const match = haystack.match(re);
    if (match?.[1]) {
      const parsed = Number(match[1].replace(/,/g, ''));
      if (Number.isFinite(parsed) && parsed > 0 && parsed <= 1_000_000) {
        return parsed;
      }
    }
  }
  return null;
}

function looksLikePaymentCreditEmail(subject: string, text: string): boolean {
  const lower = `${subject}\n${text}`.toLowerCase();
  const creditKeywords = [
    'received',
    'credited',
    'paid you',
    'payment',
    'fampay',
    'famapp',
    'upi',
    'utr',
    'rrn',
    'ref',
  ];
  return creditKeywords.some((kw) => lower.includes(kw));
}

/**
 * Extracts a 12-digit UPI UTR / RRN number from FamPay or bank alert emails.
 */
function extractUtrFromEmail(haystack: string): string | null {
  const labeled = haystack.match(
    /(?:utr|rrn|upi\s*ref(?:erence)?(?:\s*no\.?|\s*id)?|ref(?:erence)?\s*(?:no\.?|id|#))\s*[:\-]?\s*([A-Z0-9]{10,22})/i
  );
  if (labeled?.[1]) {
    return labeled[1].toUpperCase();
  }
  const twelveDigit = haystack.match(/\b(\d{12})\b/);
  return twelveDigit?.[1] || null;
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
        message:
          'Auto-verification backend is not configured yet. Set GMAIL_USER and GMAIL_APP_PASSWORD in Netlify Environment Variables.',
      }),
    };
  }

  let body: {
    utr?: unknown;
    orderRef?: unknown;
    amount?: unknown;
    startedAt?: unknown;
    excludeUtrs?: unknown;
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

  const utr = typeof body.utr === 'string' ? body.utr.trim().toUpperCase() : '';
  const orderRef =
    typeof body.orderRef === 'string' ? body.orderRef.trim().toUpperCase() : '';
  const amount = Number(body.amount);
  const startedAtNum = Number(body.startedAt);
  const startedAt =
    Number.isFinite(startedAtNum) && startedAtNum > 0
      ? startedAtNum
      : Date.now() - 15 * 60 * 1000;

  const excludeUtrs = new Set<string>(
    Array.isArray(body.excludeUtrs)
      ? body.excludeUtrs
          .filter((v): v is string => typeof v === 'string')
          .map((v) => v.trim().toUpperCase())
      : []
  );

  const hasUtr = utr.length > 0;
  const hasOrderRef = orderRef.length > 0;

  if (!hasUtr && !hasOrderRef) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({
        status: 'error',
        message: 'Provide either an Order ID (orderRef) or a UTR number.',
      }),
    };
  }

  if (hasUtr && !/^[A-Z0-9]{6,32}$/.test(utr)) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({
        status: 'error',
        message: 'Please enter a valid 6–32 character alphanumeric UTR / reference ID.',
      }),
    };
  }

  if (hasOrderRef && !/^FL-[A-Z0-9]{4,16}$/.test(orderRef)) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({
        status: 'error',
        message: 'Invalid Order ID format.',
      }),
    };
  }

  if (!Number.isFinite(amount) || amount <= 0 || amount > 100000) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({
        status: 'error',
        message: 'Invalid payment amount.',
      }),
    };
  }

  const client = new ImapFlow({
    host: 'imap.gmail.com',
    port: 993,
    secure: true,
    auth: {
      user: gmailUser,
      pass: gmailAppPassword,
    },
    connectionTimeout: 8000,
    greetingTimeout: 6000,
    socketTimeout: 12000,
    logger: false,
  });

  let lock: { release: () => void } | null = null;
  try {
    await client.connect();
    lock = await client.getMailboxLock('INBOX');

    // Narrow search window for auto-polling so IMAP responds fast while tolerating clock skew
    const now = Date.now();
    const lookbackMs = hasUtr
      ? 48 * 60 * 60 * 1000
      : Math.min(24 * 60 * 60 * 1000, Math.max(6 * 60 * 60 * 1000, now - startedAt + 2 * 60 * 60 * 1000));
    const since = new Date(now - lookbackMs);

    const rawUids = await client.search({ since }, { uid: true });
    const uids = Array.isArray(rawUids) ? rawUids : [];
    const maxScan = hasUtr ? 40 : 25;
    const recentUids = uids.slice(-maxScan);

    if (recentUids.length === 0) {
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          status: 'pending',
          orderRef: hasOrderRef ? orderRef : undefined,
          utr: hasUtr ? utr : undefined,
          message: hasUtr
            ? 'Payment email not received yet. Saved as pending for quick admin approval or retry shortly.'
            : 'Waiting for payment email…',
        }),
      };
    }

    // Stage 1: Fetch lightweight envelope metadata for all recent UIDs in ONE fast round trip
    const paymentHintRe =
      /fam|upi|paid|receiv|credit|payment|inr|rs\.?|₹|utr|rrn|paytm|phonepe|gpay|google\s*pay|bhim|bank|alert|transaction/i;

    interface MetaCandidate {
      uid: number;
      dateMs: number;
      likelyPayment: boolean;
      size: number;
    }
    const metas: MetaCandidate[] = [];
    for await (const item of client.fetch(
      recentUids.join(','),
      { envelope: true, internalDate: true, size: true },
      { uid: true }
    )) {
      const subject = item.envelope?.subject || '';
      const fromText = (item.envelope?.from || [])
        .map((a) => `${a.name || ''} ${a.address || ''}`)
        .join(' ');
      const dateMs =
        item.internalDate instanceof Date
          ? item.internalDate.getTime()
          : item.envelope?.date instanceof Date
          ? item.envelope.date.getTime()
          : 0;
      const size = typeof item.size === 'number' ? item.size : 0;
      const likelyPayment = paymentHintRe.test(`${subject} ${fromText}`);
      metas.push({ uid: item.uid, dateMs, likelyPayment, size });
    }

    // Prioritize payment-looking emails newest-first; for auto-poll skip old/huge unrelated newsletters
    const freshThreshold = startedAt - 5 * 60 * 1000;
    const candidates = metas
      .filter((m) => {
        if (m.size > 350_000) return false;
        if (hasUtr) return true;
        return m.likelyPayment || m.dateMs === 0 || m.dateMs >= freshThreshold;
      })
      .sort((a, b) => {
        if (a.likelyPayment !== b.likelyPayment) return a.likelyPayment ? -1 : 1;
        return b.dateMs - a.dateMs || b.uid - a.uid;
      });

    // Two-pass check when polling by orderRef so an exact Order ID match always wins over amount-only
    let fallbackFreshMatch: { extractedUtr: string; emailDateMs: number } | null = null;
    let mismatchAlert: {
      receivedAmount: number;
      extractedUtr: string | null;
      matchBy: 'utr' | 'order_ref';
    } | null = null;

    for (const meta of candidates) {
      const msg = await client.fetchOne(
        String(meta.uid),
        { source: true, internalDate: true },
        { uid: true }
      );
      if (!msg || !msg.source) continue;

      const parsed = await simpleParser(msg.source);
      const subject = parsed.subject || '';
      const plainText = parsed.text || '';
      const htmlText =
        typeof parsed.html === 'string'
          ? parsed.html
              .replace(/<style[\s\S]*?<\/style>/gi, ' ')
              .replace(/<script[\s\S]*?<\/script>/gi, ' ')
              .replace(/<[^>]+>/g, ' ')
              .replace(/&nbsp;|&#160;/gi, ' ')
              .replace(/\s+/g, ' ')
          : '';
      const textBody = plainText.length >= 20 ? `${plainText}\n${htmlText}` : htmlText || plainText;
      const combined = `${subject}\n${textBody}`;
      const combinedUpper = combined.toUpperCase();

      const emailDateMs =
        parsed.date?.getTime() ||
        (msg.internalDate instanceof Date ? msg.internalDate.getTime() : meta.dateMs);

      const exactAmount = amountMatches(combined, amount);

      // Mode 1: Explicit manual UTR match (exact UTR + exact amount)
      if (hasUtr) {
        if (combinedUpper.includes(utr)) {
          const extractedUtr = extractUtrFromEmail(combined) || utr;
          if (exactAmount) {
            return {
              statusCode: 200,
              headers,
              body: JSON.stringify({
                status: 'verified',
                matchType: 'utr',
                utr,
                extractedUtr,
                matchedAmount: amount,
                message: 'Payment verified in Gmail inbox using UTR! Unlocking now.',
              }),
            };
          }
          const receivedAmount = extractReceivedAmount(combined);
          if (receivedAmount !== null && !mismatchAlert) {
            mismatchAlert = { receivedAmount, extractedUtr, matchBy: 'utr' };
          }
        }
        continue;
      }

      // Mode 2: Automatic Order ID / FamPay email match (no manual UTR typing needed)
      if (!looksLikePaymentCreditEmail(subject, textBody)) continue;

      const extractedUtr = extractUtrFromEmail(combined);
      if (extractedUtr && excludeUtrs.has(extractedUtr)) continue;

      // Exact Order ID note inside email
      if (hasOrderRef && combinedUpper.includes(orderRef)) {
        if (exactAmount) {
          return {
            statusCode: 200,
            headers,
            body: JSON.stringify({
              status: 'verified',
              matchType: 'order_ref',
              orderRef,
              extractedUtr: extractedUtr || orderRef,
              matchedAmount: amount,
              message: `Payment matched Order ${orderRef}! Auto-unlocking now.`,
            }),
          };
        }
        const receivedAmount = extractReceivedAmount(combined);
        if (receivedAmount !== null && !mismatchAlert) {
          mismatchAlert = { receivedAmount, extractedUtr, matchBy: 'order_ref' };
        }
        continue;
      }

      if (!exactAmount) continue;

      // Secondary auto match: fresh FamPay/UPI email received AFTER checkout started with exact amount + UTR
      if (
        !fallbackFreshMatch &&
        extractedUtr &&
        emailDateMs > 0 &&
        emailDateMs >= startedAt - 60_000
      ) {
        fallbackFreshMatch = { extractedUtr, emailDateMs };
      }
    }

    if (mismatchAlert) {
      const isUnderpaid = mismatchAlert.receivedAmount < amount;
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          status: 'amount_mismatch',
          matchBy: mismatchAlert.matchBy,
          orderRef: hasOrderRef ? orderRef : undefined,
          utr: hasUtr ? utr : undefined,
          extractedUtr: mismatchAlert.extractedUtr || undefined,
          expectedAmount: amount,
          receivedAmount: mismatchAlert.receivedAmount,
          message: isUnderpaid
            ? `Amount mismatch alert: Received ₹${mismatchAlert.receivedAmount}, but expected ₹${amount}. Payment cannot be unlocked.`
            : `Amount mismatch alert: Received ₹${mismatchAlert.receivedAmount} instead of ₹${amount}. Please contact admin for adjustment.`,
        }),
      };
    }

    if (!hasUtr && fallbackFreshMatch) {
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          status: 'verified',
          matchType: 'amount_time',
          orderRef,
          extractedUtr: fallbackFreshMatch.extractedUtr,
          matchedAmount: amount,
          message: `Payment detected (UTR: ${fallbackFreshMatch.extractedUtr})! Unlocking now.`,
        }),
      };
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        status: 'pending',
        orderRef: hasOrderRef ? orderRef : undefined,
        utr: hasUtr ? utr : undefined,
        message: hasUtr
          ? 'Payment email not received yet. Saved as pending for quick admin approval or retry shortly.'
          : 'Waiting for FamPay/UPI payment email…',
      }),
    };
  } catch (err) {
    const e = err as {
      message?: unknown;
      responseText?: unknown;
      responseStatus?: unknown;
      executedCommand?: unknown;
      code?: unknown;
    } | null;
    const rawMsg = err instanceof Error ? err.message : String(err || 'Unknown');
    const respText = typeof e?.responseText === 'string' ? e.responseText.trim() : '';
    const respStatus = typeof e?.responseStatus === 'string' ? e.responseStatus.trim() : '';
    const execCmd = typeof e?.executedCommand === 'string' ? e.executedCommand.trim() : '';
    const errCode = typeof e?.code === 'string' ? e.code.trim() : '';
    const diag = `${rawMsg} ${respText} ${errCode}`.toLowerCase();
    console.error('Payment verification error:', rawMsg, errCode, respStatus, execCmd, respText);

    let friendlyMessage =
      'Could not check Gmail inbox right now. Try entering UTR manually or submit for admin approval.';
    if (
      diag.includes('authenticationfailed') ||
      diag.includes('invalid credentials') ||
      diag.includes('application-specific password') ||
      diag.includes('noauth') ||
      errCode === 'EAUTH'
    ) {
      friendlyMessage =
        'Gmail login failed — verify GMAIL_USER and 16-letter GMAIL_APP_PASSWORD (no spaces) in Netlify.';
    } else if (diag.includes('imap') && (diag.includes('disabled') || diag.includes('not enabled'))) {
      friendlyMessage =
        'IMAP is disabled on this Gmail account — turn on IMAP in Gmail Settings → Forwarding and POP/IMAP.';
    } else if (respText) {
      const safeDetail = respText
        .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
        .slice(0, 120);
      friendlyMessage = `Gmail rejected request (${safeDetail}).`;
    } else if (errCode) {
      friendlyMessage = `Gmail check error (${errCode}). Check Netlify Function logs.`;
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        status: 'error',
        errorCode: errCode || (diag.includes('authenticationfailed') ? 'EAUTH' : 'IMAP_ERROR'),
        message: friendlyMessage,
      }),
    };
  } finally {
    if (lock) {
      try {
        lock.release();
      } catch {
        // ignore unlock failure
      }
    }
    try {
      await client.logout();
    } catch {
      // ignore logout failure
    }
  }
}
