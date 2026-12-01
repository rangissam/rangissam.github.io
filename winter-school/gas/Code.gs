/**
 * 랑이쌤컴퓨터 윈터스쿨 접수 서버 (구글 앱스 스크립트)
 * - 구글 시트에서 [확장 프로그램 → Apps Script]로 열어 이 코드를 붙여 넣으세요.
 * - [프로젝트 설정 → 스크립트 속성]에 ADMIN_PASSWORD 를 추가하세요.
 * - setup 함수를 한 번 실행한 뒤, [배포 → 새 배포 → 웹 앱]으로 배포하세요.
 *   (실행 사용자: 나 / 액세스 권한: 모든 사용자)
 */
var SHEET_REG = '접수';
var SHEET_TT = '시간표';
var HEAD = ['접수번호', '접수일시', '상태', '학생 이름', '학년', '학교', '보호자 연락처', '보호자 성함', '희망 반', '희망 반 ID', '길찾기 추천', '문의 사항', '관리자 메모', '수정일시'];
var KEYS = ['no', 'at', 'status', 'name', 'grade', 'school', 'phone', 'guardian', 'classes', 'ids', 'pick', 'memoParent', 'memo', 'upd'];
var STATUS = ['접수됨', '상담 완료', '등록 확정', '대기', '취소'];
var GRADES = ['초4', '초5', '초6', '중1', '중2', '중3', '고1', '고2', '고3'];

/* 처음 한 번 실행: 시트와 머리글을 만들어요 */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var reg = ss.getSheetByName(SHEET_REG) || ss.insertSheet(SHEET_REG);
  if (reg.getLastRow() === 0) reg.appendRow(HEAD);
  reg.getRange(1, 1, 1, HEAD.length).setFontWeight('bold').setBackground('#fbddd2');
  reg.setFrozenRows(1);
  reg.getRange('A:N').setNumberFormat('@');
  var tt = ss.getSheetByName(SHEET_TT) || ss.insertSheet(SHEET_TT);
  tt.getRange('A1').setNote('관리자 페이지에서 저장한 시간표가 여기에 들어가요. 직접 고치지 마세요.');
}

/* ---------- 받기 ---------- */
function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) || 'public';
  if (action === 'public') return out({ ok: true, state: readState(), counts: counts() });
  return out({ ok: false, error: 'unknown' });
}

function doPost(e) {
  var b;
  try { b = JSON.parse(e.postData.contents); } catch (x) { return out({ ok: false, error: 'bad' }); }
  try {
    if (b.action === 'apply') return out((b.data || {}).kind === 'regular' ? applyRegular(b.data) : apply(b.data || {}));
    var auth = checkPw(b.pw);
    if (auth !== true) return out({ ok: false, error: auth });
    if (b.action === 'login') return out({ ok: true });
    if (b.action === 'list') return out({ ok: true, rows: listRows() });
    if (b.action === 'update') return out(updateRow(b.no, b.status, b.memo));
    if (b.action === 'remove') return out(removeRow(b.no));
    if (b.action === 'saveSchedule') return out(saveState(b.state));
    return out({ ok: false, error: 'unknown' });
  } catch (err) {
    return out({ ok: false, error: 'server', detail: String(err) });
  }
}

function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function checkPw(pw) {
  var real = PropertiesService.getScriptProperties().getProperty('ADMIN_PASSWORD');
  if (!real) return 'nopw';
  return pw && String(pw) === real ? true : 'auth';
}

/* ---------- 시트 도구 ---------- */
function regSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_REG);
  if (!sh) { setup(); sh = ss.getSheetByName(SHEET_REG); }
  return sh;
}
/* 수식으로 바뀌지 않게 막고, 길이를 줄여요 */
function safe(v, max) {
  var s = String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim();
  if (max && s.length > max) s = s.slice(0, max);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}
function unsafe(v) { var s = String(v == null ? '' : v); return s.charAt(0) === "'" ? s.slice(1) : s; }
function allRows() {
  var sh = regSheet();
  var n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, HEAD.length).getValues();
}
function rowObj(r) {
  var o = {};
  KEYS.forEach(function (k, i) { o[k] = unsafe(r[i]); });
  o.ids = o.ids ? o.ids.split(',').filter(String) : [];
  return o;
}
function listRows() { return allRows().map(rowObj); }
function findRow(no) {
  var rows = allRows();
  for (var i = 0; i < rows.length; i++) if (String(rows[i][0]) === String(no)) return i + 2;
  return -1;
}
function counts() {
  var c = {};
  allRows().forEach(function (r) {
    var st = String(r[2]);
    if (st === '취소' || st === '대기') return; /* 대기 접수는 자리를 차지하지 않아요 */
    String(r[9] || '').split(',').filter(String).forEach(function (id) { c[id] = (c[id] || 0) + 1; });
  });
  return c;
}

/* ---------- 시간표 ---------- */
function readState() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_TT);
  if (!sh) return null;
  var v = sh.getRange('A1').getValue();
  if (!v) return null;
  try { return JSON.parse(v); } catch (x) { return null; }
}
function saveState(state) {
  if (!state || !state.classes || !state.classes.length || !state.holidays || !state.months) return { ok: false, error: 'bad' };
  state.savedAt = new Date().toISOString();
  var json = JSON.stringify(state);
  if (json.length > 45000) return { ok: false, error: 'toolarge' };
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_TT) || ss.insertSheet(SHEET_TT);
  sh.getRange('A1').setValue(json);
  return { ok: true, savedAt: state.savedAt };
}

/* ---------- 접수 ---------- */
function apply(d) {
  if (d.website) return { ok: true, no: 'W27-0000' };
  var name = safe(d.name, 20), grade = safe(d.grade, 5), phone = String(d.phone || '').replace(/[^0-9]/g, '');
  if (!name || GRADES.indexOf(grade) < 0 || !String(d.school || '').trim() || !/^0\d{8,10}$/.test(phone) || d.agree !== true) return { ok: false, error: 'invalid' };
  phone = phone.length === 11 ? phone.slice(0, 3) + '-' + phone.slice(3, 7) + '-' + phone.slice(7) : phone.slice(0, 3) + '-' + phone.slice(3, phone.length - 4) + '-' + phone.slice(-4);
  var state = readState();
  var known = {};
  (state ? state.classes : []).forEach(function (c) { known[c.id] = c; });
  var ids = (d.ids || []).map(String).filter(function (id) { return !state || known[id]; });
  if (!ids.length || ids.length > 12) return { ok: false, error: 'invalid' };

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var rows = allRows();
    /* 10분 안에 같은 학생·연락처로 같은 반을 다시 누르면 같은 접수로 봐요 */
    var now = new Date(), prev = { no: '', waitNo: '', wait: [] }, seen = {};
    for (var i = rows.length - 1; i >= 0; i--) {
      var r = rows[i];
      if (unsafe(r[3]) === unsafe(name) && String(r[6]) === phone && now - new Date(r[1]) < 10 * 60 * 1000) {
        var rid = String(r[9]).split(',').filter(String);
        rid.forEach(function (id) { seen[id] = true; });
        if (String(r[2]) === '대기') { if (!prev.waitNo) { prev.waitNo = String(r[0]); prev.wait = rid; } } else if (!prev.no) prev.no = String(r[0]);
      }
    }
    if (ids.every(function (id) { return seen[id]; })) return { ok: true, no: prev.no, waitNo: prev.waitNo, wait: prev.wait };

    /* 정원이 찬 반은 대기 접수로 따로 적어요 */
    var c = counts();
    var wait = state ? ids.filter(function (id) { var cap = +known[id].cap || 0; return cap && (c[id] || 0) >= cap; }) : [];
    var okIds = ids.filter(function (id) { return wait.indexOf(id) < 0; });
    var labels = d.labels || {};
    var lab = function (list) { return list.map(function (id) { return String(labels[id] || (known[id] ? known[id].n : id)); }).join(', '); };
    var num = rows.reduce(function (m, r) { var n = parseInt(String(r[0]).replace(/\D/g, '').slice(-4), 10) || 0; return n > m ? n : m; }, 0);
    var next = function () { num += 1; return 'W27-' + ('000' + num).slice(-4); };
    var sh = regSheet(), no = '', waitNo = '';
    if (okIds.length) {
      no = next();
      sh.appendRow([no, now.toISOString(), '접수됨', name, grade, safe(d.school, 30), phone, safe(d.guardian, 20), safe(lab(okIds), 500), okIds.join(','), safe(d.pick, 1000), safe(d.ask, 500), '', '']);
    }
    if (wait.length) {
      waitNo = next();
      sh.appendRow([waitNo, now.toISOString(), '대기', name, grade, safe(d.school, 30), phone, safe(d.guardian, 20), safe(lab(wait), 500), wait.join(','), safe(d.pick, 1000), safe(d.ask, 500), no ? '함께 접수: ' + no : '', '']);
    }
    return { ok: true, no: no, waitNo: waitNo, wait: wait };
  } finally {
    lock.releaseLock();
  }
}

/* ---------- 정규 시간 신청 (윈터스쿨 시간이 안 맞는 학생) ----------
   접수 기록의 '희망 반 ID' 칸에 시간은 R:아이디, 과정은 C:아이디로 적어요. 시간마다 정원을 넘으면 받지 않아요. */
function applyRegular(d) {
  if (d.website) return { ok: true, no: 'W27-0000' };
  var name = safe(d.name, 20), grade = safe(d.grade, 5), phone = String(d.phone || '').replace(/[^0-9]/g, '');
  if (!name || GRADES.indexOf(grade) < 0 || !String(d.school || '').trim() || !/^0\d{8,10}$/.test(phone) || d.agree !== true) return { ok: false, error: 'invalid' };
  phone = phone.length === 11 ? phone.slice(0, 3) + '-' + phone.slice(3, 7) + '-' + phone.slice(7) : phone.slice(0, 3) + '-' + phone.slice(3, phone.length - 4) + '-' + phone.slice(-4);
  var state = readState(), R = state && state.regular;
  var slots = (d.slots || []).map(String), courses = (d.courses || []).map(String);
  if (R) {
    slots = slots.filter(function (id) { return R.slots.some(function (x) { return x.id === id; }); });
    courses = courses.filter(function (id) { return R.courses.some(function (x) { return x.id === id; }); });
  }
  if (!slots.length || !courses.length || slots.length > 12 || courses.length > 6) return { ok: false, error: 'invalid' };
  var ids = slots.map(function (x) { return 'R:' + x; }).concat(courses.map(function (x) { return 'C:' + x; }));
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var rows = allRows(), now = new Date();
    for (var i = rows.length - 1; i >= 0; i--) {
      var r = rows[i];
      if (unsafe(r[3]) === unsafe(name) && String(r[6]) === phone && String(r[9]) === ids.join(',') && now - new Date(r[1]) < 10 * 60 * 1000) return { ok: true, no: String(r[0]) };
    }
    if (R) {
      var c = counts();
      var full = slots.filter(function (id) { var x = R.slots.filter(function (y) { return y.id === id; })[0]; var cap = x ? +x.cap || 0 : 0; return cap && (c['R:' + id] || 0) >= cap; });
      if (full.length) return { ok: false, error: 'full', full: full };
    }
    var num = rows.reduce(function (m, r) { var n = parseInt(String(r[0]).replace(/\D/g, '').slice(-4), 10) || 0; return n > m ? n : m; }, 0) + 1;
    var no = 'W27-' + ('000' + num).slice(-4);
    regSheet().appendRow([no, now.toISOString(), '접수됨', name, grade, safe(d.school, 30), phone, safe(d.guardian, 20), safe(d.label, 500), ids.join(','), '', safe(d.ask, 500), '', '']);
    return { ok: true, no: no };
  } finally {
    lock.releaseLock();
  }
}

/* ---------- 관리 ---------- */
function updateRow(no, status, memo) {
  var row = findRow(no);
  if (row < 0) return { ok: false, error: 'notfound' };
  var sh = regSheet();
  if (status != null) { if (STATUS.indexOf(status) < 0) return { ok: false, error: 'invalid' }; sh.getRange(row, 3).setValue(status); }
  if (memo != null) sh.getRange(row, 13).setValue(safe(memo, 500));
  sh.getRange(row, 14).setValue(new Date().toISOString());
  return { ok: true };
}
function removeRow(no) {
  var row = findRow(no);
  if (row < 0) return { ok: false, error: 'notfound' };
  regSheet().deleteRow(row);
  return { ok: true };
}
