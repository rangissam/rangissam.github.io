/* 관리자 페이지 — 접수 현황, 시간표 편집 */
(function () {
  const { $, esc, S, W, WORDER, pad, addDay, wdOf, okIso, fmt, md, GC, GN2, TL, TM, STATUS, won } = WS;
  /* 알림: 학생 창이 열려 있으면 창 위에 보이게 */
  function toast(m) {
    WS.toast(m);
    const t = document.getElementById('toast'), d = document.getElementById('sdlg');
    if (!t) return;
    const host = d && d.open ? d : document.body;
    if (t.parentNode !== host) host.appendChild(t);
  }
  /* 자격증반처럼 학생별 수업 설정이 있으면 그 수업료(1회 × 횟수)로 계산해요 */
  const clsFee = (r, id) => { const f = window.Roster ? Roster.planFee(r, id) : null; return f != null ? f : S.CL[id].fee; };
  const feeOf = r => (r.ids || []).reduce((a, id) => a + (S.CL[id] ? clsFee(r, id) : WS.regFee(id)), 0);
  const PWK = 'ws27-admin-pw', DK = 'ws27-admin-draft';
  let PW = '';
  let ROWS = [], TESTS = [];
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
    TESTS = r.tests || [];
    const cnt = {};
    ROWS.forEach(x => { if (x.status !== '취소' && x.status !== '대기') (x.ids || []).forEach(id => { cnt[id] = (cnt[id] || 0) + 1; }); });
    S.counts = cnt;
    renderRegs(); renderTests(); if (window.Roster) Roster.render();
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
      (!q || [r.no, r.name, r.phone, r.school, r.guardian, r.classes, r.memo].join(' ').toLowerCase().indexOf(q) >= 0));
  }
  function when(iso) { if (!iso) return ''; const d = new Date(iso); if (isNaN(d)) return String(iso); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  const tagOf = (re, s) => (re.exec(s || '') || [])[1] || '';
  const RE_PAY = /\[결제 방법: ([^\]]+)\]/, RE_CERT = /\[준비 자격증: ([^\]]+)\]/, RE_TOOL = /\[배울 프로그램: ([^\]]+)\]/;
  const clsName = id => S.CL[id] ? S.CL[id].nm : WS.regLabel(id);
  /* 메모 기록: 서버 기록 + (기록이 생기기 전에 적어 둔) 기존 메모 */
  function histOf(r) {
    const h = (r.hist || []).slice().reverse();
    if (r.memo && !h.some(x => x.kind === '메모' || x.kind === '기존 메모')) h.push({ at: r.upd || r.at, kind: '기존 메모', text: r.memo });
    return h.sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
  }
  function lastNote(r) { const h = histOf(r).filter(x => x.kind === '메모' || x.kind === '기존 메모'); return h.length ? h[0] : null; }
  function renderRegs() {
    const okFee = ROWS.filter(r => r.status === '등록 확정').reduce((a, r) => a + feeOf(r), 0);
    $('#statusSum').innerHTML = '<span class="badge text-bg-dark fs-6">전체 ' + ROWS.length + '건</span>' + STATUS.map(s => { const n = ROWS.filter(r => r.status === s).length; return '<span class="badge ' + stBadge(s) + ' fs-6">' + s + ' ' + n + '</span>'; }).join('') + '<span class="badge text-bg-light border fs-6">등록 확정 교육비 합계 ' + won(okFee) + '</span>';
    $('#classStats').innerHTML = S.state.classes.map(c => {
      const k = S.CL[c.id], n = S.counts[c.id] || 0, ok = ROWS.filter(r => r.status === '등록 확정' && (r.ids || []).indexOf(c.id) >= 0).length, wt = ROWS.filter(r => r.status === '대기' && (r.ids || []).indexOf(c.id) >= 0).length;
      const pct = k.cap ? Math.min(100, Math.round(n / k.cap * 100)) : 0;
      return '<div class="stat-card"><b><span class="nmb" style="--c:' + (GC[k.g] || GC.use) + '"><i></i>' + esc(k.nm) + '</span></b><span class="num">' + n + '</span><span class="text-secondary small">' + (k.cap ? ' / 정원 ' + k.cap + '명' : '명') + (k.closed ? ' · <b class="text-dark">수동 마감</b>' : '') + ' · 확정 ' + ok + (wt ? ' · <b class="text-warning-emphasis">대기 ' + wt + '</b>' : '') + '</span>' +
        (k.cap ? '<div class="progress mt-1" role="progressbar" aria-label="정원 대비" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100" style="height:6px"><div class="progress-bar' + (n >= k.cap ? ' bg-danger' : '') + '" style="width:' + pct + '%"></div></div>' : '') + '</div>';
    }).join('') + (S.REG ? S.REG.slots.map(x => {
      const n = S.counts['R:' + x.id] || 0, pct = x.cap ? Math.min(100, Math.round(n / x.cap * 100)) : 0;
      return '<div class="stat-card"><b><span class="nmb" style="--c:#8a5442"><i></i>정규 ' + esc(WS.regSlotTxt(x)) + '</span></b><span class="num">' + n + '</span><span class="text-secondary small">' + (x.cap ? ' / 정원 ' + x.cap + '명' : '명') + (x.closed ? ' · <b class="text-dark">수동 마감</b>' : '') + '</span>' +
        (x.cap ? '<div class="progress mt-1" style="height:6px"><div class="progress-bar' + (n >= x.cap ? ' bg-danger' : '') + '" style="width:' + pct + '%"></div></div>' : '') + '</div>';
    }).join('') : '');
    const list = filtered();
    $('#regCount').textContent = list.length === ROWS.length ? '접수 ' + ROWS.length + '건' : '조건에 맞는 접수 ' + list.length + '건 / 전체 ' + ROWS.length + '건';
    $('#regBody').innerHTML = list.map(r => {
      const cls = (r.ids || []).map(id => '<span class="badge text-bg-light border me-1 mb-1">' + esc(clsName(id)) + '</span>').join('');
      const pay = tagOf(RE_PAY, r.memoParent), cert = tagOf(RE_CERT, r.classes), tool = tagOf(RE_TOOL, r.classes);
      const ln = lastNote(r), hn = histOf(r).length;
      return '<tr class="' + (r.status === '취소' ? 'st-cancel' : '') + '" data-no="' + esc(r.no) + '"><td class="text-nowrap"><b>' + esc(r.no) + '</b><br><small class="text-secondary">' + esc(when(r.at)) + '</small></td>' +
        '<td><button type="button" class="btn btn-link p-0 fw-bold text-start stu-open" data-open="' + esc(r.no) + '" title="학생 정보·메모 열기">' + esc(r.name) + '</button> <span class="text-secondary">' + esc(r.grade) + '</span>' + (r.school ? '<br><small class="text-secondary">' + esc(r.school) + '</small>' : '') + '</td>' +
        '<td class="text-nowrap"><a href="tel:' + esc(String(r.phone || '').replace(/[^0-9]/g, '')) + '">' + esc(r.phone) + '</a>' + (r.guardian ? '<br><small class="text-secondary">' + esc(r.guardian) + '</small>' : '') + '</td>' +
        '<td style="min-width:180px">' + cls + (pay ? '<div class="small mt-1"><span class="badge text-bg-light border">' + esc(pay) + '</span></div>' : '') + (cert ? '<div class="small fw-bold mt-1">준비 자격증: ' + esc(cert) + '</div>' : '') + (tool ? '<div class="small fw-bold mt-1">배울 프로그램: ' + esc(tool) + '</div>' : '') + '</td>' +
        '<td class="text-nowrap">' + (feeOf(r) ? won(feeOf(r)) : '<span class="text-secondary">-</span>') + '</td>' +
        '<td><select class="form-select form-select-sm" data-status aria-label="상태">' + STATUS.map(s => '<option' + (s === r.status ? ' selected' : '') + '>' + s + '</option>').join('') + '</select></td>' +
        '<td style="min-width:180px;max-width:260px"><button type="button" class="memo-peek" data-open="' + esc(r.no) + '">' + (ln ? '<span class="mp-t">' + esc(ln.text) + '</span><small>' + esc(when(ln.at)) + (hn > 1 ? ' · 기록 ' + hn + '개' : '') + '</small>' : '<span class="text-secondary">+ 메모 쓰기</span>') + '</button></td>' +
        '<td class="text-nowrap"><button class="btn btn-link btn-sm p-0" type="button" data-open="' + esc(r.no) + '">자세히</button><br><button class="btn btn-link btn-sm p-0 text-danger" type="button" data-del>삭제</button></td></tr>';
    }).join('') || '<tr><td colspan="8" class="text-secondary py-4 text-center">' + (ROWS.length ? '조건에 맞는 접수가 없어요.' : '아직 접수가 없어요.') + '</td></tr>';
    if (SD.no && sdlg.open) drawStu();
  }
  function oldServer(r) { return r && r.error === 'unknown'; }
  async function update(no, fields) {
    const r = await WS.call(Object.assign({ action: 'update', pw: PW, no }, fields));
    if (!r || !r.ok) { toast(oldServer(r) ? 'Code.gs를 새 버전으로 배포해 주세요.' : '저장하지 못했어요. 새로고침 후 다시 해 주세요.'); return false; }
    const row = ROWS.find(x => x.no === no); if (row) Object.assign(row, fields);
    return true;
  }
  function tsv() {
    const head = ['접수번호', '접수일시', '상태', '학생 이름', '학년', '학교', '보호자 연락처', '보호자 성함', '희망 반', '교육비 합계', '문의 사항', '관리자 메모'];
    const clean = v => String(v == null ? '' : v).replace(/[\t\r\n]+/g, ' ');
    return [head.join('\t')].concat(filtered().map(r => [r.no, when(r.at), r.status, r.name, r.grade, r.school, r.phone, r.guardian, (r.ids || []).map(clsName).join(', '), feeOf(r), r.memoParent, r.memo].map(clean).join('\t'))).join('\n');
  }

  /* ---------- 학생 창 (정보 · 반 변경 · 메모 기록) ---------- */
  const SD = { no: '', pick: null, arm: false };
  const sdlg = document.createElement('dialog');
  sdlg.id = 'sdlg'; sdlg.className = 'stu-dlg'; sdlg.setAttribute('aria-labelledby', 'sdT');
  document.body.appendChild(sdlg);
  const css = document.createElement('style');
  css.textContent = '.stu-dlg{width:min(820px,96vw);max-height:92vh;border:0;border-radius:18px;padding:0;box-shadow:0 20px 60px rgba(0,0,0,.25)}.stu-dlg::backdrop{background:rgba(30,20,15,.45)}' +
    '.stu-dlg .sd-head{position:sticky;top:0;background:#fff;z-index:2;display:flex;align-items:center;gap:.75rem;padding:1rem 1.25rem;border-bottom:1px solid #eee}.stu-dlg .sd-head h2{font-size:1.25rem;font-weight:800;margin:0}.stu-dlg .sd-body{padding:1.1rem 1.25rem 1.4rem}' +
    '.stu-dlg h3{font-size:1rem;font-weight:800;margin:1.25rem 0 .5rem}.stu-dlg h3:first-child{margin-top:0}.sd-kv{display:grid;grid-template-columns:7rem 1fr;gap:.35rem .75rem;margin:0;font-size:.95rem}.sd-kv dt{color:#86685b;font-weight:600}.sd-kv dd{margin:0}' +
    '.sd-cls{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:.4rem}.sd-cls label{display:flex;gap:.5rem;align-items:flex-start;border:1px solid #e6ddd5;border-radius:10px;padding:.45rem .6rem;cursor:pointer;font-size:.9rem;line-height:1.35}.sd-cls label:has(input:checked){border-color:#e95420;background:#fff4ee}.sd-cls small{display:block;color:#86685b}.sd-cls .full{color:#c0392b;font-weight:700}' +
    '.sd-msg{font-size:.92rem;line-height:1.55;background:#fffdf9}.sd-memo{min-height:110px;font-size:1rem}.sd-hist{list-style:none;padding:0;margin:.75rem 0 0;max-height:300px;overflow:auto;border-top:1px solid #f0e8e2}.sd-hist li{padding:.6rem .2rem;border-bottom:1px solid #f0e8e2}.sd-hist .hk{font-size:.75rem;font-weight:800;padding:.1rem .45rem;border-radius:999px;margin-right:.4rem;background:#f3ece6;color:#8a5442}.sd-hist .hk.memo{background:#fff1d6;color:#9a5b00}.sd-hist .hk.cls{background:#e8e8fa;color:#00009D}.sd-hist .ht{white-space:pre-wrap;margin-top:.25rem}.sd-hist time{font-size:.8rem;color:#86685b}' +
    '.memo-peek{display:block;width:100%;text-align:left;background:#faf7f4;border:1px dashed #d9c7b9;border-radius:8px;padding:.35rem .5rem;font-size:.85rem;line-height:1.35;color:inherit}.memo-peek:hover{border-color:#e95420;background:#fff4ee}.memo-peek .mp-t{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;white-space:pre-wrap}.memo-peek small{display:block;color:#86685b;margin-top:.15rem}.stu-open{font-size:1rem;text-decoration:underline;text-underline-offset:3px}';
  document.head.appendChild(css);
  const rowOf = no => ROWS.find(x => x.no === no);
  /* 접수 안내 메시지 4종: 계좌이체 / 카드결제 / 대기 접수 / 정규 시간 신청 */
  const MSG_KINDS = [['bank', '계좌이체'], ['card', '카드결제'], ['wait', '대기 접수'], ['reg', '정규 시간'], ['done', '수강 확정'], ['test', '진단평가 링크']];
  function msgKind(r) {
    if (r.status === '등록 확정') return 'done';
    if (r.status === '대기') return 'wait';
    if ((r.ids || []).some(id => /^(R|C):/.test(String(id)))) return 'reg';
    return /카드/.test(tagOf(RE_PAY, r.memoParent)) ? 'card' : 'bank';
  }
  const ABSENT = '■ 결석 및 보강 안내\n- 결석 시 반드시 1일 전까지 사전 연락을 주셔야 보강이 가능합니다.\n- 보강은 수업 기간 중 1회에 한해 가능합니다.\n- 사전 연락 없는 무단결석은 보강이 어렵습니다.\n- 보강 시간은 협의하여 조율합니다.';
  const FIRSTCLS = '✏️ 첫 수업 안내\n· 첫 수업 전에 간단한 진단평가로 아이 수준을 확인하고, 입문·활용 단계에 맞춰 수업합니다. 수업 시작 전에 진단평가 링크를 보내 드리겠습니다.';
  const BOOK = '■ 교재 안내\n- 별도 교재 없이 원장이 직접 구성한 전용 웹앱을 활용하여 이론 학습부터 실습까지 체계적으로 진행합니다.';
  const wonTxt = n => n ? n.toLocaleString('ko-KR') + '원' : '상담 후 안내';
  function clsBlock(id, withFee, r) {
    const k = S.CL[id]; if (!k) return '';
    /* 학생별 수업 설정(자격증반)이 있으면 그 학생의 과정과 날짜로 안내해요 */
    const p = window.Roster && Roster.planOf(r, id);
    if (p) return '- 수업과정 : ' + k.nm + (p.c ? ' - ' + p.c : '') + '\n- 수업일자 : ' + p.d.map(WS.fmt).join(', ') + ' (총 ' + p.d.length + '회)\n- 수업시간 : ' + k.day + ' ' + k.t + (withFee ? '\n- 수업료 : ' + wonTxt(Roster.planFee(r, id)) + (p.u ? ' (' + p.d.length + '회 × ' + wonTxt(+p.u) + ')' : '') : '');
    const iso = k.iso || [], cert = WS.isCert(id);
    const days = iso.length ? iso.map(WS.fmt).join(', ') + (cert ? '' : ' (총 ' + iso.length + '회)') : '수업일 협의';
    return '- 수업과정 : ' + k.nm + '\n- 수업일자 : ' + days + (cert ? '\n  (자격증 종류에 따라 준비 횟수가 정해집니다)' : '') + '\n- 수업시간 : ' + k.day + ' ' + k.t + (withFee ? '\n- 수업료 : ' + wonTxt(k.fee) : '');
  }
  function msgOf(r, kind) {
    kind = kind || msgKind(r);
    const win = (r.ids || []).filter(id => S.CL[id]);
    if (kind === 'test') return testMsg(r);
    if (kind === 'done') {
      const cs = (r.ids || []).filter(id => String(id).slice(0, 2) === 'C:').map(id => WS.regCourse(String(id).slice(2))).filter(Boolean);
      const slots = (r.ids || []).filter(id => String(id).slice(0, 2) === 'R:').map(id => WS.regSlotTxt(WS.regSlot(String(id).slice(2)))).filter(Boolean).join(', ');
      const body = win.map(id => clsBlock(id, false, r)).concat(cs.map(c => '- 수업과정 : 정규 ' + c.n + '\n- 수업시간 : ' + (slots || '협의') + '\n- 수업횟수 : ' + (c.cnt ? '총 ' + c.cnt + '회' : '협의') + '\n- 수업 시작일 : 따로 안내드린 날짜')).join('\n\n');
      return '[수강 확정 안내]\n\n안녕하세요.\n랑이쌤컴퓨터입니다.\n\n결제가 확인되어 ' + r.name + ' 학생의 윈터스쿨 수업이 확정되었습니다.\n신청해 주셔서 감사합니다.\n\n■ 확정된 수업\n' + body + '\n\n' + FIRSTCLS +
        '\n\n' + ABSENT + '\n\n첫 수업에서 반갑게 만나겠습니다.\n감사합니다.';
    }
    if (kind === 'wait') {
      return '[방학특강 대기 접수 안내]\n\n안녕하세요.\n랑이쌤컴퓨터입니다.\n\n' + r.name + ' 학생이 신청하신 반의 정원이 모두 차서 대기로 접수되었습니다.\n\n■ 대기 접수 내용\n' + win.map(id => clsBlock(id, false, r)).join('\n\n') +
        '\n\n■ 안내 사항\n- 미결제자가 생기면 바로 연락드리겠습니다.\n- 자리가 확정된 후 결제 안내를 드리니, 지금은 결제하지 않으셔도 됩니다.\n- 시간이 맞지 않으시면 정규 시간표에서 가능한 시간으로도 신청하실 수 있습니다.\n\n기다려 주셔서 감사합니다.';
    }
    if (kind === 'reg') {
      const cs = (r.ids || []).filter(id => String(id).slice(0, 2) === 'C:').map(id => WS.regCourse(String(id).slice(2))).filter(Boolean);
      const slots = (r.ids || []).filter(id => String(id).slice(0, 2) === 'R:').map(id => WS.regSlotTxt(WS.regSlot(String(id).slice(2)))).filter(Boolean).join(', ');
      const body = cs.length ? cs.map(c => '- 수업과정 : 정규 ' + c.n + '\n- 수업시간 : ' + (slots || '협의') + '\n- 수업횟수 : ' + (c.cnt ? '총 ' + c.cnt + '회' : '협의') + '\n- 수업료 : ' + wonTxt(c.fee)).join('\n\n') : '- 수업시간 : ' + (slots || '협의');
      return '[정규 수업 신청 확인]\n\n안녕하세요.\n랑이쌤컴퓨터입니다.\n\n' + r.name + ' 학생의 정규 시간 수업 신청이 접수되어 안내드립니다.\n\n■ 수업 안내\n' + body + '\n\n' + FIRSTCLS +
        '\n\n■ 안내 사항\n- 수업 시작일을 확인하여 다시 연락드리겠습니다.\n- 시작일이 정해지면 결제 방법을 함께 안내드립니다.\n- 결제가 완료되면 최종 접수가 확정됩니다.\n\n' + ABSENT + '\n\n감사합니다.';
    }
    const rc = (/현금영수증: ([^\]\/]+)/.exec(r.memoParent || '') || [])[1];
    const pay = kind === 'card'
      ? '■ 결제 안내\n- 결제 방법 : 비대면 카드결제\n- 카카오톡 결제선생으로 카드결제 링크를 보내드립니다.\n- 링크를 받으신 후 2일 이내에 결제 부탁드립니다.\n- 결제가 완료되면 최종 접수가 확정됩니다.'
      : '■ 결제 안내\n- 결제 방법 : 계좌이체\n- 입금 계좌 : SC제일은행 243-20-156687 (예금주 하승아)\n- 접수 후 2일 이내에 입금 부탁드립니다.\n- 현금영수증은 ' + (rc ? rc.trim() : (r.phone || '보호자 연락처')) + '(으)로 발행됩니다.\n- 결제가 완료되면 최종 접수가 확정됩니다.';
    return '[방학특강 접수 확인]\n\n안녕하세요.\n랑이쌤컴퓨터입니다.\n\n' + r.name + ' 학생의 윈터스쿨 접수가 확인되어 안내드립니다.\n\n■ 수업 안내\n' + win.map(id => clsBlock(id, true, r)).join('\n\n') +
      '\n\n' + FIRSTCLS + '\n\n' + BOOK + '\n\n' + pay + '\n\n' + ABSENT + '\n\n원활한 수업 운영을 위해 안내 사항을 확인 부탁드립니다.\n\n감사합니다.';
  }

  function openStu(no, kind) {
    const r = rowOf(no); if (!r) return;
    if (SD.no !== no) { SD.msg = ''; SD.msgNo = ''; SD.kind = msgKind(rowOf(no)); }
    if (kind) { SD.kind = kind; SD.msg = ''; SD.msgNo = ''; }
    SD.no = no; SD.pick = new Set((r.ids || []).filter(id => S.CL[id])); SD.arm = false;
    drawStu();
    if (!sdlg.open) sdlg.showModal();
    const m = $('#sdMemo'); if (m) m.focus();
  }
  function seat(id, r) {
    const k = S.CL[id], mine = (r.ids || []).indexOf(id) >= 0 && r.status !== '취소' && r.status !== '대기' ? 1 : 0;
    const n = (S.counts[id] || 0) - mine;
    return { n, cap: +k.cap || 0, full: !!k.cap && n >= k.cap };
  }
  function drawStu() {
    const r = rowOf(SD.no); if (!r) { sdlg.close(); return; }
    const memoDraft = $('#sdMemo') ? $('#sdMemo').value : '';
    if ($('#sdMsg') && $('#sdMsg').dataset.edited) { SD.msg = $('#sdMsg').value; SD.msgNo = SD.no; }
    const reg = (r.ids || []).filter(id => !S.CL[id]);
    const pay = tagOf(RE_PAY, r.memoParent), ask = String(r.memoParent || '').replace(RE_PAY, '').trim();
    const cert = tagOf(RE_CERT, r.classes), tool = tagOf(RE_TOOL, r.classes);
    const hs = histOf(r);
    const kindCls = k => k === '메모' || k === '기존 메모' ? 'memo' : k === '반 변경' ? 'cls' : '';
    sdlg.innerHTML = '<div class="sd-head"><h2 id="sdT">' + esc(r.name) + ' <span class="text-secondary fw-normal fs-6">' + esc(r.grade) + (r.school ? ' · ' + esc(r.school) : '') + '</span></h2><span class="badge ' + stBadge(r.status) + '">' + esc(r.status) + '</span><button type="button" class="btn btn-outline-secondary btn-sm ms-auto" data-sd="close">닫기 ✕</button></div>' +
      '<div class="sd-body">' +
      '<h3>학생 정보</h3><dl class="sd-kv">' +
      '<dt>접수번호</dt><dd>' + esc(r.no) + ' <span class="text-secondary small">' + esc(when(r.at)) + ' 접수</span></dd>' +
      '<dt>보호자</dt><dd><a href="tel:' + esc(String(r.phone || '').replace(/[^0-9]/g, '')) + '">' + esc(r.phone) + '</a>' + (r.guardian ? ' · ' + esc(r.guardian) : '') + '</dd>' +
      '<dt>교육비</dt><dd>' + (feeOf(r) ? won(feeOf(r)) : '-') + (pay ? ' · ' + esc(pay) : '') + '</dd>' +
      (cert ? '<dt>준비 자격증</dt><dd>' + esc(cert) + '</dd>' : '') + (tool ? '<dt>배울 프로그램</dt><dd>' + esc(tool) + '</dd>' : '') +
      '<dt>문의 사항</dt><dd>' + (ask ? esc(ask).replace(/\n/g, '<br>') : '<span class="text-secondary">없음</span>') + '</dd>' +
      (r.pick ? '<dt>길찾기 추천</dt><dd>' + esc(r.pick).replace(/\n/g, '<br>') + '</dd>' : '') + '</dl>' +
      '<h3>상태</h3><select class="form-select" id="sdSt" style="max-width:240px">' + STATUS.map(s => '<option' + (s === r.status ? ' selected' : '') + '>' + s + '</option>').join('') + '</select>' +
      '<h3>반 변경</h3>' +
      (reg.length ? '<p class="small mb-2">정규 시간 신청: ' + reg.map(id => '<span class="badge text-bg-light border me-1">' + esc(WS.regLabel(id)) + '</span>').join('') + '</p>' : '') +
      '<div class="sd-cls" id="sdCls">' + S.state.classes.map(c => {
        const k = S.CL[c.id], s = seat(c.id, r);
        return '<label><input class="form-check-input mt-1" type="checkbox" value="' + esc(c.id) + '"' + (SD.pick.has(c.id) ? ' checked' : '') + '><span><b>' + esc(k.nm) + '</b><small>' + esc(k.day + ' ' + k.t) + ' · ' + (s.cap ? '<span class="' + (s.full ? 'full' : '') + '">' + s.n + '/' + s.cap + '명' + (s.full ? ' 마감' : '') + '</span>' : s.n + '명') + '</small></span></label>';
      }).join('') + '</div>' +
      '<div class="d-flex align-items-center gap-2 mt-2"><button type="button" class="btn btn-primary btn-sm" data-sd="cls">반 변경 저장</button><span class="small text-secondary" id="sdClsMsg">체크를 바꾼 뒤 저장을 눌러 주세요. 바꾼 내용은 기록에 남아요.</span></div>' +
      (window.Roster ? Roster.planHTML(r) : '') +
      testSection(r) +
      '<h3>접수 안내 메시지</h3><div class="btn-group btn-group-sm mb-2" role="group" aria-label="메시지 종류">' + MSG_KINDS.map(([k, l]) => '<button type="button" class="btn ' + (k === SD.kind ? 'btn-primary' : 'btn-outline-primary') + '" data-sd="kind" data-k="' + k + '">' + l + '</button>').join('') + '</div>' +
      '<textarea class="form-control sd-msg" id="sdMsg" rows="12">' + esc(msgOf(r, SD.kind)) + '</textarea>' +
      '<div class="d-flex align-items-center gap-2 mt-2"><button type="button" class="btn btn-primary btn-sm" data-sd="copy">메시지 복사</button><span class="small text-secondary" id="sdMsgTip">복사해서 카카오톡이나 문자에 붙여 넣으세요. 보내기 전에 고쳐도 돼요.</span></div>' +
      '<h3>메모</h3><textarea class="form-control sd-memo" id="sdMemo" rows="4" maxlength="2000" placeholder="상담 내용, 결제 확인, 연락 기록 등을 적어 주세요."></textarea>' +
      '<div class="d-flex align-items-center gap-2 mt-2"><button type="button" class="btn btn-primary btn-sm" data-sd="note">메모 기록 추가</button><span class="small text-secondary" id="sdNoteMsg">Ctrl+Enter로도 저장돼요. 이전 기록은 지워지지 않아요.</span></div>' +
      '<h3>기록 <span class="text-secondary fw-normal small">' + hs.length + '개 · 최신순</span></h3>' +
      (hs.length ? '<ul class="sd-hist">' + hs.map(h => '<li><span class="hk ' + kindCls(h.kind) + '">' + esc(h.kind) + '</span><time>' + esc(when(h.at)) + '</time><div class="ht">' + esc(h.text) + '</div></li>').join('') + '</ul>' : '<p class="small text-secondary mb-0">아직 기록이 없어요.</p>') +
      '<div class="text-end mt-3"><button type="button" class="btn btn-outline-secondary" data-sd="close">닫기</button></div></div>';
    $('#sdMemo').value = memoDraft;
    if (SD.msg && SD.msgNo === SD.no) { $('#sdMsg').value = SD.msg; $('#sdMsg').dataset.edited = '1'; }
  }
  sdlg.addEventListener('change', async e => {
    const t = e.target;
    if (t.closest('#sdCls')) { t.checked ? SD.pick.add(t.value) : SD.pick.delete(t.value); SD.arm = false; return; }
    if (t.id === 'sdSt') {
      const no = SD.no;
      if (await update(no, { status: t.value })) { toast(no + ' 상태를 "' + t.value + '"(으)로 바꿨어요.'); await loadRegs(); }
    }
  });
  sdlg.addEventListener('keydown', e => { if (e.target.id === 'sdMemo' && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); addNote(); } });
  sdlg.addEventListener('click', e => {
    if (window.Roster && Roster.planClick(e)) return;
    const b = e.target.closest('[data-sd]'); if (!b) return;
    if (b.dataset.sd === 'close') sdlg.close();
    if (b.dataset.sd === 'note') addNote();
    if (b.dataset.sd === 'cls') saveCls(b);
    if (b.dataset.sd === 'copy') copyMsg();
    if (b.dataset.sd === 'plan') savePlan(b);
    if (b.dataset.sd === 'tIssue') testIssue(b);
    if (b.dataset.sd === 'tCopy') copyLink();
    if (b.dataset.sd === 'tSet') testIssue(b, b.dataset.set);
    if (b.dataset.sd === 'tReset') testReset(b);
    if (b.dataset.sd === 'tMsg') { SD.kind = 'test'; SD.msg = ''; SD.msgNo = ''; drawStu(); const ta = $('#sdMsg'); if (ta) ta.scrollIntoView({ block: 'center' }); }
    if (b.dataset.sd === 'kind') { SD.kind = b.dataset.k; SD.msg = ''; SD.msgNo = ''; const ta = $('#sdMsg'); if (ta) delete ta.dataset.edited; drawStu(); }
  });
  sdlg.addEventListener('close', () => { SD.no = ''; SD.msg = ''; SD.msgNo = ''; });
  sdlg.addEventListener('input', e => { if (window.Roster && Roster.planInput(e)) return; if (e.target.id === 'sdMsg') e.target.dataset.edited = '1'; });
  async function copyMsg() {
    const ta = $('#sdMsg'), tip = $('#sdMsgTip'); if (!ta) return;
    let ok = await WS.copyText(ta.value);
    if (!ok) { ta.focus(); ta.select(); try { ok = document.execCommand('copy'); } catch (e) { ok = false; } }
    if (tip) { tip.textContent = ok ? '복사했어요. 카카오톡이나 문자에 붙여 넣으세요.' : '복사가 안 되면 칸을 눌러 Ctrl+A, Ctrl+C로 복사해 주세요.'; tip.className = 'small ' + (ok ? 'text-success fw-bold' : 'text-danger fw-bold'); }
  }
  async function savePlan(btn) {
    const r = rowOf(SD.no); if (!r) return;
    const plan = Roster.planRead(sdlg, r), labels = {};
    Object.keys(plan).forEach(id => { if (S.CL[id]) labels[id] = S.CL[id].nm; });
    btn.disabled = true; btn.textContent = '저장 중…';
    const ok = await update(SD.no, { plan, labels });
    if (ok) {
      await loadRegs();
      const again = rowOf(SD.no);
      if (!again || !again.plan) toast('저장되지 않았어요. Code.gs를 새 버전으로 배포해 주세요.');
      else { toast('수업 설정을 저장했어요. 확정 시간표와 안내 메시지에 반영돼요.'); SD.msg = ''; SD.msgNo = ''; drawStu(); }
    } else { btn.disabled = false; btn.textContent = '수업 설정 저장'; const el = $('#plMsg'); if (el) { el.textContent = '저장되지 않았어요. 앱스 스크립트에 새 Code.gs를 붙여 넣고 "새 버전"으로 배포해 주세요.'; el.className = 'small text-danger fw-bold'; } }
  }
  async function addNote() {
    const ta = $('#sdMemo'), text = ta.value.trim(), no = SD.no;
    if (!text) { ta.focus(); return; }
    const btn = sdlg.querySelector('[data-sd="note"]'); btn.disabled = true; btn.textContent = '저장 중…';
    let r = null; try { r = await WS.call({ action: 'note', pw: PW, no, text }); } catch (x) { r = { ok: false, error: '연결 오류' }; }
    if (r && r.ok) { ta.value = ''; toast('메모를 기록했어요.'); await loadRegs(); }
    else {
      const m = oldServer(r) ? '저장되지 않았어요. 앱스 스크립트에 새 Code.gs를 붙여 넣고 "새 버전"으로 배포해야 메모 기록이 저장돼요.' : '메모를 저장하지 못했어요' + (r && r.error ? ' (' + r.error + ')' : '') + '. 잠시 뒤 다시 눌러 주세요.';
      toast(m); const el = $('#sdNoteMsg'); if (el) { el.textContent = m; el.className = 'small text-danger fw-bold'; }
      btn.disabled = false; btn.textContent = '메모 기록 추가';
    }
  }
  async function saveCls(btn) {
    const r = rowOf(SD.no); if (!r) return;
    const reg = (r.ids || []).filter(id => !S.CL[id]);
    const win = S.state.classes.map(c => c.id).filter(id => SD.pick.has(id));
    const before = (r.ids || []).filter(id => S.CL[id]);
    const msg = $('#sdClsMsg');
    if (win.join(',') === before.join(',')) { msg.textContent = '바뀐 반이 없어요.'; return; }
    if (!win.length && !reg.length) { msg.textContent = '반을 하나 이상 골라 주세요. 수강을 취소하려면 상태를 "취소"로 바꿔 주세요.'; return; }
    const full = win.filter(id => before.indexOf(id) < 0 && seat(id, r).full);
    if (full.length && !SD.arm) { SD.arm = true; msg.innerHTML = '<b class="text-danger">' + esc(full.map(clsName).join(', ')) + '</b>은(는) 정원이 찼어요. 그래도 바꾸려면 한 번 더 눌러 주세요.'; return; }
    const tags = [RE_CERT, RE_TOOL].map(re => { const m = re.exec(r.classes || ''); return m ? m[0] : ''; }).filter(String).join(' ');
    const label = reg.length ? String(r.classes || '') : win.map(id => S.CL[id].nm + ' (' + S.CL[id].day + ' ' + S.CL[id].t + ')').join(', ') + (tags ? ' ' + tags : '');
    btn.disabled = true; btn.textContent = '저장 중…';
    const ids = win.concat(reg);
    const ok = await update(SD.no, { ids, classes: label });
    if (ok) {
      await loadRegs();
      const again = rowOf(SD.no);
      if (again && (again.ids || []).join(',') !== ids.join(',')) toast('반이 바뀌지 않았어요. Code.gs를 새 버전으로 배포해 주세요.');
      else toast('반을 바꿨어요: ' + win.map(clsName).join(', '));
      SD.pick = new Set(((again || r).ids || []).filter(id => S.CL[id])); SD.arm = false;
      drawStu();
    } else { btn.disabled = false; btn.textContent = '반 변경 저장'; const el = $('#sdClsMsg'); if (el) { el.textContent = '저장되지 않았어요. 앱스 스크립트에 새 Code.gs를 붙여 넣고 "새 버전"으로 배포해 주세요.'; el.className = 'small text-danger fw-bold'; } }
  }

  /* ---------- 진단평가 ---------- */
  const SETS = { e: '초등용', m: '중학생용' };
  const SELF = ['못해요', '조금 알아요', '모두 알아요'];
  const testOf = no => TESTS.find(t => t.no === no) || null;
  const testUrl = t => new URL('test.html?c=' + t.code, location.href).href;
  const defSet = r => /^초/.test(String(r.grade || '').trim()) ? 'e' : 'm';
  const tState = t => !t ? '링크 없음' : t.status || '풀기 전';
  const tBadge = s => ({ '링크 없음': 'text-bg-light border', '풀기 전': 'text-bg-info', '푸는 중': 'text-bg-warning', '완료': 'text-bg-success' })[s] || 'text-bg-light';
  const isCoding = r => (r.ids || []).some(id => (S.CL[id] && S.CL[id].g === 'code') || /파이썬|코딩/.test(clsName(id)));
  function sumHTML(s) {
    return '<b>' + esc(s.level) + '</b>' + (s.basicNeed ? '<br><span class="badge text-bg-warning">컴퓨터 기초 먼저</span>' : '') + (s.kbNeed ? '<br><span class="badge text-bg-light border">기호 입력 연습</span>' : '');
  }
  function renderTests() {
    if (!$('#tBody')) return;
    const q = $('#tq').value.trim().toLowerCase(), fs = $('#tSt').value, fl = $('#tLv').value, py = $('#tPy').checked;
    const live = ROWS.filter(r => r.status !== '취소');
    const all = live.map(r => ({ r, t: testOf(r.no) }));
    $('#tSum').innerHTML = ['링크 없음', '풀기 전', '푸는 중', '완료'].map(s => '<span class="badge ' + tBadge(s) + ' fs-6">' + s + ' ' + all.filter(x => tState(x.t) === s && (!py || x.t || isCoding(x.r))).length + '</span>').join('');
    const list = all.filter(({ r, t }) => (!py || t || isCoding(r)) && (!fs || tState(t) === fs) && (!fl || (t && t.status === '완료' && t.sum.level === fl)) &&
      (!q || [r.name, r.grade, r.school, r.no].join(' ').toLowerCase().indexOf(q) >= 0));
    $('#tCount').textContent = '학생 ' + list.length + '명' + (py ? ' · 파이썬·코딩 반 신청자와 링크를 만든 학생만 보여요' : '');
    $('#tBody').innerHTML = list.map(({ r, t }) => {
      const st = tState(t), s = t && t.status === '완료' ? t.sum : null;
      const done = t ? (t.items || []).filter(x => x.a && (x.a.skip || 'ok' in x.a)).length : 0;
      return '<tr><td><button type="button" class="btn btn-link p-0 fw-bold text-start stu-open" data-open="' + esc(r.no) + '" data-kind="test">' + esc(r.name) + '</button> <span class="text-secondary">' + esc(r.grade) + '</span>' + (r.school ? '<br><small class="text-secondary">' + esc(r.school) + '</small>' : '') + '</td>' +
        '<td>' + (t ? SETS[t.set] || '' : '<span class="text-secondary">-</span>') + '</td>' +
        '<td><span class="badge ' + tBadge(st) + '">' + st + '</span>' + (t && t.status === '푸는 중' ? '<br><small class="text-secondary">' + done + '/15 풀었어요</small>' : '') + (t && t.end ? '<br><small class="text-secondary">' + esc(when(t.end)) + '</small>' : '') + '</td>' +
        '<td>' + (s ? s.basic + ' / 5' : '-') + '</td><td>' + (s ? s.think + ' / 8' : '-') + '</td><td>' + (s ? s.kb + ' / 2' : '-') + '</td>' +
        '<td>' + (s ? sumHTML(s) : '-') + '</td>' +
        '<td class="text-nowrap"><button type="button" class="btn btn-sm ' + (t ? 'btn-outline-primary' : 'btn-primary') + '" data-open="' + esc(r.no) + '" data-kind="test">' + (!t ? '링크 만들기' : s ? '결과 보기' : '링크·메시지') + '</button></td></tr>';
    }).join('') || '<tr><td colspan="8" class="text-secondary py-4 text-center">조건에 맞는 학생이 없어요.</td></tr>';
  }
  function testSection(r) {
    const t = testOf(r.no);
    let h = '<h3 id="sdTest">진단평가</h3>';
    if (!t) {
      const d = defSet(r);
      return h + '<p class="small text-secondary mb-2">아직 링크를 만들지 않았어요. 학년에 맞는 문항을 골라 링크를 만들어 주세요. 1~5번은 같고 6~15번이 달라요.</p>' +
        '<div class="d-flex flex-wrap gap-2"><button type="button" class="btn btn-sm ' + (d === 'e' ? 'btn-primary' : 'btn-outline-primary') + '" data-sd="tIssue" data-set="e">초등용 링크 만들기</button><button type="button" class="btn btn-sm ' + (d === 'm' ? 'btn-primary' : 'btn-outline-primary') + '" data-sd="tIssue" data-set="m">중학생용 링크 만들기</button></div><p class="small mt-2 mb-0" id="sdTestMsg"></p>';
    }
    const st = tState(t), s = t.sum;
    h += '<div class="d-flex flex-wrap align-items-center gap-2 mb-2"><span class="badge ' + tBadge(st) + '">' + st + '</span><span class="small">' + (SETS[t.set] || '') + ' 문항</span>' +
      (t.status === '풀기 전' ? '<button type="button" class="btn btn-link btn-sm p-0" data-sd="tSet" data-set="' + (t.set === 'e' ? 'm' : 'e') + '">' + SETS[t.set === 'e' ? 'm' : 'e'] + '으로 바꾸기</button>' : '') +
      (t.start ? '<span class="small text-secondary">시작 ' + esc(when(t.start)) + '</span>' : '') + (t.end ? '<span class="small text-secondary">완료 ' + esc(when(t.end)) + '</span>' : '') + '</div>' +
      '<div class="input-group input-group-sm mb-2" style="max-width:560px"><input class="form-control" id="sdLink" readonly value="' + esc(testUrl(t)) + '" aria-label="진단평가 링크"><button class="btn btn-outline-primary" type="button" data-sd="tCopy">링크 복사</button><button class="btn btn-primary" type="button" data-sd="tMsg">안내 메시지 보기</button></div>';
    if (s && t.status === '완료') {
      h += '<div class="d-flex flex-wrap gap-2 mb-2"><span class="badge text-bg-light border fs-6">컴퓨터 기초 ' + s.basic + '/5</span><span class="badge text-bg-light border fs-6">생각하는 힘 ' + s.think + '/8</span><span class="badge text-bg-light border fs-6">키보드·수학 ' + s.kb + '/2</span><span class="badge text-bg-dark fs-6">판정: ' + esc(s.level) + '</span>' +
        (s.basicNeed ? '<span class="badge text-bg-warning fs-6">컴퓨터 기초 먼저</span>' : '') + (s.kbNeed ? '<span class="badge text-bg-warning fs-6">기호 입력 연습</span>' : '') + '</div>' +
        '<p class="small text-secondary mb-2">시간 초과 ' + s.timeout + '개 · 못해요 ' + s.skip + '개 · "모두 알아요"라고 했는데 틀린 문항 ' + s.over + '개</p>';
    }
    if (t.status !== '풀기 전') {
      h += '<div class="table-responsive" style="max-height:340px"><table class="table table-sm align-top small mb-2"><thead><tr><th>#</th><th>체크 문장</th><th>자기 체크</th><th>결과</th><th>시간</th></tr></thead><tbody>' +
        (t.items || []).map((it, i) => {
          const a = it.a;
          let res = '<span class="text-secondary">-</span>';
          if (a && a.skip) res = '<span class="text-secondary">건너뜀</span>';
          else if (a && 'ok' in a) res = a.ok ? '<b class="text-success">정답</b>' : a.to ? '<b class="text-danger">시간 초과</b>' + (a.reload ? '<br><span class="text-secondary">(새로고침·창 닫기)</span>' : '') : '<b class="text-danger">오답</b><br><span class="text-secondary">고른 답: ' + esc(a.c) + '</span><br><span class="text-secondary">정답: ' + esc(it.ans) + '</span>';
          const warn = a && a.s === 2 && 'ok' in a && !a.ok;
          return '<tr' + (i === 5 || i === 13 ? ' style="border-top:2px solid #d9c7b9"' : '') + '><td>' + (i + 1) + '</td><td>' + esc(it.k) + '</td><td class="text-nowrap' + (warn ? ' text-danger fw-bold' : '') + '">' + (a && a.s != null ? SELF[a.s] : '-') + '</td><td>' + res + '</td><td class="text-nowrap">' + (a && a.ms && !a.skip ? (a.ms / 1000).toFixed(1) + '초' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<button type="button" class="btn btn-outline-danger btn-sm" data-sd="tReset">다시 풀게 하기</button> <span class="small text-secondary">지금 결과를 지우고 같은 링크로 처음부터 다시 풀어요. 이전 결과는 기록에 남아요.</span>';
    }
    return h + '<p class="small mt-2 mb-0" id="sdTestMsg"></p>';
  }
  function testFail(r) {
    const m = oldServer(r) ? '앱스 스크립트에 새 Code.gs를 붙여 넣고 "새 버전"으로 배포해야 진단평가를 쓸 수 있어요.' : '저장하지 못했어요' + (r && r.error ? ' (' + r.error + ')' : '') + '. 잠시 뒤 다시 눌러 주세요.';
    toast(m); const el = $('#sdTestMsg'); if (el) { el.textContent = m; el.className = 'small mt-2 mb-0 text-danger fw-bold'; }
  }
  async function testIssue(btn, set) {
    const no = SD.no; set = set || btn.dataset.set;
    btn.disabled = true;
    let r = null; try { r = await WS.call({ action: 'testIssue', pw: PW, no, set }); } catch (x) { r = null; }
    if (r && r.ok) { SD.kind = 'test'; SD.msg = ''; SD.msgNo = ''; await loadRegs(); toast(set === 'm' ? '중학생용 링크를 준비했어요.' : '초등용 링크를 준비했어요.'); }
    else { btn.disabled = false; testFail(r); }
  }
  async function testReset(btn) {
    if (btn.dataset.arm !== '1') { btn.dataset.arm = '1'; btn.textContent = '한 번 더 누르면 초기화돼요'; return; }
    btn.disabled = true;
    let r = null; try { r = await WS.call({ action: 'testReset', pw: PW, no: SD.no }); } catch (x) { r = null; }
    if (r && r.ok) { await loadRegs(); toast('다시 풀 수 있게 초기화했어요. 같은 링크를 쓰면 돼요.'); }
    else { btn.disabled = false; testFail(r); }
  }
  async function copyLink() {
    const el = $('#sdLink'); if (!el) return;
    let ok = await WS.copyText(el.value);
    if (!ok) { el.focus(); el.select(); try { ok = document.execCommand('copy'); } catch (e) { ok = false; } }
    toast(ok ? '링크를 복사했어요.' : '칸을 눌러 Ctrl+C로 복사해 주세요.');
  }
  function testMsg(r) {
    const t = testOf(r.no);
    if (!t) return '먼저 위의 "진단평가"에서 초등용 또는 중학생용 링크를 만들어 주세요.\n링크를 만들면 이 칸에 보낼 메시지가 나와요.';
    const first = (r.ids || []).filter(id => S.CL[id]).map(id => (S.CL[id].iso || [])[0]).filter(Boolean).sort()[0];
    const due = first ? '첫 수업일인 ' + WS.fmt(first) + ' 전날까지' : '첫 수업 전날까지';
    return '[수업 전 진단평가 안내]\n\n안녕하세요.\n랑이쌤컴퓨터입니다.\n\n' + r.name + ' 학생의 수업 전 진단평가 링크를 보내 드립니다.\n아이 수준을 미리 확인해 입문·활용 단계에 맞춰 수업하기 위한 것이니, 부담 없이 풀게 해 주세요.\n\n■ 진단평가 링크\n' + testUrl(t) +
      '\n\n■ 풀기 전에 확인해 주세요\n- ' + due + ' 풀어 주세요.\n- 모두 15문항이고 10~15분 정도 걸립니다.\n- 키보드 문항이 있어 컴퓨터(PC)에서 여는 것을 권합니다.\n- 문항마다 먼저 "못해요 / 조금 알아요 / 모두 알아요"를 고르고, 알아요를 고르면 확인 문제가 나옵니다.\n- 확인 문제는 15초~45초 안에 풀어야 하며, 시간이 지나면 다음 문제로 넘어갑니다.\n- 한 문제는 한 번만 풀 수 있고, 앞 문제로 돌아갈 수 없습니다.\n- 푸는 도중 새로고침하거나 창을 닫으면 그 문제는 시간 초과로 처리됩니다.\n- 검색하거나 다른 사람의 도움 없이 아이 혼자 풀게 해 주세요.\n\n결과는 수업 방향을 정하는 데만 사용합니다.\n감사합니다.';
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
  function rebuild() { WS.derive(STATE); tt(); fillClassFilter(); renderRegs(); drawReg(); if (window.Roster) Roster.render(); }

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
      '<td class="text-nowrap">' + n + '명' + (x.cap && n >= x.cap ? ' <span class="badge text-bg-danger">정원 참</span>' : '') + '<label class="form-check form-check-inline mb-0 ms-2 small"><input class="form-check-input" type="checkbox" data-rs="closed"' + (x.closed ? ' checked' : '') + '> 마감 처리</label></td>' +
      '<td><button class="btn btn-link btn-sm text-danger p-0" type="button" data-act="rsDel" data-i="' + i + '">삭제</button></td></tr>'; }).join('') || '<tr><td colspan="5" class="text-secondary">수업 시간이 없어요.</td></tr>';
  }
  $('#regEdit').addEventListener('change', e => {
    const t = e.target, tr = t.closest('tr'); if (!tr || !STATE.regular) return;
    const i = +tr.dataset.i;
    if (t.dataset.rc) { const c = STATE.regular.courses[i]; if (!c) return; c[t.dataset.rc] = t.dataset.rc === 'pick' ? t.checked : t.dataset.rc === 'n' ? t.value.trim() : Math.max(0, parseInt(t.value, 10) || 0); }
    else if (t.dataset.rs) { const x = STATE.regular.slots[i]; if (!x) return; if (t.dataset.rs === 'closed') { if (t.checked) x.closed = true; else delete x.closed; } else x[t.dataset.rs] = t.dataset.rs === 's' ? t.value : Math.max(0, parseInt(t.value, 10) || 0); }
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
  /* 반 수정 창에 '마감 처리' 칸 넣기 */
  (function () {
    const cap = $('#eCap'), box = cap && (cap.closest('[class*="col"]') || cap.parentElement);
    if (!box || $('#eClosed')) return;
    const div = document.createElement('div');
    div.className = box.className || 'col-12';
    div.innerHTML = '<label class="form-label d-block">마감 처리</label><label class="form-check mb-0"><input class="form-check-input" type="checkbox" id="eClosed"> <span class="small">자리가 남아도 학부모 화면에 <b>마감</b>으로 보이고, 새 접수는 대기로 받아요.</span></label><label class="form-check mb-0 mt-1"><input class="form-check-input" type="checkbox" id="eStop"> <span class="small"><b>접수 중단</b> — 대기 접수도 받지 않아요. 학부모 화면에 <b>접수 마감</b>으로 보이고 신청 화면에서 고를 수 없어요.</span></label>';
    box.insertAdjacentElement('afterend', div);
  })();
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
    $('#eG').disabled = !!EC.core; if ($('#eClosed')) $('#eClosed').checked = !!EC.closed; if ($('#eStop')) $('#eStop').checked = !!EC.stop;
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
    if ($('#eClosed') && $('#eClosed').checked) EC.closed = true; else delete EC.closed;
    if ($('#eStop') && $('#eStop').checked) EC.stop = true; else delete EC.stop;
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
    if (sdlg.open) sdlg.close();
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
      if ($('#tab-test')) { $('#tab-test').hidden = t.dataset.tab !== 'test'; if (t.dataset.tab === 'test') renderTests(); }
      if ($('#tab-roster')) { $('#tab-roster').hidden = t.dataset.tab !== 'roster'; if (t.dataset.tab === 'roster' && window.Roster) Roster.render(); }
      if (t.dataset.tab === 'tt') tt();
      return;
    }
    if (t.dataset.open) { openStu(t.dataset.open, t.dataset.kind); if (t.dataset.kind) setTimeout(() => { const x = $('#sdTest'); if (x) x.scrollIntoView({ block: 'start' }); }, 60); return; }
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
  });
  ['#q', '#fCls', '#fSt'].forEach(s => $(s).addEventListener('input', renderRegs));
  ['#tq', '#tSt', '#tLv', '#tPy'].forEach(s => { const el = $(s); if (el) el.addEventListener('input', renderTests); });
  if ($('#tReload')) $('#tReload').addEventListener('click', () => loadRegs());
  $('#reloadBtn').addEventListener('click', () => loadRegs());
  $('#copyBtn').addEventListener('click', async () => { if (await WS.copyText(tsv())) toast('복사했어요. 엑셀이나 구글 시트에 붙여 넣으세요.'); else toast('복사하지 못했어요. 구글 시트에서 바로 보셔도 돼요.'); });
  addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  (async function start() {
    WS.navToggle(); WS.demoBanner();
    if (window.Roster && $('#roster')) Roster.mount($('#roster'), () => ROWS);
    $('#chips').innerHTML = CHIPS.map(([k, l]) => '<button type="button" class="btn btn-outline-secondary btn-sm' + (k === 'all' ? ' active' : '') + '" data-f="' + k + '">' + l + '</button>').join('');
    if (WS.DEMO) $('#pwHint').textContent = '데모 모드 비밀번호: ' + WS.DEMO_PW;
    const saved = ss.get(PWK);
    if (saved) { try { if (await login(saved)) { await enter(); return; } } catch (e) {} ss.set(PWK, ''); }
    $('#pw').focus();
  })();
})();
