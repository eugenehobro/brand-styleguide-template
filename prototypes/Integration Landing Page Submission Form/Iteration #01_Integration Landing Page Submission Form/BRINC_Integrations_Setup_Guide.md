# BRINC Integrations — Partner Intake Setup Guide

How the pieces fit:

```
Partner fills HTML form
        │ POST
        ▼
Google Apps Script (free)  ──►  appends row to Google Sheet tracker
        │                               │
        │ (confirmation email)          ▼
        ▼                       Zapier: "New Spreadsheet Row" trigger (standard, non-premium)
   Partner's inbox                      │
                                        ▼
                        ClickUp task in "Integrations Page – Partner Submissions"
```

One submission = one sheet row = one ClickUp ticket = one confirmation email to the partner. The sheet stays your source of truth for status (Requested → Reviewed → Approved → Live).

---

## Step 1 — The tracker sheet is already wired up

This copy of the script points at the live tracker directly:
[BRINC_Integrations_Tracker](https://docs.google.com/spreadsheets/d/1pN-MHRGzCYfV39k6ooABCz7I-rZSWckvuqMX4u0QlUE/edit) — tab **Integrations Tracker** (confirmed to match the `SHEET_NAME` constant in the script).

If you ever need to point this at a different spreadsheet, update `SPREADSHEET_ID` at the top of `apps-script-Code.gs`.

## Step 2 — Deploy the Apps Script endpoint (5 min)

1. Open the tracker sheet → **Extensions → Apps Script**.
2. Delete the placeholder code and paste in the contents of `apps-script-Code.gs`. Save.
3. **Deploy → New deployment → ⚙️ Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone** (required so partners can submit without a Google login)
4. Authorize when prompted — the script now also needs permission to send email on your behalf (for the confirmation message), so you'll see an extra Gmail/MailApp scope in the consent screen. This is expected.
5. Copy the **Web app URL** (ends in `/exec`).
6. Sanity check: paste that URL into a browser — you should see `{"result":"ok","message":"BRINC integration intake endpoint is live."}`.

> If you later edit the script, use **Deploy → Manage deployments → Edit → New version** — creating a brand-new deployment changes the URL.

## Step 3 — Connect the form (1 min)

1. Open `brinc-integration-submission-form.html` in a text editor.
2. Find `const SCRIPT_URL = "PASTE_YOUR_APPS_SCRIPT_WEB_APP_URL_HERE"` near the bottom and paste in your `/exec` URL.
3. Host the file anywhere static — GitHub Pages (same repo as the landing page mockup works), Netlify, or your site's CMS. Host `example-integration-page.html` alongside it (the "See an example integration page" button links to it directly).
4. Test a submission — a new row should appear at the bottom of the tracker within seconds, with Status = Requested and today's date, and the email address you tested with should receive the confirmation message within a minute or two.

## Step 4 — Zapier: Sheet row → ClickUp task (10 min)

The ClickUp side is already created for you:

- **List:** [Integrations Page – Partner Submissions](https://app.clickup.com/9011659770/v/l/li/901114228151) (Marketing Team → Projects)
- **Sample task** showing the target format: https://app.clickup.com/t/868kh7124

Zap configuration:

1. **Trigger:** Google Sheets → *New Spreadsheet Row* (standard app — no premium plan needed). Select the tracker spreadsheet and the **Integrations Tracker** worksheet.
2. **Action:** ClickUp → *Create Task*.
   - Workspace/Space/Folder/List: Marketing Team → Projects → **Integrations Page – Partner Submissions**
   - **Task name:** `{{Integration Name}} – Integration Submission`
   - **Description** (paste, then insert the matching sheet fields):

     ```
     Partner company: {{Partner Company}}
     Contact: {{Partner Contact Name}} — {{Partner Contact Email}}

     Category: {{Category}}
     Industry tags: {{Industry Tags}}
     Show "New" badge: {{New Badge}}

     --- LISTING PAGE ---
     Short description: {{Listing Page Short Description}}

     --- FULL PAGE ---
     Tagline: {{Full Page Tagline}}
     Description:
     {{Full Page Description}}

     --- ASSETS ---
     Logo: {{Logo File Link}}
     Media ({{Media Type}}): {{Media Link}}

     Partner notes: {{Internal Notes}}
     Submitted: {{Date Submitted}}
     ```
3. Test the Zap using one of the sample rows, then turn it on.

**One manual ClickUp step (30 sec):** the ClickUp API can't set custom statuses, so open the list → **⋯ → List settings → Statuses → Custom** and set: `REQUESTED`, `REVIEWED`, `APPROVED` (+ done status `LIVE`). New Zap-created tasks will then land in Requested.

## Step 5 — Review workflow

1. Partner submits → row appears (Status = Requested) → ClickUp task created → partner gets the confirmation email.
2. Marketing reviews copy/assets, updates the ClickUp task status as work progresses.
3. Keep the **sheet's Status column** updated too — it drives the Lists-tab summary and is what the web team builds pages from.
4. When a page ships, set Status = Live in both places.

> Want the sheet and ClickUp statuses to sync automatically? That's a second Zap (ClickUp "Task status changed" → Sheets "Update row") — possible later, but manual is fine at this volume.

---

## What's different in this copy

- **Category dropdown:** added **Mapping**.
- **Industries served:** added **SAR** and **Other** (now: Law Enforcement, Fire, EMS, SAR, Other).
- **"See an example integration page" button** in the hero, linking to `example-integration-page.html` — a real individual integration page (Airdata) bundled in this folder so partners can see what a finished page looks like before they fill in the copy fields. Swap this link for the real hosted URL once individual integration pages are live on the site.
- **Confirmation email:** `apps-script-Code.gs` now emails the partner immediately after a successful submission — a short "we've got it, we'll be in touch" note sent via `MailApp`. It's sent after the sheet row is saved and wrapped so an email hiccup never blocks or errors the submission itself.
- **Spreadsheet target:** the script now opens the tracker by its ID (`SpreadsheetApp.openById`) instead of relying on being bound to the active sheet — makes it safe to run as a standalone script if needed.

## Notes & gotchas

- **Spam:** the form has a hidden honeypot field; bots that fill it are silently dropped. If spam becomes a problem, add a shared secret: hardcode a token in the form JS and check it in `doPost`.
- **Column order matters:** the Apps Script writes columns A–P in fixed order. Add any new columns to the **right** of column P, or update the script's `row` array to match.
- **Logos/media:** partners submit links (Drive/Dropbox/YouTube). Ask for SVG or transparent hi-res PNG logos; the form hint already says this.
- **Email sending quota:** `MailApp.sendEmail` runs under the deploying account's daily Gmail quota (100/day on a standard Workspace account, higher on paid tiers) — fine at partner-submission volume, but worth knowing if this account also sends other automated mail.
- **Why not ClickUp Forms / premium webhooks:** ClickUp native forms need a paid tier, and Zapier's "Webhooks by Zapier" is a premium app. This route uses only free Apps Script + a standard Zapier trigger.
