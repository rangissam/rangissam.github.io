/* 관리자 페이지 — 접수 현황, 시간표 편집 */
(function () {
  const { $, esc, S, W, WORDER, pad, addDay, wdOf, okIso, fmt, md, GC, GN2, TL, TM, STATUS, toast, won } = WS;
  const feeOf = r => (r.ids || []).reduce((a, id) => a + (S.CL[id] ? S.CL[id].fee : WS.regFee(id)), 0);
  const PWK = 'ws27-admin-pw', DK = 'ws27-admin-draft';
  let PW = '';
  let ROWS = [];
  let STATE = null, BASE = '', dirty = false, saving = false, FIRST = false;
  let FILTER = 'all', MON = '1';

  /* ---------- 로그인 ---------- */
  const ss = { get(k) { try { return sessionStorage.getItem(k) || ''; } catch (e) { return ''; } }, set(k, v) { try { v ? sessionStorage.setItem(k, v) : sessionStorage.removeItem(k); } catch (e) {} } };
  async function login(pw) {
    const r = await WS.call({ action: 'login', pw });
    if (r && r.ok) { PW = pw; ss.set(PWK, pw); return true; }
    if (r && r.error === 'nopw') throw new Error('nopw');
    return false;
  }
  async function enter() {
    $('#loginBox').hidden = true; $('#adminApp').hidden = false; $('#logoutBtn').hidden = false;
    await loadAll();
  }

  /* ---------- 불러오기 ---------- */
  async function loadAll() {
    $('#syncInfo').textContent = '불러오는 중…';
    await WS.loadPublic();
    STATE = JSON.parse(JSON.stringify(S.state));
    BASE = STATE.savedAt || '';
    const dr = WS.ls.get(DK, null);
    if (dr && dr.base === BASE && WS.validState(dr.state)) { STATE = dr.state; dirty = true; toast('저장하지 않은 시간표 수정 내용을 불러왔어요.'); }
    else if (dr) WS.ls.set(DK, null);
    FIRST = !S.fromServer && !dirty;
    if (FIRST) dirty = true;
    if (!STATE.regular) { STATE.regular = JSON.parse(JSON.stringify((window.WS_DEFAULT && window.WS_DEFAULT.regular) || { courses: [], slots: [] })); if (!dirty) { dirty = true; WS.ls.set(DK, { base: BASE, state: STATE }); } }
    WS.derive(STATE);
    $('#showFee').checked = STATE.showFee !== false;
    await loadRegs();
    fillClassFilter();
    tt(); drawReg(); saveStateUI();
  }
  async function loadRegs() {
    const r = await WS.call({ action: 'list', pw: PW });
    if (!r || !r.ok) { if (r && r.error === 'auth') return logout('비밀번호가 바뀌었어요. 다시 로그인해 주세요.'); toast('접수 목록을 불러오지 못했어요.'); return; }
    ROWS = (r.rows || []).slice().sort((a, b) => (b.at || '').localeCompare(a.at || ''));
    const cnt = {};
    ROWS.forEach(x => { if (x.status !== '취소' && x.status !== '대기') (x.ids || []).forEach(id => { cnt[id] = (cnt[id] || 0) + 1; }); });
    S.counts = cnt;
    renderRegs();
    const d = new Date();
    $('#syncInfo').textContent = (WS.DEMO ? '데모 모드 · ' : '') + '마지막으로 불러온 때 ' + d.getHours() + ':' + pad(d.getMinutes());
  }

  /* ---------- 접수 현황 ---------- */
  function fillClassFilter() {
    $('#fCls').innerHTML = '<option value="">모든 반</option>' + S.state.classes.map(c => '<option value="' + esc(c.id) + '">' + esc(S.CL[c.id].nm) + '</option>').join('') +
      (S.REG && S.REG.slots.length ? '<option value="@reg">정규 시간 신청 전체</option>' + S.REG.slots.map(x => '<option value="R:' + esc(x.id) + '">정규 ' + esc(WS.regSlotTxt(x)) + '</option>').join('') : '');
    $('#fSt').innerHTML = '<option value="">모든 상태</option>' + STATUS.map(s => '<option>' + s + '</option>').join('');
  }
  const stBadge = s => ({ '접수됨': 'text-bg-primary', '상담 완료': 'text-bg-info', '등록 확정': 'text-bg-success', '대기': 'text-bg-warning', '취소': 'text-bg-secondary' })[s] || 'text-bg-light';
  function filtered() {
    const q = $('#q').value.trim().toLowerCase(), fc = $('#fCls').value, fs = $('#fSt').value;
    return ROWS.filter(r => (!fc || (fc === '@reg' ? (r.ids || []).some(id => id.slice(0, 2) === 'R:') : (r.ids || []).indexOf(fc) >= 0)) && (!fs || r.status === fs) &&
      (!q || [r.no, r.name, r.phone, r.school, r.guardian, r.classes].join(' ').toLowerCase().indexOf(q) >= 0));
  }
  function when(iso) { if (!iso) return ''; const d = new Date(iso); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function renderRegs() {
    const okFee = ROWS.filter(r => r.status === '등록 확정').reduce((a, r) => a + feeOf(r), 0);
    $('#statusSum').innerHTML = '<span class="badge text-bg-dark fs-6">전체 ' + ROWS.length + '건</span>' + STATUS.map(s => { const n = ROWS.filter(r => r.status === s).length; return '<span class="badge ' + stBadge(s) + ' fs-6">' + s + ' ' + n + '</span>'; }).join('') + '<span class="badge text-bg-light border fs-6">등록 확정 교육비 합계 ' + won(okFee) + '</span>';
    $('#classStats').innerHTML = S.state.classes.map(c => {
      const k = S.CL[c.id], n = S.counts[c.id] || 0, ok = ROWS.filter(r => r.status === '등록 확정' && (r.ids || []).indexOf(c.id) >= 0).length, wt = ROWS.filter(r => r.status === '대기' && (r.ids || []).indexOf(c.id) >= 0).length;
      const pct = k.cap ? Math.min(100, Math.round(n / k.cap * 100)) : 0;
      return '<div class="stat-card"><b><span class="nmb" style="--c:' + (GC[k.g] || GC.use) + '"><i></i>' + esc(k.nm) + '</span></b><span class="num">' + n + '</span><span class="text-secondary small">' + (k.cap ? ' / 정원 ' + k.cap + '명' : '명') + ' · 확정 ' + ok + (wt ? ' · <b class="text-warning-emphasis">대기 ' + wt + '</b>' : '') + '</span>' +
        (k.cap ? '<div class="progress mt-1" role="progressbar" aria-label="정원 대비" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100" style="height:6px"><div class="progress-bar' + (n >= k.cap ? ' bg-danger' : '') + '" style="width:' + pct + '%"></div></div>' : '') + '</div>';
    }).join('') + (S.REG ? S.REG.slots.map(x => {
      const n = S.counts['R:' + x.id] || 0, pct = x.cap ? Math.min(100, Math.round(n / x.cap * 100)) : 0;
      return '<div class="stat-card"><b><span class="nmb" style="--c:#8a5442"><i></i>정규 ' + esc(WS.regSlotTxt(x)) + '</span></b><span class="num">' + n + '</span><span class="text-secondary small">' + (x.cap ? ' / 정원 ' + x.cap + '명' : '명') + '</span>' +
        (x.cap ? '<div class="progress mt-1" style="height:6px"><div class="progress-bar' + (n >= x.cap ? ' bg-danger' : '') + '" style="width:' + pct + '%"></div></div>' : '') + '</div>';
    }).join('') : '');
    const list = filtered();
    $('#regCount').textContent = list.length === ROWS.length ? '접수 ' + ROWS.length + '건' : '조건에 맞는 접수 ' + list.length + '건 / 전체 ' + ROWS.length + '건';
    $('#regBody').innerHTML = list.map(r => {
      const cls = (r.ids || []).map(id => S.CL[id] ? '<span class="badge text-bg-light border me-1 mb-1">' + esc(S.CL[id].nm) + '</span>' : '<span class="badge text-bg-light border me-1 mb-1">' + esc(WS.regLabel(id)) + '</span>').join('');
      return '<tr class="' + (r.status === '취소' ? 'st-cancel' : '') + '" data-no="' + esc(r.no) + '"><td class="text-nowrap"><b>' + esc(r.no) + '</b><br><small class="text-secondary">' + esc(when(r.at)) + '</small></td>' +
        '<td><b>' + esc(r.name) + '</b> <span class="text-secondary">' + esc(r.grade) + '</span>' + (r.school ? '<br><small class="text-secondary">' + esc(r.school) + '</small>' : '') + '</td>' +
        '<td class="text-nowrap"><a href="tel:' + esc(String(r.phone || '').replace(/[^0-9]/g, '')) + '">' + esc(r.phone) + '</a>' + (r.guardian ? '<br><small class="text-secondary">' + esc(r.guardian) + '</small>' : '') + '</td>' +
        '<td style="min-width:180px">' + cls + ((/\[결제 방법: ([^\]]+)\]/.exec(r.memoParent || '') || [])[1] ? '<div class="small mt-1"><span class="badge text-bg-light border">' + esc(/\[결제 방법: ([^\]]+)\]/.exec(r.memoParent)[1]) + '</span></div>' : '') + ((/\[준비 자격증: ([^\]]+)\]/.exec(r.classes || '') || [])[1] ? '<div class="small fw-bold mt-1">준비 자격증: ' + esc(/\[준비 자격증: ([^\]]+)\]/.exec(r.classes)[1]) + '</div>' : '') + ((/\[배울 프로그램: ([^\]]+)\]/.exec(r.classes || '') || [])[1] ? '<div class="small fw-bold mt-1">배울 프로그램: ' + esc(/\[배울 프로그램: ([^\]]+)\]/.exec(r.classes)[1]) + '</div>' : '') + '</td>' +
        '<td class="text-nowrap">' + (feeOf(r) ? won(feeOf(r)) : '<span class="text-secondary">-</span>') + '</td>' +
        '<td><select class="form-select form-select-sm" data-status aria-label="상태">' + STATUS.map(s => '<option' + (s === r.status ? ' selected' : '') + '>' + s + '</option>').join('') + '</select></td>' +
        '<td style="min-width:160px"><textarea class="form-control form-control-sm" rows="1" data-memo aria-label="메모" placeholder="메모">' + esc(r.memo || '') + '</textarea></td>' +
        '<td class="text-nowrap"><button class="btn btn-link btn-sm p-0" type="button" data-more>자세히</button><br><button class="btn btn-link btn-sm p-0 text-danger" type="button" data-del>삭제</button></td></tr>' +
        '<tr class="reg-detail" data-detail="' + esc(r.no) + '" hidden><td colspan="8"><div class="row g-2"><div class="col-md-6"><b>문의 사항</b><br>' + (r.memoParent ? esc(r.memoParent) : '<span class="text-secondary">없음</span>') + '</div><div class="col-md-6"><b>길찾기 추천</b><br>' + (r.pick ? esc(r.pick).replace(/\n/g, '<br>') : '<span class="text-secondary">없음</span>') + '</div></div></td></tr>';
    }).join('') || '<tr><td colspan="8" class="text-secondary py-4 text-center">' + (ROWS.length ? '조건에 맞는 접수가 없어요.' : '아직 접수가 없어요.') + '</td></tr>';
  }
  async function update(no, fields) {
    const r = await WS.call(Object.assign({ action: 'update', pw: PW, no }, fields));
    if (!r || !r.ok) { toast('저장하지 못했어요. 새로고침 후 다시 해 주세요.'); return false; }
    const row = ROWS.find(x => x.no === no); if (row) Object.assign(row, fields);
    return true;
  }
  function tsv() {
    const head = ['접수번호', '접수일시', '상태', '학생 이름', '학년', '학교', '보호자 연락처', '보호자 성함', '희망 반', '교육비 합계', '문의 사항', '관리자 메모'];
    const clean = v => String(v == null ? '' : v).replace(/[\t\r\n]+/g, ' ');
    return [head.join('\t')].concat(filtered().map(r => [r.no, when(r.at), r.status, r.name, r.grade, r.school, r.phone, r.guardian, (r.ids || []).map(id => S.CL[id] ? S.CL[id].nm : WS.regLabel(id)).join(', '), feeOf(r), r.memoParent, r.memo].map(clean).join('\t'))).join('\n');
  }

  /* ---------- 시간표 편집 ---------- */
  const CHIPS = [['all', '전체'], ['use', '수행평가 대비'], ['code', '코딩'], ['cert', '자격증'], ['make', '코딩 활용']];
  function tt() { WS.renderTT({ edit: true, filter: FILTER, mon: MON }); }
  function saveStateUI() {
    const s = $('#saveState');
    s.textContent = saving ? '저장 중…' : FIRST ? '서버에 아직 시간표가 없어요. 저장을 한 번 눌러 주세요.' : dirty ? '저장하지 않은 수정이 있어요' : '저장된 상태예요';
    $('#saveBtn').disabled = !dirty || saving;
  }
  function markDirty() { dirty = true; WS.ls.set(DK, { base: BASE, state: STATE }); saveStateUI(); }
  function rebuild() { WS.derive(STATE); tt(); fillClassFilter(); renderRegs(); drawReg(); }

  /* ---------- 정규 시간표 편집 ---------- */
  const DAYS = [1, 2, 3, 4, 5, 6, 0];
  function drawReg() {
    if (!STATE || !STATE.regular) return;
    const R = STATE.regular;
    $('#rcBody').innerHTML = R.courses.map((c, i) => '<tr data-i="' + i + '"><td><input class="form-control form-control-sm" data-rc="n" value="' + esc(c.n) + '" maxlength="30"></td>' +
      '<td><input class="form-control form-control-sm" type="number" min="0" max="99" data-rc="cnt" value="' + (+c.cnt || '') + '"></td>' +
      '<td><input class="form-control form-control-sm" type="number" min="0" step="500" data-rc="fee" value="' + (+c.fee || '') + '"></td>' +
      '<td><label class="form-check mb-0"><input class="form-check-input" type="checkbox" data-rc="pick"' + (c.pick ? ' checked' : '') + '> <span class="small">파워포인트·한글·엑셀</span></label></td>' +
      '<td><button class="btn btn-link btn-sm text-danger p-0" type="button" data-act="rcDel" data-i="' + i + '">삭제</button></td></tr>').join('') || '<tr><td colspan="5" class="text-secondary">과정이 없어요.</td></tr>';
    $('#rsBody').innerHTML = R.slots.map((x, i) => { const n = S.counts['R:' + x.id] || 0; return '<tr data-i="' + i + '"><td><select class="form-select form-select-sm" data-rs="day">' + DAYS.map(d => '<option value="' + d + '"' + (+x.day === d ? ' selected' : '') + '>' + W[d] + '요일</option>').join('') + '</select></td>' +
      '<td><input class="form-control form-control-sm" type="time" step="600" data-rs="s" value="' + esc(x.s) + '"></td>' +
      '<td><input class="form-control form-control-sm" type="number" min="0" max="99" data-rs="cap" value="' + (+x.cap || '') + '"></td>' +
      '<td>' + n + '명' + (x.cap && n >= x.cap ? ' <span class="badge text-bg-danger">마감</span>' : '') + '</td>' +
      '<td><button class="btn btn-link btn-sm text-danger p-0" type="button" data-act="rsDel" data-i="' + i + '">삭제</button></td></tr>'; }).join('') || '<tr><td colspan="5" class="text-secondary">수업 시간이 없어요.</td></tr>';
  }
  $('#regEdit').addEventListener('change', e => {
    const t = e.target, tr = t.closest('tr'); if (!tr || !STATE.regular) return;
    const i = +tr.dataset.i;
    if (t.dataset.rc) { const c = STATE.regular.courses[i]; if (!c) return; c[t.dataset.rc] = t.dataset.rc === 'pick' ? t.checked : t.dataset.rc === 'n' ? t.value.trim() : Math.max(0, parseInt(t.value, 10) || 0); }
    else if (t.dataset.rs) { const x = STATE.regular.slots[i]; if (!x) return; x[t.dataset.rs] = t.dataset.rs === 's' ? t.value : Math.max(0, parseInt(t.value, 10) || 0); }
    else return;
    markDirty(); WS.derive(STATE); fillClassFilter(); renderRegs(); drawReg();
  });
  async function saveSchedule() {
    if (!dirty || saving) return;
    saving = true; saveStateUI();
    try {
      const r = await WS.call({ action: 'saveSchedule', pw: PW, state: STATE });
      if (r && r.ok) { dirty = false; FIRST = false; STATE.savedAt = r.savedAt; BASE = r.savedAt; WS.ls.set(DK, null); toast('저장했어요. 학부모 화면과 접수 화면에 반영돼요.'); }
      else toast(r && r.error === 'auth' ? '비밀번호가 맞지 않아요. 다시 로그인해 주세요.' : '저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.');
    } catch (e) { toast('인터넷 연결이 불안정해 저장하지 못했어요.'); }
    saving = false; saveStateUI();
  }

  /* 반 수정 창 */
  const dlg = $('#dlg'), hdlg = $('#hdlg');
  let EC = null, ECnew = false, delArm = false;
  $('#eDays').innerHTML = WORDER.map(d => '<label><input type="checkbox" value="' + d + '">' + W[d] + '</label>').join('');
  const termMonths = () => STATE.months.filter(([y, m]) => TM[EC.term].indexOf(m) >= 0);
  function setRange() {
    const ms = termMonths(), inT = EC.d.filter(x => TM[EC.term].indexOf(+x.slice(5, 7)) >= 0).sort();
    if (!ms.length) return;
    const lm = ms[ms.length - 1];
    $('#eFrom').value = inT.length ? inT[0] : ms[0][0] + '-' + pad(ms[0][1]) + '-01';
    $('#eTo').value = inT.length ? inT[inT.length - 1] : lm[0] + '-' + pad(lm[1]) + '-' + pad(new Date(lm[0], lm[1], 0).getDate());
  }
  function drawCal() {
    const sel = new Set(EC.d);
    $('#eCal').innerHTML = termMonths().map(([y, m]) => {
      const first = new Date(y, m - 1, 1), last = new Date(y, m, 0).getDate();
      let h = '<div class="cal"><h4>' + y + '년 ' + m + '월</h4><div class="cg">' + W.split('').map(x => '<span class="h">' + x + '</span>').join('');
      for (let i = 0; i < first.getDay(); i++) h += '<span></span>';
      for (let d = 1; d <= last; d++) {
        const s = y + '-' + pad(m) + '-' + pad(d), hol = S.HOLS.get(s), wd = new Date(y, m - 1, d).getDay();
        h += '<button type="button" data-day="' + s + '" class="' + (sel.has(s) && !hol ? 'on' : EC.days.indexOf(wd) >= 0 ? 'wd' : '') + '"' + (hol ? ' disabled title="' + esc(hol) + '"' : '') + ' aria-pressed="' + (sel.has(s) && !hol) + '">' + d + '</button>';
      }
      return h + '</div></div>';
    }).join('');
    const real = EC.d.filter(x => !S.HOLS.has(x) && TM[EC.term].indexOf(+x.slice(5, 7)) >= 0);
    $('#eCount').textContent = '총 ' + real.length + '회 (' + termMonths().map(([y, m]) => m + '월 ' + real.filter(x => +x.slice(5, 7) === m).length + '회').join(' · ') + ')';
  }
  function openEditor(id) {
    const src = STATE.classes.find(c => c.id === id);
    ECnew = !src;
    EC = src ? JSON.parse(JSON.stringify(src)) : { id: 'n' + Date.now().toString(36), n: '', g: 'use', st: '', ab: '', who: '', term: MON === '2' ? 'feb' : 'jan', days: [], s: '10:00', e: '12:00', d: [], core: false, cap: 6, fee: 0 };
    if (!TM[EC.term]) EC.term = 'jan';
    $('#dlgT').textContent = ECnew ? '반 추가' : '반 수정';
    $('#eN').value = EC.n; $('#eWho').value = EC.who || ''; $('#eG').value = EC.g; $('#eS').value = EC.s; $('#eE').value = EC.e;
    $('#eTerm').value = EC.term; $('#eCap').value = +EC.cap || ''; $('#eFee').value = +EC.fee || ''; feeHint(); $('#eHl').value = EC.hl || ''; $('#eNote').value = EC.note || '';
    $('#eG').disabled = !!EC.core;
    document.querySelectorAll('#eDays input').forEach(i => { i.checked = EC.days.indexOf(+i.value) >= 0; });
    setRange();
    const del = $('#eDel'); del.hidden = ECnew; del.disabled = !!EC.core; delArm = false;
    del.textContent = EC.core ? '길찾기에 쓰는 반은 지울 수 없어요' : '반 삭제';
    $('#eMake2').hidden = ECnew || EC.term !== 'jan' || !!STATE.classes.find(c => c.id === EC.id + 'f') || /f$/.test(EC.id);
    $('#eErr').textContent = '';
    drawCal();
    dlg.showModal(); $('#eN').focus();
  }
  function feeHint() { const v = parseInt($('#eFee').value, 10) || 0; $('#eFeeTxt').textContent = v ? won(v) + ' — 접수 화면에 이 반 교육비로 나와요.' : '비워 두면 학부모 화면에 교육비가 나오지 않아요.'; }
  $('#eFee').addEventListener('input', feeHint);
  $('#showFee').addEventListener('change', e => { STATE.showFee = e.target.checked; markDirty(); rebuild(); toast(e.target.checked ? '학부모 화면에 교육비를 보여 줘요. 저장을 눌러 주세요.' : '학부모 화면에서 교육비를 숨겨요. 저장을 눌러 주세요.'); });
  $('#eTerm').addEventListener('change', () => { EC.term = $('#eTerm').value; setRange(); drawCal(); });
  $('#eDays').addEventListener('change', () => { EC.days = [...document.querySelectorAll('#eDays input:checked')].map(i => +i.value); drawCal(); });
  $('#eCal').addEventListener('click', e => {
    const b = e.target.closest('button[data-day]'); if (!b || b.disabled) return;
    const s = b.dataset.day, i = EC.d.indexOf(s);
    if (i >= 0) EC.d.splice(i, 1); else EC.d.push(s);
    EC.d.sort(); drawCal();
  });
  $('#eFill').addEventListener('click', () => {
    const f = $('#eFrom').value, t = $('#eTo').value;
    if (!okIso(f) || !okIso(t) || f > t) { $('#eErr').textContent = '기간의 시작일과 끝일을 확인해 주세요.'; return; }
    if (!EC.days.length) { $('#eErr').textContent = '요일을 먼저 골라 주세요.'; return; }
    const keep = EC.d.filter(x => x < f || x > t), add = [];
    for (let s = f; s <= t; s = addDay(s)) if (EC.days.indexOf(wdOf(s)) >= 0 && !S.HOLS.has(s) && TM[EC.term].indexOf(+s.slice(5, 7)) >= 0) add.push(s);
    EC.d = [...new Set(keep.concat(add))].sort();
    $('#eErr').textContent = ''; drawCal();
  });
  $('#eOk').addEventListener('click', () => {
    const n = $('#eN').value.trim(), s = $('#eS').value, e = $('#eE').value, cap = Math.max(0, Math.min(99, parseInt($('#eCap').value, 10) || 0)), fee = Math.max(0, Math.min(10000000, parseInt($('#eFee').value, 10) || 0));
    if (!n) { $('#eErr').textContent = '반 이름을 적어 주세요.'; $('#eN').focus(); return; }
    if (!/^\d\d:\d\d$/.test(s) || !/^\d\d:\d\d$/.test(e) || s >= e) { $('#eErr').textContent = '끝 시간이 시작 시간보다 늦어야 해요.'; return; }
    if (!EC.days.length) { $('#eErr').textContent = '요일을 하나 이상 골라 주세요.'; return; }
    const hl = $('#eHl').value.trim(), note = $('#eNote').value.trim();
    if (hl) EC.hl = hl; else delete EC.hl;
    if (note) EC.note = note; else delete EC.note;
    Object.assign(EC, { n, who: $('#eWho').value.trim(), g: EC.core ? EC.g : $('#eG').value, s, e, term: $('#eTerm').value, cap, fee });
    EC.d = EC.d.filter(x => okIso(x) && TM[EC.term].indexOf(+x.slice(5, 7)) >= 0).sort();
    const i = STATE.classes.findIndex(c => c.id === EC.id);
    if (i >= 0) STATE.classes[i] = EC; else STATE.classes.push(EC);
    dlg.close(); markDirty(); rebuild();
    toast('적용했어요. 저장을 눌러야 학부모 화면에 반영돼요.');
  });
  $('#eMake2').addEventListener('click', () => {
    const src = STATE.classes.find(c => c.id === EC.id); if (!src) return;
    const m2 = STATE.months.find(([y, m]) => TM.feb.indexOf(m) >= 0), d = [];
    if (m2) for (let s = m2[0] + '-' + pad(m2[1]) + '-01'; +s.slice(5, 7) === m2[1]; s = addDay(s)) if (src.days.indexOf(wdOf(s)) >= 0 && !S.HOLS.has(s)) d.push(s);
    const copy = Object.assign(JSON.parse(JSON.stringify(src)), { id: src.id + 'f', term: 'feb', d, core: false });
    STATE.classes.splice(STATE.classes.indexOf(src) + 1, 0, copy);
    markDirty(); rebuild(); MON = '2'; syncTabs(); tt();
    openEditor(copy.id); toast('2월반을 만들었어요. 2월 수업 날짜를 확인해 주세요.');
  });
  $('#eDel').addEventListener('click', () => {
    if (!EC || EC.core) return;
    if (!delArm) { delArm = true; $('#eDel').textContent = '한 번 더 누르면 삭제돼요'; return; }
    STATE.classes = STATE.classes.filter(c => c.id !== EC.id);
    dlg.close(); markDirty(); rebuild(); toast('반을 지웠어요. 저장을 눌러야 반영돼요.');
  });

  /* 휴강일 창 */
  let HC = [];
  function drawHol() {
    $('#hList').innerHTML = HC.map((h, i) => '<div class="hr-row" data-i="' + i + '"><input class="form-control" type="date" data-k="f" aria-label="시작일" value="' + esc(h.f) + '"><input class="form-control" type="date" data-k="t" aria-label="끝일" value="' + esc(h.t || h.f) + '"><input class="form-control" type="text" data-k="l" aria-label="이름" placeholder="예: 설 연휴" value="' + esc(h.l || '') + '"><button class="btn btn-outline-danger btn-sm" type="button" data-hdel="' + i + '">삭제</button></div>').join('') || '<p class="small text-secondary mb-0">휴강일이 없어요.</p>';
  }
  $('#hList').addEventListener('input', e => { const row = e.target.closest('.hr-row'); if (row) HC[+row.dataset.i][e.target.dataset.k] = e.target.value; });
  $('#hList').addEventListener('click', e => { const b = e.target.closest('[data-hdel]'); if (b) { HC.splice(+b.dataset.hdel, 1); drawHol(); } });
  $('#hAdd').addEventListener('click', () => { const m = STATE.months[0], s = m[0] + '-' + pad(m[1]) + '-01'; HC.push({ f: s, t: s, l: '' }); drawHol(); });
  $('#hOk').addEventListener('click', () => {
    for (const h of HC) { if (!okIso(h.f)) { $('#hErr').textContent = '시작일을 모두 채워 주세요.'; return; } if (!okIso(h.t)) h.t = h.f; if (h.t < h.f) { $('#hErr').textContent = '끝일이 시작일보다 빠른 줄이 있어요.'; return; } h.l = (h.l || '').trim() || '휴강'; }
    STATE.holidays = HC.slice().sort((a, b) => a.f < b.f ? -1 : 1);
    hdlg.close(); markDirty(); rebuild(); toast('휴강일을 바꿨어요. 저장을 눌러야 반영돼요.');
  });
  document.querySelectorAll('dialog [data-close]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));
  function syncTabs() {
    document.querySelectorAll('#mtabs button').forEach(b => b.classList.toggle('active', b.dataset.m === MON));
    document.querySelectorAll('#chips button').forEach(b => b.classList.toggle('active', b.dataset.f === FILTER));
  }

  /* ---------- 이벤트 ---------- */
  function logout(msg) {
    PW = ''; ss.set(PWK, '');
    $('#adminApp').hidden = true; $('#loginBox').hidden = false; $('#logoutBtn').hidden = true;
    if (msg) { const e = $('#loginErr'); e.textContent = msg; e.hidden = false; }
  }
  $('#loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    const pw = $('#pw').value, err = $('#loginErr'), btn = $('#loginBtn');
    if (!pw) return;
    btn.disabled = true; btn.textContent = '확인하는 중…'; err.hidden = true;
    try {
      if (await login(pw)) { $('#pw').value = ''; await enter(); }
      else { err.textContent = '비밀번호가 맞지 않아요.'; err.hidden = false; }
    } catch (x) {
      err.textContent = x.message === 'nopw' ? '구글 앱스 스크립트에 ADMIN_PASSWORD가 아직 설정되지 않았어요. 설치 안내를 확인해 주세요.' : '서버에 연결하지 못했어요. config.js의 주소를 확인해 주세요.';
      err.hidden = false;
    }
    btn.disabled = false; btn.textContent = '로그인';
  });
  $('#logoutBtn').addEventListener('click', () => logout(''));
  document.addEventListener('click', e => {
    const t = e.target.closest('button,a'); if (!t || t.closest('dialog')) return;
    if (t.dataset.tab) {
      document.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('active', b === t));
      $('#tab-regs').hidden = t.dataset.tab !== 'regs'; $('#tab-tt').hidden = t.dataset.tab !== 'tt';
      if (t.dataset.tab === 'tt') tt();
      return;
    }
    if (t.dataset.edit) { openEditor(t.dataset.edit); return; }
    if (t.dataset.f) { FILTER = t.dataset.f; syncTabs(); tt(); return; }
    if (t.dataset.m) { MON = t.dataset.m; syncTabs(); tt(); return; }
    const act = t.dataset.act;
    if (act === 'add') { openEditor(null); return; }
    if (act === 'hol') { HC = JSON.parse(JSON.stringify(STATE.holidays)); $('#hErr').textContent = ''; drawHol(); hdlg.showModal(); return; }
    if (act === 'save') { saveSchedule(); return; }
    if (act === 'rcAdd') { STATE.regular.courses.push({ id: 'c' + Date.now().toString(36), n: '새 과정', g: 'code', cnt: 4, fee: 0 }); markDirty(); rebuild(); return; }
    if (act === 'rsAdd') { STATE.regular.slots.push({ id: 's' + Date.now().toString(36), day: 1, s: '16:00', cap: 6 }); markDirty(); rebuild(); return; }
    if (act === 'rcDel' || act === 'rsDel') {
      if (t.dataset.arm !== '1') { t.dataset.arm = '1'; t.textContent = '정말?'; setTimeout(() => { if (t.isConnected) { t.dataset.arm = ''; t.textContent = '삭제'; } }, 4000); return; }
      STATE.regular[act === 'rcDel' ? 'courses' : 'slots'].splice(+t.dataset.i, 1); markDirty(); rebuild(); toast('지웠어요. 저장을 눌러야 반영돼요.'); return;
    }
    if (t.hasAttribute('data-more')) { const no = t.closest('tr').dataset.no, d = document.querySelector('[data-detail="' + CSS.escape(no) + '"]'); d.hidden = !d.hidden; t.textContent = d.hidden ? '자세히' : '접기'; return; }
    if (t.hasAttribute('data-del')) {
      const no = t.closest('tr').dataset.no;
      if (t.dataset.arm !== '1') { t.dataset.arm = '1'; t.textContent = '정말 삭제'; setTimeout(() => { if (t.isConnected) { t.dataset.arm = ''; t.textContent = '삭제'; } }, 4000); return; }
      WS.call({ action: 'remove', pw: PW, no }).then(r => { if (r && r.ok) { ROWS = ROWS.filter(x => x.no !== no); loadRegs(); toast(no + ' 접수를 지웠어요.'); } else toast('지우지 못했어요.'); });
    }
  });
  $('#regBody').addEventListener('change', async e => {
    const tr = e.target.closest('tr'); if (!tr) return;
    const no = tr.dataset.no;
    if (e.target.matches('[data-status]')) { if (await update(no, { status: e.target.value })) { toast(no + ' 상태를 "' + e.target.value + '"(으)로 바꿨어요.'); loadRegs(); } }
    if (e.target.matches('[data-memo]')) { if (await update(no, { memo: e.target.value })) toast('메모를 저장했어요.'); }
  });
  ['#q', '#fCls', '#fSt'].forEach(s => $(s).addEventListener('input', renderRegs));
  $('#reloadBtn').addEventListener('click', () => loadRegs());
  $('#copyBtn').addEventListener('click', async () => { if (await WS.copyText(tsv())) toast('복사했어요. 엑셀이나 구글 시트에 붙여 넣으세요.'); else toast('복사하지 못했어요. 구글 시트에서 바로 보셔도 돼요.'); });
  addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  (async function start() {
    WS.navToggle(); WS.demoBanner();
    $('#chips').innerHTML = CHIPS.map(([k, l]) => '<button type="button" class="btn btn-outline-secondary btn-sm' + (k === 'all' ? ' active' : '') + '" data-f="' + k + '">' + l + '</button>').join('');
    if (WS.DEMO) $('#pwHint').textContent = '데모 모드 비밀번호: ' + WS.DEMO_PW;
    const saved = ss.get(PWK);
    if (saved) { try { if (await login(saved)) { await enter(); return; } } catch (e) {} ss.set(PWK, ''); }
    $('#pw').focus();
  })();
})();
