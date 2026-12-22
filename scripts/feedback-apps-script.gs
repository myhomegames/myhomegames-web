/**
 * MyHomeGames homepage feedback API (Google Apps Script)
 *
 * Same pattern as Guess the Note Hall of Fame:
 * 1. Create a project at https://script.google.com
 * 2. Paste this file and save
 * 3. Deploy → New deployment → Web app
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 4. Copy the Web app URL (ends with /exec) into docs/feedback/index.html
 *    → FEEDBACK_API_URL
 *
 * Responses stay in a private Drive JSON file. Only this script can read/write it.
 * The browser talks to the Web App with JSONP GET because Apps Script has no CORS.
 */

var FILE_NAME = "myhomegames-survey.json";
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

function getOrCreateFile_() {
  var files = DriveApp.getFilesByName(FILE_NAME);
  if (files.hasNext()) {
    return files.next();
  }
  return DriveApp.createFile(FILE_NAME, JSON.stringify({ responses: [] }), MimeType.PLAIN_TEXT);
}

function readData_() {
  var text = getOrCreateFile_().getBlob().getDataAsString("UTF-8") || '{"responses":[]}';
  try {
    var data = JSON.parse(text);
    if (!Array.isArray(data.responses)) {
      data.responses = [];
    }
    return data;
  } catch (error) {
    return { responses: [] };
  }
}

function writeData_(data) {
  getOrCreateFile_().setContent(JSON.stringify(data));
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
  if (descrizione.length > MAX_DESCRIPTION) {
    return { ok: false, error: "descrizione_too_long" };
  }

  var data = readData_();
  data.responses.push({
    mail: mail,
    punteggio: punteggio,
    descrizione: descrizione,
    at: new Date().toISOString(),
  });
  writeData_(data);
  return { ok: true };
}

function doGet(e) {
  var action = String((e.parameter && e.parameter.action) || "submit").toLowerCase();
  if (action === "submit") {
    return jsonResponse_(submitFeedback_(e.parameter || {}), e);
  }
  return jsonResponse_({ ok: false, error: "unknown_action" }, e);
}
