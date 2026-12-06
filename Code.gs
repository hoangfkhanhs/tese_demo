/**
 * KhoPhim - Google Apps Script backend
 * Tạo Google Sheets với 2 trang tính: PHIM và TAP_PHIM.
 * Triển khai dưới dạng Web app: Execute as Me, Who has access: Anyone.
 */
const SHEET_MOVIES = "PHIM";
const SHEET_EPISODES = "TAP_PHIM";

function doGet(e) {
  const action = (e.parameter.action || "list").toLowerCase();
  const callback = String(e.parameter.callback || "");
  let result;
  try {
    if (action !== "list") throw new Error("Action không được hỗ trợ.");
    result = { ok: true, movies: getAllMovies_() };
  } catch (err) {
    result = { ok: false, error: err.message };
  }
  const json = JSON.stringify(result);
  if (callback && /^[a-zA-Z_$][0-9a-zA-Z_$]*$/.test(callback)) {
    return ContentService.createTextOutput(callback + "(" + json + ");")
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    const raw = e && e.parameter && e.parameter.payload;
    if (!raw) throw new Error("Thiếu dữ liệu payload.");
    const data = JSON.parse(raw);
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      ensureSheets_();
      switch (data.action) {
        case "addMovie": addMovie_(data); break;
        case "updateMovie": updateMovie_(data); break;
        case "deleteMovie": deleteMovie_(data); break;
        case "addEpisode": addEpisode_(data); break;
        case "deleteEpisode": deleteEpisode_(data); break;
        default: throw new Error("Thao tác không hợp lệ.");
      }
    } finally {
      lock.releaseLock();
    }
    return ContentService.createTextOutput(JSON.stringify({ok:true}))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ok:false,error:err.message}))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function ensureSheets_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let movieSheet = ss.getSheetByName(SHEET_MOVIES);
  if (!movieSheet) movieSheet = ss.insertSheet(SHEET_MOVIES);
  let episodeSheet = ss.getSheetByName(SHEET_EPISODES);
  if (!episodeSheet) episodeSheet = ss.insertSheet(SHEET_EPISODES);

  if (movieSheet.getLastRow() === 0) {
    movieSheet.appendRow(["MaPhim", "TenPhim", "Nguon", "AnhBia", "NgayTao", "CapNhat"]);
    movieSheet.setFrozenRows(1);
  }
  if (episodeSheet.getLastRow() === 0) {
    episodeSheet.appendRow(["MaTap", "MaPhim", "TenTap", "URL", "NgayTao"]);
    episodeSheet.setFrozenRows(1);
  }
  movieSheet.getRange(1, 1, 1, 6).setFontWeight("bold").setBackground("#6558e8").setFontColor("#ffffff");
  episodeSheet.getRange(1, 1, 1, 5).setFontWeight("bold").setBackground("#6558e8").setFontColor("#ffffff");
}

function getAllMovies_() {
  ensureSheets_();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ms = ss.getSheetByName(SHEET_MOVIES);
  const es = ss.getSheetByName(SHEET_EPISODES);
  const movieRows = ms.getLastRow() > 1 ? ms.getRange(2, 1, ms.getLastRow()-1, 6).getValues() : [];
  const episodeRows = es.getLastRow() > 1 ? es.getRange(2, 1, es.getLastRow()-1, 5).getValues() : [];
  const episodesByMovie = {};
  episodeRows.forEach(row => {
    const movieId = String(row[1]);
    if (!episodesByMovie[movieId]) episodesByMovie[movieId] = [];
    episodesByMovie[movieId].push({
      id: String(row[0]), movieId: movieId, label: String(row[2]),
      url: String(row[3]), createdAt: formatDate_(row[4])
    });
  });
  return movieRows.filter(row => row[0]).map(row => ({
    id: String(row[0]), title: String(row[1]), source: String(row[2]),
    poster: String(row[3] || ""), createdAt: formatDate_(row[4]),
    updatedAt: formatDate_(row[5]),
    episodes: episodesByMovie[String(row[0])] || []
  })).reverse();
}

function addMovie_(data) {
  const title = requiredText_(data.title, "Tên phim", 120);
  const source = validateSource_(data.source);
  const poster = optionalUrl_(data.poster);
  const firstUrl = requiredUrl_(data.firstUrl);
  const id = "P" + Utilities.getUuid().replace(/-/g, "").slice(0, 12).toUpperCase();
  const now = new Date();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.getSheetByName(SHEET_MOVIES).appendRow([id, safeCell_(title), source, poster, now, now]);
  ss.getSheetByName(SHEET_EPISODES).appendRow(["E" + Utilities.getUuid().replace(/-/g, "").slice(0, 12).toUpperCase(), id, "Tập 1", firstUrl, now]);
}
function updateMovie_(data) {
  const id = requiredText_(data.id, "Mã phim", 40);
  const title = requiredText_(data.title, "Tên phim", 120);
  const source = validateSource_(data.source);
  const poster = optionalUrl_(data.poster);
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_MOVIES);
  const row = findRow_(sh, 1, id);
  if (!row) throw new Error("Không tìm thấy phim.");
  sh.getRange(row, 2, 1, 5).setValues([[safeCell_(title), source, poster, sh.getRange(row,5).getValue(), new Date()]]);
}
function deleteMovie_(data) {
  const id = requiredText_(data.id, "Mã phim", 40);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ms = ss.getSheetByName(SHEET_MOVIES), es = ss.getSheetByName(SHEET_EPISODES);
  const movieRow = findRow_(ms, 1, id);
  if (!movieRow) throw new Error("Không tìm thấy phim.");
  deleteMatchingRows_(es, 2, id);
  ms.deleteRow(movieRow);
}
function addEpisode_(data) {
  const movieId = requiredText_(data.movieId, "Mã phim", 40);
  const label = requiredText_(data.label, "Tên tập", 40);
  const url = requiredUrl_(data.url);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ms = ss.getSheetByName(SHEET_MOVIES);
  if (!findRow_(ms, 1, movieId)) throw new Error("Phim không tồn tại.");
  ss.getSheetByName(SHEET_EPISODES).appendRow([
    "E" + Utilities.getUuid().replace(/-/g, "").slice(0, 12).toUpperCase(),
    movieId, safeCell_(label), url, new Date()
  ]);
  const row = findRow_(ms, 1, movieId);
  ms.getRange(row, 6).setValue(new Date());
}
function deleteEpisode_(data) {
  const movieId = requiredText_(data.movieId, "Mã phim", 40);
  const episodeId = requiredText_(data.episodeId, "Mã tập", 40);
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_EPISODES);
  const last = sh.getLastRow();
  if (last < 2) throw new Error("Không tìm thấy tập.");
  const rows = sh.getRange(2, 1, last-1, 5).getValues();
  for (let i = rows.length-1; i >= 0; i--) {
    if (String(rows[i][0]) === episodeId && String(rows[i][1]) === movieId) {
      sh.deleteRow(i+2);
      return;
    }
  }
  throw new Error("Không tìm thấy tập phim.");
}
function findRow_(sheet, column, value) {
  const last = sheet.getLastRow();
  if (last < 2) return 0;
  const found = sheet.getRange(2, column, last-1, 1).createTextFinder(String(value)).matchEntireCell(true).findNext();
  return found ? found.getRow() : 0;
}
function deleteMatchingRows_(sheet, column, value) {
  const last = sheet.getLastRow();
  if (last < 2) return;
  const values = sheet.getRange(2, column, last-1, 1).getValues();
  for (let i = values.length-1; i >= 0; i--) if (String(values[i][0]) === String(value)) sheet.deleteRow(i+2);
}
function requiredText_(value, label, max) {
  const text = String(value == null ? "" : value).trim();
  if (!text || text.length > max) throw new Error(label + " không hợp lệ.");
  return text;
}
function validateSource_(value) {
  const source = String(value || "");
  if (!["YouTube", "Facebook", "Khác"].includes(source)) throw new Error("Nguồn phim không hợp lệ.");
  return source;
}
function requiredUrl_(value) {
  const url = String(value || "").trim();
  if (url.length > 2000 || !/^https?:\/\/\S+$/i.test(url)) throw new Error("URL phải bắt đầu bằng http:// hoặc https://.");
  return url;
}
function optionalUrl_(value) {
  const url = String(value || "").trim();
  return url ? requiredUrl_(url) : "";
}
function safeCell_(value) {
  // Chặn chuỗi do người dùng nhập bị Google Sheets hiểu thành công thức.
  const s = String(value);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
function formatDate_(value) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  return isNaN(date.getTime()) ? "" : Utilities.formatDate(date, Session.getScriptTimeZone(), "dd/MM/yyyy");
}

/** Chạy một lần trong Apps Script để tạo 2 sheet và tiêu đề. */
function setup() {
  ensureSheets_();
}
