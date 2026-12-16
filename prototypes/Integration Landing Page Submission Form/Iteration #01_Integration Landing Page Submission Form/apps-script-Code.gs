/**
 * BRINC Integrations — form intake endpoint.
 * Receives POSTs from brinc-integration-submission-form.html, appends
 * a row to the "Integrations Tracker" tab (columns A–P), and sends the
 * partner a short confirmation email.
 *
 * SETUP: see BRINC_Integrations_Setup_Guide.md (step 2).
 */

const SPREADSHEET_ID = '1pN-MHRGzCYfV39k6ooABCz7I-rZSWckvuqMX4u0QlUE';
const SHEET_NAME = 'Integrations Tracker';

function doPost(e) {
  try {
    const p = e.parameter;

    // Honeypot: real users never fill this hidden field.
    if (p.website) return json_({ result: 'ok' });

    // Minimal server-side validation
    if (!p.integrationName || !p.contactEmail || !p.shortDesc) {
      return json_({ result: 'error', message: 'Missing required fields' });
    }

    const clean = (v, max) => String(v || '').trim().substring(0, max || 5000);
    const today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');

    const row = [
      clean(p.integrationName, 100),          // A Integration Name
      clean(p.partnerCompany, 100),           // B Partner Company
      clean(p.contactName, 100),              // C Partner Contact Name
      clean(p.contactEmail, 150),             // D Partner Contact Email
      clean(p.category, 50),                  // E Category
      clean(p.tags, 100),                     // F Industry Tags
      clean(p.newBadge, 5) || 'No',           // G New Badge
      'Requested',                            // H Status (always starts here)
      clean(p.shortDesc, 300),                // I Listing Page Short Description
      clean(p.tagline, 200),                  // J Full Page Tagline
      clean(p.fullDesc, 5000),                // K Full Page Description
      clean(p.mediaType, 20),                 // L Media Type
      clean(p.mediaLink, 500),                // M Media Link
      clean(p.logoLink, 500),                 // N Logo File Link
      today,                                  // O Date Submitted
      clean(p.notes, 1500)                    // P Internal Notes (partner's extra notes)
    ];

    const lock = LockService.getScriptLock();
    lock.waitLock(10000); // avoid interleaved writes on simultaneous submissions
    try {
      SpreadsheetApp.openById(SPREADSHEET_ID)
        .getSheetByName(SHEET_NAME)
        .appendRow(row);
    } finally {
      lock.releaseLock();
    }

    // Confirmation email — best-effort, never blocks the submission itself.
    try {
      sendConfirmationEmail_(clean(p.contactName, 100), clean(p.contactEmail, 150), clean(p.integrationName, 100));
    } catch (mailErr) {
      // Row is already saved; a mail hiccup shouldn't surface as a form error.
    }

    return json_({ result: 'ok' });
  } catch (err) {
    return json_({ result: 'error', message: String(err) });
  }
}

function sendConfirmationEmail_(contactName, contactEmail, integrationName) {
  if (!contactEmail) return;

  const firstName = (contactName || '').split(' ')[0] || 'there';
  const subject = `We've received your ${integrationName} submission — BRINC Integrations`;
  const body =
`Hi ${firstName},

Thanks for submitting ${integrationName} for the BRINC Integrations page. Our team reviews every submission for content and fit, and someone from BRINC will reach out to you at this email shortly with next steps or any follow-up questions.

Nothing goes live until you've had a chance to review and approve the final page.

If anything changes on your end in the meantime, just reply to this email or reach us directly at integrations@brinc.ai.

Best,
The BRINC Integrations Team`;

  MailApp.sendEmail(contactEmail, subject, body);
}

// Health check: open the web app URL in a browser to confirm deployment.
function doGet() {
  return json_({ result: 'ok', message: 'BRINC integration intake endpoint is live.' });
}

function json_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
