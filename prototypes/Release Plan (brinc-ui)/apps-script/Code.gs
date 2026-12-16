/** @OnlyCurrentDoc */
/**
 * BRINC Release Plan: shared storage.
 *
 * Paste this whole file into the Google Sheet's Extensions > Apps Script editor,
 * then Deploy > New deployment > Web app, Execute as "Me", Who has access "Anyone".
 *
 * The upload password is NOT in this file. Set it once in the Apps Script editor:
 * Project Settings (gear icon) > Script Properties > Add script property,
 * Property: UPLOAD_PASSWORD, Value: the password. It is checked here, on Google's
 * side, so nobody can read it from the page or from this code. Until it is set,
 * every upload is refused.
 *
 * Tabs it creates in the sheet:
 *   Log   - one row per change: time, who, task, what changed (readable history)
 *   Data  - the plan's saved state as JSON (do not edit by hand)
 */
const LOG_RETURN = 1000;   // how many latest log rows the page can show
const CHUNK = 40000;       // a Sheets cell holds 50,000 characters

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.log) return json_({ ok: true, log: readLog_() });
  const rev = rev_();
  if (p.since && Number(p.since) === rev) return json_({ ok: true, unchanged: true, rev: rev });
  return json_(state_());
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    return json_(handle_(body));
  } catch (err) {
    return json_({ ok: false, error: String((err && err.message) || err) });
  } finally {
    lock.releaseLock();
  }
}

function passwordOk_(pw) {
  const real = PropertiesService.getScriptProperties().getProperty('UPLOAD_PASSWORD');
  return !!real && pw === real;
}

function handle_(b) {
  const user = clean_(b.user, 60) || 'Someone';
  switch (b.op) {
    case 'auth':
      return { ok: passwordOk_(b.password) };

    case 'fields': {
      // One task's changed properties: { key, fields: { status: {...}, sources: [...] } }
      const key = clean_(b.key, 200);
      if (!key || !b.fields || typeof b.fields !== 'object') return { ok: false, error: 'bad request' };
      const edits = readBlob_('edits') || {};
      edits[key] = edits[key] || {};
      Object.keys(b.fields).forEach(function (f) { edits[key][f] = b.fields[f]; });
      writeBlob_('edits', edits);
      break;
    }

    case 'check': {
      const list = readBlob_('checklist') || {};
      list[clean_(b.id, 100)] = !!b.on;
      writeBlob_('checklist', list);
      break;
    }

    case 'dataset': {
      // A ClickUp upload, a column-matching change, or a reset to the built-in export.
      if (!passwordOk_(b.password)) return { ok: false, error: 'wrong-password' };
      writeBlob_('dataset', b.dataset || null);
      break;
    }

    default:
      return { ok: false, error: 'unknown op' };
  }
  if (b.log) appendLog_(user, clean_(b.task, 300), clean_(b.log, 500));
  bumpRev_();
  return state_();
}

/* ---------- state ---------- */
function state_() {
  return {
    ok: true,
    rev: rev_(),
    edits: readBlob_('edits') || {},
    checklist: readBlob_('checklist') || {},
    dataset: readBlob_('dataset')
  };
}
function rev_() { return Number(PropertiesService.getScriptProperties().getProperty('rev') || 0); }
function bumpRev_() { PropertiesService.getScriptProperties().setProperty('rev', String(rev_() + 1)); }

/* ---------- JSON stored across cells ---------- */
function dataSheet_() { return sheet_('Data', ['name', 'part', 'chunk']); }
function readBlob_(name) {
  const sh = dataSheet_();
  const rows = sh.getDataRange().getValues().slice(1)
    .filter(function (r) { return r[0] === name; })
    .sort(function (a, b) { return a[1] - b[1]; });
  if (!rows.length) return null;
  try { return JSON.parse(rows.map(function (r) { return r[2]; }).join('')); } catch (err) { return null; }
}
function writeBlob_(name, obj) {
  const sh = dataSheet_();
  const all = sh.getDataRange().getValues();
  for (let i = all.length - 1; i >= 1; i--) if (all[i][0] === name) sh.deleteRow(i + 1);
  if (obj == null) return;
  const s = JSON.stringify(obj);
  const rows = [];
  // The leading apostrophe keeps Sheets from reading a chunk as a formula; it is not stored.
  for (let i = 0; i < s.length; i += CHUNK) rows.push([name, i / CHUNK, "'" + s.slice(i, i + CHUNK)]);
  sh.getRange(sh.getLastRow() + 1, 1, rows.length, 3).setValues(rows);
}

/* ---------- log ---------- */
function logSheet_() { return sheet_('Log', ['Time', 'Who', 'Task', 'Change']); }
function appendLog_(user, task, text) {
  logSheet_().appendRow([new Date(), "'" + user, "'" + (task || ''), "'" + text]);
}
function readLog_() {
  const sh = logSheet_();
  const last = sh.getLastRow();
  if (last < 2) return [];
  const n = Math.min(LOG_RETURN, last - 1);
  return sh.getRange(last - n + 1, 1, n, 4).getValues().reverse().map(function (r) {
    return { at: r[0] instanceof Date ? r[0].getTime() : Date.parse(r[0]) || 0, user: String(r[1]), task: String(r[2]), text: String(r[3]) };
  });
}

/* ---------- helpers ---------- */
function sheet_(name, headers) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(headers); sh.setFrozenRows(1); }
  return sh;
}
function clean_(v, max) { return String(v == null ? '' : v).slice(0, max); }
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
