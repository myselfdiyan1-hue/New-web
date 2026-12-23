/**
 * FamPay / UPI Auto-Payment Verifier — Google Apps Script (FREE, Zero App Password)
 *
 * SETUP (3 minutes on phone or PC):
 * 1. Sign in to the Gmail account that receives FamPay payment alerts.
 * 2. Open https://script.google.com  ->  New project.
 * 3. Delete any default code, paste this ENTIRE file, and click Save.
 * 4. Click Deploy -> New deployment -> Gear icon -> Web app:
 *      - Execute as: Me
 *      - Who has access: Anyone
 * 5. Click Deploy -> Authorize access -> Advanced -> Go to project (unsafe) -> Allow.
 * 6. Copy the generated Web App URL (ends with /exec) and paste it into:
 *      Admin Panel -> Payments & QR -> Verify Endpoint URL -> Save.
 */

function doGet() {
  return jsonResponse({
    status: 'ok',
    message: 'Payment verifier is live. Send a POST request from checkout.',
  });
}

function doPost(e) {
  try {
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var body = JSON.parse(raw);

    var utr = typeof body.utr === 'string' ? body.utr.trim().toUpperCase() : '';
    var orderRef = typeof body.orderRef === 'string' ? body.orderRef.trim().toUpperCase() : '';
    var amount = Number(body.amount);
    var startedAtNum = Number(body.startedAt);
    var startedAt =
      isFinite(startedAtNum) && startedAtNum > 0
        ? startedAtNum
        : Date.now() - 15 * 60 * 1000;

    var excludeSet = {};
    if (Array.isArray(body.excludeUtrs)) {
      for (var x = 0; x < body.excludeUtrs.length; x++) {
        if (typeof body.excludeUtrs[x] === 'string') {
          excludeSet[body.excludeUtrs[x].trim().toUpperCase()] = true;
        }
      }
    }

    var hasUtr = utr.length > 0;
    var hasOrderRef = orderRef.length > 0;

    if (!hasUtr && !hasOrderRef) {
      return jsonResponse({
        status: 'error',
        message: 'Provide either an Order ID (orderRef) or a UTR number.',
      });
    }

    if (hasUtr && !/^[A-Z0-9]{6,32}$/.test(utr)) {
      return jsonResponse({
        status: 'error',
        message: 'Please enter a valid 6-32 character alphanumeric UTR / reference ID.',
      });
    }

    if (hasOrderRef && !/^FL-[A-Z0-9]{4,16}$/.test(orderRef)) {
      return jsonResponse({
        status: 'error',
        message: 'Invalid Order ID format.',
      });
    }

    if (!isFinite(amount) || amount <= 0 || amount > 100000) {
      return jsonResponse({
        status: 'error',
        message: 'Invalid payment amount.',
      });
    }

    // Search last 2 days of inbox emails (zero password / zero IMAP needed)
    var threads = GmailApp.search('newer_than:2d in:anywhere', 0, 40);
    var fallbackFreshMatch = null;
    var mismatchAlert = null;

    for (var i = 0; i < threads.length; i++) {
      var messages = threads[i].getMessages();
      for (var j = messages.length - 1; j >= 0; j--) {
        var msg = messages[j];
        var emailDateMs = msg.getDate().getTime();
        var subject = msg.getSubject() || '';
        var plainBody = msg.getPlainBody() || '';
        var htmlBody = stripHtml(msg.getBody() || '');
        var textBody = plainBody.length >= 20 ? plainBody + '\n' + htmlBody : htmlBody || plainBody;
        var combined = subject + '\n' + textBody;
        var combinedUpper = combined.toUpperCase();

        var exactAmount = amountMatches(combined, amount);

        // Mode 1: Explicit manual UTR verification
        if (hasUtr) {
          if (combinedUpper.indexOf(utr) !== -1) {
            var manualExtractedUtr = extractUtrFromEmail(combined) || utr;
            if (exactAmount) {
              return jsonResponse({
                status: 'verified',
                matchType: 'utr',
                utr: utr,
                extractedUtr: manualExtractedUtr,
                matchedAmount: amount,
                message: 'Payment verified in Gmail inbox using UTR! Unlocking now.',
              });
            }
            var manualReceived = extractReceivedAmount(combined);
            if (manualReceived !== null && !mismatchAlert) {
              mismatchAlert = {
                receivedAmount: manualReceived,
                extractedUtr: manualExtractedUtr,
                matchBy: 'utr',
              };
            }
          }
          continue;
        }

        // Mode 2: Automatic Order ID / FamPay email match
        if (!looksLikePaymentCreditEmail(subject, textBody)) continue;

        var extractedUtr = extractUtrFromEmail(combined);
        if (extractedUtr && excludeSet[extractedUtr]) continue;

        // Priority 1: Exact Order ID note inside email
        if (hasOrderRef && combinedUpper.indexOf(orderRef) !== -1) {
          if (exactAmount) {
            return jsonResponse({
              status: 'verified',
              matchType: 'order_ref',
              orderRef: orderRef,
              extractedUtr: extractedUtr || orderRef,
              matchedAmount: amount,
              message: 'Payment matched Order ' + orderRef + '! Auto-unlocking now.',
            });
          }
          var refReceived = extractReceivedAmount(combined);
          if (refReceived !== null && !mismatchAlert) {
            mismatchAlert = {
              receivedAmount: refReceived,
              extractedUtr: extractedUtr,
              matchBy: 'order_ref',
            };
          }
          continue;
        }

        if (!exactAmount) continue;

        // Priority 2: Fresh FamPay/UPI email received after checkout opened + exact amount + UTR
        if (
          !fallbackFreshMatch &&
          extractedUtr &&
          emailDateMs >= startedAt - 60000
        ) {
          fallbackFreshMatch = {
            extractedUtr: extractedUtr,
            emailDateMs: emailDateMs,
          };
        }
      }
    }

    if (mismatchAlert) {
      var isUnderpaid = mismatchAlert.receivedAmount < amount;
      return jsonResponse({
        status: 'amount_mismatch',
        matchBy: mismatchAlert.matchBy,
        orderRef: hasOrderRef ? orderRef : undefined,
        utr: hasUtr ? utr : undefined,
        extractedUtr: mismatchAlert.extractedUtr || undefined,
        expectedAmount: amount,
        receivedAmount: mismatchAlert.receivedAmount,
        message: isUnderpaid
          ? 'Amount mismatch alert: Received ₹' +
            mismatchAlert.receivedAmount +
            ', but expected ₹' +
            amount +
            '. Payment cannot be unlocked.'
          : 'Amount mismatch alert: Received ₹' +
            mismatchAlert.receivedAmount +
            ' instead of ₹' +
            amount +
            '. Please contact admin for adjustment.',
      });
    }

    if (!hasUtr && fallbackFreshMatch) {
      return jsonResponse({
        status: 'verified',
        matchType: 'amount_time',
        orderRef: orderRef,
        extractedUtr: fallbackFreshMatch.extractedUtr,
        matchedAmount: amount,
        message: 'Payment detected (UTR: ' + fallbackFreshMatch.extractedUtr + ')! Unlocking now.',
      });
    }

    return jsonResponse({
      status: 'pending',
      orderRef: hasOrderRef ? orderRef : undefined,
      utr: hasUtr ? utr : undefined,
      message: hasUtr
        ? 'Payment email not received yet. Saved as pending for quick admin approval or retry shortly.'
        : 'Waiting for FamPay/UPI payment email…',
    });
  } catch (err) {
    return jsonResponse({
      status: 'error',
      message: 'Could not check Gmail right now. Please try again shortly or submit UTR manually.',
    });
  }
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function stripHtml(html) {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/\s+/g, ' ');
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function amountMatches(haystack, expectedAmount) {
  var rounded = Math.round(expectedAmount);
  var formattedTwoDec = expectedAmount.toFixed(2);
  var patterns = [
    new RegExp('(?:₹|rs\\.?|inr)\\s*' + escapeRegExp(formattedTwoDec) + '(?:\\b|[^0-9])', 'i'),
    new RegExp('(?:₹|rs\\.?|inr)\\s*' + rounded + '(?:\\.0{1,2})?(?:\\b|[^0-9])', 'i'),
    new RegExp('\\b' + rounded + '(?:\\.00)?\\b'),
  ];
  for (var i = 0; i < patterns.length; i++) {
    if (patterns[i].test(haystack)) return true;
  }
  return false;
}

function extractReceivedAmount(haystack) {
  var patterns = [
    /(?:received|credited|paid(?:\s+you)?|amount)\D{0,24}(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)/i,
    /(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)/i,
  ];
  for (var i = 0; i < patterns.length; i++) {
    var match = haystack.match(patterns[i]);
    if (match && match[1]) {
      var parsed = Number(match[1].replace(/,/g, ''));
      if (isFinite(parsed) && parsed > 0 && parsed <= 1000000) {
        return parsed;
      }
    }
  }
  return null;
}

function looksLikePaymentCreditEmail(subject, text) {
  var lower = (subject + '\n' + text).toLowerCase();
  var keywords = ['received', 'credited', 'paid you', 'payment', 'fampay', 'famapp', 'upi', 'utr', 'rrn', 'ref'];
  for (var i = 0; i < keywords.length; i++) {
    if (lower.indexOf(keywords[i]) !== -1) return true;
  }
  return false;
}

function extractUtrFromEmail(haystack) {
  var labeled = haystack.match(
    /(?:utr|rrn|upi\s*ref(?:erence)?(?:\s*no\.?|\s*id)?|ref(?:erence)?\s*(?:no\.?|id|#))\s*[:\-]?\s*([A-Z0-9]{10,22})/i
  );
  if (labeled && labeled[1]) {
    return labeled[1].toUpperCase();
  }
  var twelveDigit = haystack.match(/\b(\d{12})\b/);
  return twelveDigit && twelveDigit[1] ? twelveDigit[1] : null;
}
