/**
 * BRINC Integrations — form intake endpoint.
 * Receives POSTs from brinc-integration-submission-form.html and appends
 * a row to the "Integrations Tracker" tab, in column order A–P.
 *
 * SETUP: see BRINC_Integrations_Setup_Guide.md (step 2).
 */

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
      SpreadsheetApp.getActiveSpreadsheet()
        .getSheetByName(SHEET_NAME)
        .appendRow(row);
    } finally {
      lock.releaseLock();
    }

    return json_({ result: 'ok' });
  } catch (err) {
    return json_({ result: 'error', message: String(err) });
  }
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
