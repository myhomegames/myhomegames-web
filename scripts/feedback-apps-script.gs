/**
 * MyHomeGames homepage feedback API (Google Apps Script)
 *
 * Same pattern as Guess the Note Hall of Fame:
 * 1. Create a project at https://script.google.com
 * 2. Paste this file and save
 * 3. Deploy → Manage deployments → edit the Web App → New version
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 4. Copy the Web app URL (ends with /exec) into docs/feedback/index.html
 *    → FEEDBACK_API_URL
 *
 * Responses stay in a private Drive CSV file. Only this script can read/write it.
 * The browser talks to the Web App with JSONP GET because Apps Script has no CORS.
 */

var FILE_NAME = "myhomegames-survey.csv";
var CSV_HEADER = ["mail", "punteggio", "descrizione", "at"];
var MAX_DESCRIPTION = 2000;
var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function jsonResponse_(payload, e) {
  var json = JSON.stringify(payload);
  var callback = e && e.parameter && e.parameter.callback;
  if (callback && /^[a-zA-Z_$][\w.$]*$/.test(callback)) {
    return ContentService.createTextOutput(callback + "(" + json + ")").setMimeType(
      ContentService.MimeType.JAVASCRIPT
    );
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

function findFileByName_(name) {
  var files = DriveApp.getFilesByName(name);
  return files.hasNext() ? files.next() : null;
}

function csvEscape_(value) {
  var text = String(value == null ? "" : value);
  if (/[",\r\n]/.test(text)) {
    return '"' + text.replace(/"/g, '""') + '"';
  }
  return text;
}

function csvRow_(values) {
  return values.map(csvEscape_).join(",");
}

function getOrCreateFile_() {
  var file = findFileByName_(FILE_NAME);
  if (file) return file;
  return DriveApp.createFile(FILE_NAME, csvRow_(CSV_HEADER) + "\n", MimeType.CSV);
}

function appendCsvRow_(values) {
  var file = getOrCreateFile_();
  var text = file.getBlob().getDataAsString("UTF-8") || "";
  if (!text) {
    text = csvRow_(CSV_HEADER) + "\n";
  } else if (text.charAt(text.length - 1) !== "\n") {
    text += "\n";
  }
  file.setContent(text + csvRow_(values) + "\n");
}

function submitFeedback_(params) {
  var mail = String(params.mail || "").trim();
  var punteggio = Number(params.punteggio);
  var descrizione = String(params.descrizione || "").trim();

  if (mail && !EMAIL_RE.test(mail)) {
    return { ok: false, error: "invalid_mail" };
  }
  if (!isFinite(punteggio) || Math.floor(punteggio) !== punteggio || punteggio < 1 || punteggio > 5) {
    return { ok: false, error: "invalid_punteggio" };
  }
  if (!descrizione) {
    return { ok: false, error: "descrizione_required" };
  }
  if (descrizione.length > MAX_DESCRIPTION) {
    return { ok: false, error: "descrizione_too_long" };
  }

  appendCsvRow_([mail, punteggio, descrizione, new Date().toISOString()]);
  return { ok: true };
}

function doGet(e) {
  var action = String((e.parameter && e.parameter.action) || "submit").toLowerCase();
  if (action === "submit") {
    return jsonResponse_(submitFeedback_(e.parameter || {}), e);
  }
  return jsonResponse_({ ok: false, error: "unknown_action" }, e);
}
