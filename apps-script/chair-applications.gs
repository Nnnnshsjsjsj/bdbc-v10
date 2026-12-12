/**
 * BDBC 2027 — Chair applications.
 *
 * Lives inside the "BDBC 2027 — Chair Applications" Google Sheet
 * (Extensions → Apps Script). The website's /chairs form posts here and every
 * application becomes one row in the "Applications" tab.
 *
 * Set-up, once:
 *   1. Paste this file into the Sheet's Apps Script editor and save.
 *   2. Run setup() once (it builds the tabs, headers and the Overview).
 *   3. Deploy → New deployment → Web app → Execute as: Me, Who has access: Anyone.
 *   4. Put the /exec URL into the site as VITE_CHAIR_ENDPOINT and rebuild.
 *
 * @OnlyCurrentDoc  (the script may only touch the Sheet it lives in)
 *
 * This script is separate from the delegate-application script on purpose:
 * nothing here can touch delegate rows or payment emails.
 */

var SHEET = 'Applications';
var OVERVIEW = 'Overview';

// [column header, field sent by the website]
var COLUMNS = [
  ['Received', '_received'],
  ['Status', '_status'],
  ['Score (1–10)', '_blank'],
  ['Reviewer notes', '_blank'],
  ['Assigned committee', '_blank'],
  ['Full name', 'fullName'],
  ['Email', 'email'],
  ['Phone', 'phone'],
  ['Date of birth', 'dateOfBirth'],
  ['Country and city', 'countryCity'],
  ['Stage', 'education'],
  ['Institution', 'institution'],
  ['Times chaired', 'timesChaired'],
  ['Conferences as delegate', 'delegateConfs'],
  ['MUN experience', 'chairExperience'],
  ['Business / leadership experience', 'otherExperience'],
  ['1st choice', 'committee1'],
  ['2nd choice', 'committee2'],
  ['Open to another committee', 'flexible'],
  ['All three days in person', 'attend'],
  ['Why chair', 'motivation'],
  ['Why chair (words)', '_w_motivation'],
  ['Topic pitch', 'topic'],
  ['Topic pitch (words)', '_w_topic'],
  ['Scenario answer', 'scenario'],
  ['Anything else', 'anythingElse'],
  ['Submission ID', 'submissionId']
];

var COMMITTEES = [
  'Security Crisis Committee',
  'Business Committee',
  'ECOSOC — Economic and Social Council',
  'ASEAN Economic Community Council',
  'Model European Council'
];
var STATUSES = ['New', 'Shortlisted', 'Interview', 'Accepted', 'Waitlist', 'Declined'];

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    var d = JSON.parse(e.postData.contents);
    if (d.formType !== 'chair') return out({ ok: false, error: 'wrong form' });
    if (d.website) return out({ ok: true }); // the hidden field only bots fill in
    if (!d.fullName || !d.email || !d.committee1) return out({ ok: false, error: 'incomplete' });

    var sh = sheet_();
    var idCol = COLUMNS.length;
    // The same application sent twice (double click, retry) is stored once.
    var last = sh.getLastRow();
    if (d.submissionId && last > 1) {
      var ids = sh.getRange(2, idCol, last - 1, 1).getValues();
      for (var i = 0; i < ids.length; i++) if (ids[i][0] === d.submissionId) return out({ ok: true, duplicate: true });
    }

    var row = COLUMNS.map(function (c) {
      var k = c[1];
      if (k === '_received') return new Date();
      if (k === '_status') return 'New';
      if (k === '_blank') return '';
      if (k.indexOf('_w_') === 0) return words_(d[k.slice(3)]);
      return clean_(d[k]);
    });
    sh.appendRow(row);
    return out({ ok: true });
  } catch (err) {
    return out({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

function doGet() {
  return out({ ok: true, service: 'BDBC chair applications' });
}

function out(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// Text only, capped, and never treated as a formula by Sheets.
function clean_(v) {
  if (v === undefined || v === null) return '';
  var s = String(v).slice(0, 6000);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
function words_(v) {
  var s = String(v || '').trim();
  return s ? s.split(/\s+/).length : 0;
}

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(SHEET) || setup();
}

/** Run once by hand. Safe to run again: it never deletes applications. */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET) || ss.insertSheet(SHEET, 0);
  var n = COLUMNS.length;
  sh.getRange(1, 1, 1, n).setValues([COLUMNS.map(function (c) { return c[0]; })])
    .setFontWeight('bold').setFontColor('#ffffff').setBackground('#07152b').setVerticalAlignment('middle');
  sh.setFrozenRows(1);
  sh.setFrozenColumns(6);
  sh.setRowHeight(1, 36);
  sh.getRange(2, 1, sh.getMaxRows() - 1, n).setVerticalAlignment('top').setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP);
  sh.getRange('A2:A').setNumberFormat('d mmm yyyy, hh:mm');
  var widths = { 1: 130, 2: 110, 3: 90, 4: 220, 5: 190, 6: 180, 7: 210, 15: 320, 16: 260, 17: 220, 18: 220, 21: 380, 23: 380, 25: 380, 26: 260 };
  for (var c in widths) sh.setColumnWidth(Number(c), widths[c]);

  var rule = function (list) { return SpreadsheetApp.newDataValidation().requireValueInList(list, true).setAllowInvalid(true).build(); };
  sh.getRange('B2:B').setDataValidation(rule(STATUSES));
  sh.getRange('E2:E').setDataValidation(rule(COMMITTEES));

  var colours = { New: '#e2e7ec', Shortlisted: '#fde9b8', Interview: '#cfe2f3', Accepted: '#cfe8d5', Waitlist: '#eadcf5', Declined: '#f4cccc' };
  var rules = STATUSES.map(function (s) {
    return SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(s).setBackground(colours[s]).setRanges([sh.getRange('B2:B')]).build();
  });
  sh.setConditionalFormatRules(rules);
  if (!sh.getFilter()) sh.getRange(1, 1, sh.getMaxRows(), n).createFilter();

  // Overview: live counts for the board
  var ov = ss.getSheetByName(OVERVIEW) || ss.insertSheet(OVERVIEW);
  ov.clear();
  var A = "'" + SHEET + "'!";
  var rows = [
    ['BDBC 2027 — Chair applications', '', '', ''],
    ['Total applications', '=COUNTA(' + A + 'F2:F)', '', ''],
    ['Scored so far', '=COUNT(' + A + 'C2:C)', '', ''],
    ['Average score', '=IFERROR(AVERAGE(' + A + 'C2:C),"")', '', ''],
    ['', '', '', ''],
    ['Committee', '1st choice', '2nd choice', 'Assigned']
  ];
  COMMITTEES.forEach(function (c, i) {
    var r = 7 + i;
    rows.push([c, '=COUNTIF(' + A + 'Q2:Q,A' + r + ')', '=COUNTIF(' + A + 'R2:R,A' + r + ')', '=COUNTIF(' + A + 'E2:E,A' + r + ')']);
  });
  rows.push(['', '', '', '']);
  rows.push(['Status', 'Applications', '', '']);
  STATUSES.forEach(function (s, i) {
    var r = 14 + i;
    rows.push([s, '=COUNTIF(' + A + 'B2:B,A' + r + ')', '', '']);
  });
  rows.push(['', '', '', '']);
  rows.push(['Times chaired', 'Applications', '', '']);
  ['Never, this would be my first', '1–2 times', '3–5 times', '6 or more'].forEach(function (s, i) {
    var r = 22 + i;
    rows.push([s, '=COUNTIF(' + A + 'M2:M,A' + r + ')', '', '']);
  });
  rows.push(['', '', '', '']);
  rows.push(['Open to another committee', '=COUNTIF(' + A + 'S2:S,"Yes*")', '', '']);
  rows.push(['Cannot attend all three days', '=COUNTIF(' + A + 'T2:T,"No")', '', '']);
  ov.getRange(1, 1, rows.length, 4).setValues(rows);
  ov.getRange('A1').setFontSize(16).setFontWeight('bold');
  [6, 13, 21].forEach(function (r) { ov.getRange(r, 1, 1, 4).setFontWeight('bold').setFontColor('#ffffff').setBackground('#07152b'); });
  ov.setColumnWidth(1, 300);
  return sh;
}
