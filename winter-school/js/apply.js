/* 접수 페이지 */
(function () {
  const { $, esc, S, GC, GN2, TL, TM, tagHTML, hlHTML, seatHTML, isFull, months, toast, won, showFee, feeTxt } = WS;
  const sel = new Set();
  let rec = new Set();
  const GRADE_FROM = { e6: '초6' };
  const ORDER = ['use', 'code', 'cert', 'make'];

  /* ---------- 학교급·학년과 들을 수 있는 반 ---------- */
  const LV = { e: ['초4', '초5', '초6'], m: ['중1', '중2', '중3'], h: ['고1', '고2', '고3'] };
  const PICK_LV = { e45: 'e', e6: 'e', m: 'm', h: 'h' };
  const { gNo, canTake } = WS; /* 학년 범위 계산은 core.js */
  const levelNow = () => { const r = document.querySelector('input[name=level]:checked'); return r ? r.value : ''; };
  /* 학년을 골랐으면 그 학년, 학교급만 골랐으면 그 학교급의 모든 학년 */
  function gradesNow() {
    const g = gNo($('#fGrade').value); if (g) return [g];
    const lv = levelNow(); return lv ? LV[lv].map(gNo) : [];
  }
  function setLevel(lv, keep) {
    const sl = $('#fGrade');
    sl.innerHTML = '<option value="">' + (LV[lv] ? '학년을 골라 주세요' : '학교급을 먼저 골라 주세요') + '</option>' +
      (LV[lv] || []).map(x => '<option' + (x === keep ? ' selected' : '') + '>' + x + '</option>').join('');
    sl.disabled = !LV[lv];
  }
  /* 학년이 바뀌면 들을 수 없는 반은 고른 목록에서 빼요 */
  function applyGrade() {
    const gs = gradesNow();
    if (gs.length) {
      const out = [...sel].filter(id => S.CL[id] && !gs.some(g => canTake(S.CL[id], g)));
      out.forEach(id => sel.delete(id));
      if (out.length) toast('학년에 맞지 않는 반은 고른 목록에서 뺐어요: ' + out.map(id => S.CL[id].nm).join(', '));
    }
    renderList(); renderSum();
  }
  const val = id => { const e = $(id); return e ? e.value.trim() : ''; };

  /* ---------- 정규 시간 신청 (윈터스쿨 시간이 안 맞을 때) ---------- */
  let MODE = 'winter', rEtcVal = '';
  const rC = new Set(), rS = new Set(), rT = new Set();
  function regHTML() {
    const R = S.REG || { courses: [], slots: [] }, TP = (window.WS_COURSES && window.WS_COURSES.TOOL_PICK) || ['파워포인트', '한글', '엑셀'];
    const course = c => '<label class="cls-item' + (rC.has(c.id) ? ' on' : '') + '" style="--c:' + (GC[c.g] || GC.use) + '"><input class="form-check-input" type="checkbox" data-rc value="' + esc(c.id) + '"' + (rC.has(c.id) ? ' checked' : '') + '>' +
      '<span><b>' + esc(c.n) + '</b><span class="meta d-block mt-1">' + (c.cnt ? c.cnt + '회' : '') + (c.fee && showFee() ? ' · <span class="fee">' + won(c.fee) + '</span>' : '') + '</span></span></label>';
    const tool = R.courses.some(c => c.pick && rC.has(c.id)) ? '<div class="cert-box mt-2"><p class="fw-bold mb-1">배울 프로그램 <span class="req">*</span></p><p class="small text-secondary mb-2">수행평가 대비는 파워포인트, 한글, 엑셀 중에서 골라 배워요.</p><div class="cert-picks">' +
      TP.map((x, i) => '<div class="form-check"><input class="form-check-input" type="checkbox" data-rt id="rt' + i + '" value="' + esc(x) + '"' + (rT.has(x) ? ' checked' : '') + '><label class="form-check-label" for="rt' + i + '">' + esc(x) + '</label></div>').join('') + '</div></div>' : '';
    const days = WS.WORDER.filter(d => R.slots.some(x => x.day === d));
    const slots = days.map(d => '<div class="rs-row"><b>' + WS.W[d] + '</b><div class="rs-cells">' + R.slots.filter(x => x.day === d).map(x => {
      const full = WS.regFull(x.id), on = rS.has(x.id);
      return '<label class="rs-cell' + (full ? ' full' : '') + (on ? ' on' : '') + '"><input type="checkbox" data-rs value="' + esc(x.id) + '"' + (on ? ' checked' : '') + (full ? ' disabled' : '') + '><span><b>' + esc(WS.hm(x.s)) + '</b><small>' + (WS.regSeatTxt ? WS.regSeatTxt(x.id) : '') + '</small></span></label>';
    }).join('') + '</div></div>').join('');
    return '<p class="grp-h mt-3" style="--c:#333"><i></i>원하는 과정</p>' + (R.courses.length ? R.courses.map(course).join('') : '<p class="text-secondary">지금 신청할 수 있는 정규 과정이 없어요.</p>') + tool +
      '<p class="grp-h mt-3" style="--c:#333"><i></i>수업 가능한 시간</p><p class="small text-secondary mb-2">가능한 요일·시간을 골라 주세요. 주 1회면 한 칸, 주 2회면 두 칸을 고르시면 돼요. 마감된 시간은 고를 수 없어요.</p>' +
      '<div class="rs">' + (slots || '<p class="text-secondary">지금 열려 있는 정규 시간이 없어요. 카카오톡으로 문의해 주세요.</p>') + '</div>' +
      '<label class="form-label small mt-3 mb-1" for="rEtc">다른 가능한 시간 <span class="text-secondary">(선택)</span></label><input class="form-control" id="rEtc" maxlength="100" placeholder="예: 목요일 4시도 괜찮아요" value="' + esc(rEtcVal) + '">';
  }
  function renderReg() { if (S.state) $('#regPanel').innerHTML = regHTML(); }
  function setMode(m) {
    MODE = m === 'regular' ? 'regular' : 'winter';
    $('#mdW').checked = MODE === 'winter'; $('#mdR').checked = MODE === 'regular';
    $('#classList').hidden = MODE !== 'winter'; $('#winHint').hidden = MODE !== 'winter'; $('#regPanel').hidden = MODE !== 'regular';
    if (MODE === 'regular') renderReg();
    renderSum();
  }
  const regCourses = () => (S.REG ? S.REG.courses : []).filter(c => rC.has(c.id));
  const regSlots = () => (S.REG ? S.REG.slots : []).filter(x => rS.has(x.id));
  const regTool = () => ((window.WS_COURSES && window.WS_COURSES.TOOL_PICK) || ['파워포인트', '한글', '엑셀']).filter(x => rT.has(x)).join(', ');
  function regSumHTML() {
    const cs = regCourses(), xs = regSlots();
    if (!cs.length && !xs.length) return '<p class="text-secondary small mb-0">원하는 과정과 수업 가능한 시간을 골라 주세요.</p>';
    let h = '<ul class="list-unstyled mb-0 small">' + cs.map(c => '<li class="mb-2"><b>정규 ' + esc(c.n) + '</b><br><span class="text-secondary">' + (c.cnt ? c.cnt + '회' : '') + (c.pick && rT.size ? ' · ' + esc(regTool()) : '') + '</span>' + (c.fee && showFee() ? '<br><span class="fee">' + won(c.fee) + '</span>' : '') + '</li>').join('') + '</ul>';
    if (xs.length) h += '<p class="small mb-0"><b>수업 시간</b> ' + esc(xs.map(WS.regSlotTxt).join(', ')) + '</p>';
    if (showFee() && cs.some(c => c.fee)) h += '<div class="fee-total">교육비 합계 <b>' + won(cs.reduce((a, c) => a + c.fee, 0)) + '</b></div>';
    return h;
  }
  /* 결제 방법 */
  const payNow = () => { const r = document.querySelector('input[name="pay"]:checked'); return r ? r.value : ''; };
  function payTag() {
    const m = payNow(), rc = val('#fReceipt');
    return '[결제 방법: ' + m + (m === '계좌이체' && rc ? ' / 현금영수증: ' + rc : '') + ']';
  }
  const askWithPay = () => { const a = val('#fMemo'); return payTag() + (a ? ' ' + a : ''); };
  function payCheck() {
    if (payNow()) return true;
    showErr('결제 방법(계좌이체·비대면 카드결제)을 골라 주세요.'); $('#payMethod').scrollIntoView({ block: 'center', behavior: 'smooth' }); return false;
  }
  function payDone() {
    const m = payNow(), el = $('#donePay'); if (!el) return;
    el.innerHTML = m === '계좌이체'
      ? '<div class="pay-box"><p class="pay-h">🏦 계좌이체로 결제해 주세요</p><dl class="pay-dl"><dt>은행</dt><dd>SC제일은행</dd><dt>계좌번호</dt><dd><b>243-20-156687</b></dd><dt>예금주</dt><dd>하승아</dd><dt>입금 기한</dt><dd class="text-danger fw-bold">접수 후 24시간 이내</dd></dl></div>'
      : '<div class="pay-box"><p class="pay-h">💳 비대면 카드결제</p><p class="small mb-0">카카오톡 결제선생으로 결제 링크를 보내 드려요. 받은 뒤 24시간 안에 결제해 주세요.</p></div>';
  }
  function payInit() {
    document.querySelectorAll('input[name="pay"]').forEach(r => r.addEventListener('change', () => {
      $('#payBankBox').hidden = payNow() !== '계좌이체'; $('#payCardBox').hidden = payNow() !== '비대면 카드결제';
    }));
    const cp = $('#payCopy');
    if (cp) cp.addEventListener('click', () => {
      const t = $('#payAcc').textContent;
      const ok = () => { cp.textContent = '복사됨 ✓'; setTimeout(() => { cp.textContent = '복사'; }, 2000); };
      if (navigator.clipboard) navigator.clipboard.writeText(t).then(ok, () => {}); else ok();
    });
  }
  async function submitRegular(base) {
    const cs = regCourses(), xs = regSlots(), tool = regTool();
    if (!cs.length) { showErr('원하는 과정을 하나 이상 골라 주세요.'); $('#regPanel').scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
    if (cs.some(c => c.pick) && !tool) { showErr('수행평가 대비에서 배울 프로그램(파워포인트·한글·엑셀)을 골라 주세요.'); $('#regPanel').scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
    if (!xs.length) { showErr('수업 가능한 시간을 하나 이상 골라 주세요.'); document.querySelector('#regPanel .rs').scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    if (!payCheck()) return;
    if (!$('#fAgree').checked) { showErr('개인정보 수집·이용에 동의해 주세요.'); $('#fAgree').focus(); return; }
    showErr('');
    const etc = val('#rEtc');
    const label = '[정규 시간 신청] ' + cs.map(c => c.n + (c.cnt ? '(' + c.cnt + '회)' : '') + (c.pick && tool ? ' [배울 프로그램: ' + tool + ']' : '')).join(', ') + ' / 수업 시간: ' + xs.map(WS.regSlotTxt).join(', ') + (etc ? ' / 다른 가능 시간: ' + etc : '');
    const data = { kind: 'regular', name: base.name, grade: base.grade, school: val('#fSchool'), guardian: val('#fGuardian'), phone: fmtPhone(base.phone), courses: cs.map(c => c.id), slots: xs.map(x => x.id), tool, label, pay: payNow(), ask: askWithPay(), agree: true, website: val('#fWebsite') };
    const btn = $('#submitBtn');
    btn.disabled = true; btn.textContent = '접수하는 중…';
    try {
      const r = await WS.call({ action: 'apply', data });
      if (r && r.ok) {
        $('#applyForm').hidden = true; $('#pickNote').innerHTML = '';
        $('#doneNo').textContent = r.no || '';
        $('#doneSum').innerHTML = '<ul class="list-group"><li class="list-group-item"><b>학생</b> ' + esc(base.name) + ' (' + esc(base.grade) + ')</li>' +
          cs.map(c => '<li class="list-group-item">정규 ' + esc(c.n) + (c.cnt ? ' <span class="text-secondary small">' + c.cnt + '회</span>' : '') + (c.pick && tool ? '<br><small class="fw-bold">배울 프로그램: ' + esc(tool) + '</small>' : '') + '</li>').join('') +
          '<li class="list-group-item"><b>수업 시간</b> ' + esc(xs.map(WS.regSlotTxt).join(', ')) + (etc ? '<br><small class="text-secondary">다른 가능 시간: ' + esc(etc) + '</small>' : '') + '</li></ul>' +
          '<div class="alert alert-info mt-3 mb-0">정규 시간 신청이에요. 확인 후 수업 시작 날짜를 연락드리겠습니다.</div>';
        payDone();
        $('#doneCard').hidden = false;
        $('#doneCard').scrollIntoView({ block: 'start', behavior: 'smooth' });
        return;
      }
      if (r && r.error === 'full') {
        const r2 = await WS.call(null); S.counts = (r2 && r2.counts) || S.counts;
        (r.full || []).forEach(id => rS.delete(id));
        renderReg(); renderSum();
        showErr('그사이 마감된 시간이 있어요: ' + (r.full || []).map(id => WS.regSlotTxt(WS.regSlot(id))).join(', ') + '. 다른 시간을 골라 주세요.');
      } else showErr('접수하지 못했어요. 잠시 뒤 다시 눌러 주시거나 카카오톡으로 문의해 주세요.');
    } catch (err) {
      showErr('인터넷 연결이 불안정해 접수하지 못했어요. 잠시 뒤 다시 눌러 주세요.');
    }
    btn.disabled = false; btn.textContent = '접수하기';
  }

  /* ---------- 수행평가 대비반: 배울 프로그램 (꼭 골라야 해요) ---------- */
  const TOOL_PICK = (window.WS_COURSES && window.WS_COURSES.TOOL_PICK) || ['파워포인트', '한글', '엑셀'];
  const TOOL_FROM = { ppt: '파워포인트', hwp: '한글', xls: '엑셀' };
  const toolSel = new Set();
  const isUse = id => !!(S.CL[id] && S.CL[id].g === 'use');
  const useIds = ids => ids.filter(isUse);
  function toolBox() {
    let b = $('#toolBox');
    if (b) return b;
    b = document.createElement('div');
    b.id = 'toolBox'; b.className = 'cert-box tool-box mt-3'; b.hidden = true;
    b.innerHTML = '<p class="fw-bold mb-1">배울 프로그램 <span class="req">*</span></p>' +
      '<p class="small text-secondary mb-2">수행평가 대비반은 파워포인트, 한글, 엑셀 중에서 골라 배워요. 1월반·2월반을 함께 들으면 여러 개를 골라도 돼요.</p>' +
      '<div class="cert-picks">' + TOOL_PICK.map((x, i) => '<div class="form-check"><input class="form-check-input" type="checkbox" id="tp' + i + '" value="' + esc(x) + '"><label class="form-check-label" for="tp' + i + '">' + esc(x) + '</label></div>').join('') + '</div>';
    $('#classList').insertAdjacentElement('afterend', b);
    b.addEventListener('change', e => {
      const i = e.target.closest('input[type=checkbox]'); if (!i) return;
      if (i.checked) toolSel.add(i.value); else toolSel.delete(i.value);
    });
    return b;
  }
  function syncTool() {
    const b = toolBox();
    b.hidden = MODE !== 'winter' || !useIds([...sel]).length;
    b.querySelectorAll('input[type=checkbox]').forEach(i => { i.checked = toolSel.has(i.value); });
  }
  const toolText = () => TOOL_PICK.filter(x => toolSel.has(x)).join(', ');

  /* ---------- 자격증반: 준비할 자격증 (꼭 골라야 해요) ---------- */
  const CERT_PICK = (window.WS_COURSES && window.WS_COURSES.CERT_PICK) || ['ITQ 한글', 'ITQ 엑셀', 'ITQ 파워포인트', 'COS 1급~4급 (블록코딩)', 'COS Pro 파이썬 1급~3급', '컴퓨터활용능력 2급'];
  const CERT_FROM = { cos: 'COS 1급~4급 (블록코딩)', cospro: 'COS Pro 파이썬 1급~3급', khl: '컴퓨터활용능력 2급' };
  const certSel = new Set();
  function certBox() {
    let b = $('#certBox');
    if (b) return b;
    b = document.createElement('div');
    b.id = 'certBox'; b.className = 'cert-box mt-3'; b.hidden = true;
    b.innerHTML = '<p class="fw-bold mb-1">준비할 자격증 <span class="req">*</span></p>' +
      '<p class="small text-secondary mb-2">자격증반은 준비하는 자격증 종류에 따라 준비 횟수가 정해져요. 준비할 자격증을 모두 골라 주세요.</p>' +
      '<div class="cert-picks">' + CERT_PICK.concat(['기타']).map((x, i) => '<div class="form-check"><input class="form-check-input" type="checkbox" id="cp' + i + '" value="' + esc(x) + '"><label class="form-check-label" for="cp' + i + '">' + esc(x) + '</label></div>').join('') + '</div>' +
      '<input class="form-control mt-2" id="certEtc" type="text" maxlength="40" placeholder="기타 자격증 이름을 적어 주세요" hidden>';
    toolBox().insertAdjacentElement('afterend', b);
    b.addEventListener('change', e => {
      const i = e.target.closest('input[type=checkbox]'); if (!i) return;
      if (i.checked) certSel.add(i.value); else certSel.delete(i.value);
      $('#certEtc').hidden = !certSel.has('기타');
    });
    return b;
  }
  const certIds = ids => ids.filter(id => WS.isCert(id));
  function syncCert() {
    const b = certBox(), on = MODE === 'winter' && certIds([...sel]).length > 0;
    b.hidden = !on;
    b.querySelectorAll('input[type=checkbox]').forEach(i => { i.checked = certSel.has(i.value); });
    $('#certEtc').hidden = !certSel.has('기타');
  }
  const certText = () => [...certSel].filter(x => x !== '기타').concat(certSel.has('기타') && val('#certEtc') ? [val('#certEtc')] : []).join(', ');

  /* 같은 달·같은 요일·겹치는 시간이면 겹침 */
  function clashM(a, b) {
    const A = S.CL[a], B = S.CL[b];
    if (!A || !B || a === b) return false;
    const mo = months(a).some(m => months(b).indexOf(m) >= 0);
    return mo && A.days.some(d => B.days.indexOf(d) >= 0) && A.s < B.e && B.s < A.e;
  }
  function itemHTML(c) {
    if (c.stop) sel.delete(c.id);
    const full = isFull(c.id), on = sel.has(c.id);
    return '<label class="cls-item' + (on ? ' on' : '') + (full ? ' wait' : '') + '" style="--c:' + (GC[c.g] || GC.use) + '">' +
      '<input class="form-check-input" type="checkbox" value="' + esc(c.id) + '"' + (on ? ' checked' : '') + (c.stop ? ' disabled' : '') + '>' +
      '<span><b>' + esc(c.nm) + '</b> ' + (rec.has(c.id) ? '<span class="badge rec">길찾기 추천</span> ' : '') + tagHTML(c.term) + ' ' + hlHTML(c.hl) + ' ' + seatHTML(c.id) +
      '<span class="meta d-block mt-1">' + esc(c.day) + ' ' + esc(c.t) + ' · ' + WS.cntOf(c.id) + ' · 대상 ' + esc(c.who || '-') + '</span>' + (feeTxt(c.id) ? '<span class="meta d-block fee">' + feeTxt(c.id) + '</span>' : '') +
      (c.note ? '<span class="meta d-block text-secondary">' + esc(c.note) + '</span>' : '') +
      (c.stop ? '<span class="meta d-block text-danger fw-bold">접수가 마감된 반이에요. 더 이상 신청을 받지 않아요.</span>' : full ? '<span class="meta d-block text-danger fw-bold">마감된 반이에요. 고르시면 대기로 접수돼요. 미결제자가 생기면 바로 연락 드리겠습니다.</span>' : '') + '</span></label>';
  }
  function renderList() {
    const grade = $('#fGrade').value, g = gNo(grade);
    if (!g) { $('#classList').innerHTML = '<p class="text-secondary mt-3 mb-0">' + (levelNow() ? '학년을 고르면' : '학교급과 학년을 고르면') + ' 들을 수 있는 반이 나와요.</p>'; return; }
    const all = S.state.classes.map(c => S.CL[c.id]).filter(c => c && canTake(c, g));
    const body = ORDER.map(k => {
      const cs = all.filter(c => c.g === k);
      if (!cs.length) return '';
      return '<p class="grp-h" style="--c:' + GC[k] + '"><i></i>' + GN2[k] + '</p>' + cs.map(itemHTML).join('');
    }).join('');
    $('#classList').innerHTML = '<p class="small text-secondary mt-2 mb-0">' + esc(grade) + ' 학생이 들을 수 있는 반만 보여 드려요.</p>' +
      (body || '<p class="text-secondary mt-3 mb-0">이 학년이 들을 수 있는 반이 없어요. 카카오톡으로 문의해 주세요.</p>') +
      '<p class="reg-hint mt-3 mb-0">맞는 시간이 없나요? <button type="button" class="btn btn-link p-0 align-baseline" data-go-reg>정규 시간으로 신청하기</button></p>';
  }
  function renderSum() {
    if (MODE === 'regular') { $('#sumList').innerHTML = regSumHTML(); $('#sumWarn').innerHTML = ''; syncTool(); syncCert(); return; }
    const ids = [...sel].filter(id => S.CL[id]);
    $('#sumList').innerHTML = ids.length ? '<ul class="list-unstyled mb-0 small">' + ids.map(id => { const c = S.CL[id]; return '<li class="mb-2"><b>' + esc(c.nm) + '</b>' + (isFull(id) ? ' <span class="badge text-bg-warning">대기 접수</span>' : '') + '<br><span class="text-secondary">' + esc(c.day) + ' ' + esc(c.t) + ' · ' + WS.cntOf(id) + '</span>' + (feeTxt(id) ? '<br><span class="fee">' + feeTxt(id) + '</span>' : '') + '</li>'; }).join('') + '</ul>' : '<p class="text-secondary small mb-0">아직 고른 반이 없어요.</p>';
    const waits = ids.filter(id => isFull(id)), regs = ids.filter(id => !isFull(id));
    if (waits.length) $('#sumList').insertAdjacentHTML('beforeend', '<div class="alert alert-warning small mt-2 mb-0">대기 접수 반은 미결제자가 생기면 바로 연락 드리겠습니다.</div>');
    if (regs.length && showFee() && regs.some(id => S.CL[id].fee)) {
      const total = regs.reduce((a, id) => a + S.CL[id].fee, 0), miss = regs.filter(id => !S.CL[id].fee).length;
      $('#sumList').insertAdjacentHTML('beforeend', '<div class="fee-total">교육비 합계 <b>' + won(total) + '</b></div>' + (miss ? '<p class="small text-secondary mb-0 mt-1">교육비가 아직 정해지지 않은 반은 상담 때 안내해요.</p>' : ''));
    }
    const pairs = [];
    ids.forEach((a, i) => ids.slice(i + 1).forEach(b => { if (clashM(a, b)) pairs.push(S.CL[a].nm + '와 ' + S.CL[b].nm); }));
    $('#sumWarn').innerHTML = pairs.length ? '<div class="alert alert-warning small mt-2 mb-0">시간이 겹치는 반이 있어요: ' + esc(pairs.join(', ')) + '</div>' : '';
    syncTool(); syncCert();
  }
  function showErr(msg) { const e = $('#formErr'); e.textContent = msg; e.hidden = !msg; if (msg) e.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  const phoneOk = v => /^0\d{1,2}-?\d{3,4}-?\d{4}$/.test(v.replace(/\s/g, ''));
  function fmtPhone(v) {
    const d = v.replace(/\D/g, '').slice(0, 11);
    if (d.length < 4) return d;
    if (d.length < 8) return d.slice(0, 3) + '-' + d.slice(3);
    return d.slice(0, 3) + '-' + d.slice(3, d.length - 4) + '-' + d.slice(-4);
  }

  async function submit(e) {
    e.preventDefault();
    const name = $('#fName').value.trim(), grade = $('#fGrade').value, phone = $('#fPhone').value.trim();
    if (!name) { showErr('학생 이름을 적어 주세요.'); $('#fName').focus(); return; }
    if (!levelNow()) { showErr('학교급(초등학교·중학교·고등학교)을 골라 주세요.'); $('#lvE').focus(); return; }
    if (!grade) { showErr('학년을 골라 주세요.'); $('#fGrade').focus(); return; }
    if (!val('#fSchool')) { showErr('학교 이름을 적어 주세요.'); $('#fSchool').focus(); return; }
    if (!phoneOk(phone)) { showErr('보호자 연락처를 010-0000-0000 형태로 적어 주세요.'); $('#fPhone').focus(); return; }
    if (MODE === 'regular') return submitRegular({ name, grade, phone });
    const ids = [...sel].filter(id => S.CL[id] && canTake(S.CL[id], gNo(grade)));
    if (!ids.length) { showErr('듣고 싶은 반을 하나 이상 골라 주세요.'); $('#classList').scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
    const tool = toolText();
    if (useIds(ids).length && !toolSel.size) { showErr('수행평가 대비반을 고르셨어요. 배울 프로그램(파워포인트·한글·엑셀)을 골라 주세요.'); $('#toolBox').scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    const cert = certText();
    if (certIds(ids).length && (!certSel.size || (certSel.has('기타') && !val('#certEtc')))) {
      showErr(certSel.has('기타') && !val('#certEtc') ? '기타 자격증 이름을 적어 주세요.' : '자격증 준비반을 고르셨어요. 준비할 자격증을 골라 주세요.');
      $('#certBox').scrollIntoView({ block: 'center', behavior: 'smooth' }); return;
    }
    if (!payCheck()) return;
    if (!$('#fAgree').checked) { showErr('개인정보 수집·이용에 동의해 주세요.'); $('#fAgree').focus(); return; }
    showErr('');
    const lab = id => S.CL[id].nm + ' (' + S.CL[id].day + ' ' + S.CL[id].t + ')' + (WS.isCert(id) && cert ? ' [준비 자격증: ' + cert + ']' : '') + (isUse(id) && tool ? ' [배울 프로그램: ' + tool + ']' : '');
    const pick = WS.ls.get('ws27-pick', null);
    const data = {
      name, grade, school: val('#fSchool'), guardian: val('#fGuardian'), phone: fmtPhone(phone),
      ids, classes: ids.map(lab).join(', '), labels: Object.fromEntries(ids.map(id => [id, lab(id)])), cert: certIds(ids).length ? cert : '', tool: useIds(ids).length ? tool : '',
      pick: pick && pick.text ? pick.text : '', pay: payNow(), ask: askWithPay(), agree: true, website: val('#fWebsite')
    };
    const btn = $('#submitBtn');
    btn.disabled = true; btn.textContent = '접수하는 중…';
    try {
      const r = await WS.call({ action: 'apply', data });
      if (r && r.ok) {
        $('#applyForm').hidden = true; $('#pickNote').innerHTML = '';
        const wait = Array.isArray(r.wait) ? r.wait : [];
        $('#doneNo').textContent = r.no || r.waitNo || '';
        $('#doneSum').innerHTML = (r.no && r.waitNo ? '<p class="text-center small mb-2">대기 접수번호 <b>' + esc(r.waitNo) + '</b></p>' : '') +
          '<ul class="list-group">' + '<li class="list-group-item"><b>학생</b> ' + esc(name) + ' (' + esc(grade) + ')</li>' +
          ids.map(id => '<li class="list-group-item">' + esc(S.CL[id].nm) + (wait.indexOf(id) >= 0 ? ' <span class="badge text-bg-warning">대기</span>' : '') + ' <span class="text-secondary small">' + esc(S.CL[id].day + ' ' + S.CL[id].t) + '</span>' + (WS.isCert(id) && cert ? '<br><small class="fw-bold">준비 자격증: ' + esc(cert) + '</small>' : '') + (isUse(id) && tool ? '<br><small class="fw-bold">배울 프로그램: ' + esc(tool) + '</small>' : '') + '</li>').join('') + '</ul>' +
          (wait.length ? '<div class="alert alert-warning mt-3 mb-0"><b>대기 접수:</b> ' + esc(wait.map(id => S.CL[id] ? S.CL[id].nm : id).join(', ')) + '<br>미결제자가 생기면 바로 연락 드리겠습니다.</div>' : '');
        payDone();
        $('#doneCard').hidden = false;
        WS.ls.set('ws27-pick', null);
        $('#doneCard').scrollIntoView({ block: 'start', behavior: 'smooth' });
        return;
      }
      if (r && r.error === 'stopped') {
        await WS.loadPublic();
        (r.stopped || []).forEach(id => sel.delete(id));
        renderList(); renderSum();
        showErr('접수가 마감된 반이 있어요: ' + (r.stopped || []).map(id => S.CL[id] ? S.CL[id].nm : id).join(', ') + '. 이 반을 빼고 다시 접수해 주세요.');
      } else if (r && r.error === 'full') {
        const r2 = await WS.call(null); S.counts = (r2 && r2.counts) || S.counts;
        (r.full || []).forEach(id => sel.delete(id));
        renderList(); renderSum();
        showErr('그사이 마감된 반이 있어요: ' + (r.full || []).map(id => S.CL[id] ? S.CL[id].nm : id).join(', ') + '. 다른 반을 고르거나 카카오톡으로 문의해 주세요.');
      } else showErr('접수하지 못했어요. 잠시 뒤 다시 눌러 주시거나 카카오톡으로 문의해 주세요.');
    } catch (err) {
      showErr('인터넷 연결이 불안정해 접수하지 못했어요. 잠시 뒤 다시 눌러 주세요.');
    }
    btn.disabled = false; btn.textContent = '접수하기';
  }

  async function start() {
    WS.navToggle(); WS.demoBanner(); payInit();
    await WS.loadPublic();
    const pick = WS.ls.get('ws27-pick', null);
    if (pick && pick.items && Date.now() - (pick.at || 0) < 1000 * 60 * 60 * 24 * 3) {
      pick.items.forEach(it => { it.ids.forEach(id => rec.add(id)); if (it.ids.length === 1 && !isFull(it.ids[0])) sel.add(it.ids[0]); });
      if (CERT_FROM[pick.cert]) certSel.add(CERT_FROM[pick.cert]);
      if (TOOL_FROM[pick.tool]) toolSel.add(TOOL_FROM[pick.tool]);
      const lv = PICK_LV[pick.grade];
      if (lv) { $('#lv' + lv.toUpperCase()).checked = true; setLevel(lv, GRADE_FROM[pick.grade]); }
      $('#pickNote').innerHTML = '<div class="alert alert-info"><b>길찾기 추천:</b> ' + esc(pick.items.map(i => i.name).join(' + ')) + '<br><span class="small">추천 반에 표시를 해 두었어요. 1월반·2월반이나 요일이 나뉜 반은 원하는 쪽을 골라 주세요.</span></div>';
    }
    if (!$('#fGrade').options.length || $('#fGrade').disabled) setLevel(levelNow());
    applyGrade();
    $('#fLevel').addEventListener('change', e => { if (e.target.name === 'level') { setLevel(e.target.value); applyGrade(); } });
    $('#fGrade').addEventListener('change', applyGrade);
    $('#classList').addEventListener('change', e => {
      const i = e.target.closest('input[type=checkbox]'); if (!i) return;
      if (i.checked) sel.add(i.value); else sel.delete(i.value);
      i.closest('.cls-item').classList.toggle('on', i.checked);
      renderSum();
    });
    $('#modeSw').addEventListener('change', e => { if (e.target.name === 'mode') setMode(e.target.value); });
    document.addEventListener('click', e => { if (e.target.closest('[data-go-reg]')) { setMode('regular'); $('#modeSw').scrollIntoView({ block: 'start', behavior: 'smooth' }); } });
    $('#regPanel').addEventListener('change', e => {
      const i = e.target;
      if (i.matches('[data-rc]')) { if (i.checked) rC.add(i.value); else rC.delete(i.value); renderReg(); renderSum(); }
      else if (i.matches('[data-rt]')) { if (i.checked) rT.add(i.value); else rT.delete(i.value); renderSum(); }
      else if (i.matches('[data-rs]')) { if (i.checked) rS.add(i.value); else rS.delete(i.value); renderReg(); renderSum(); }
    });
    $('#regPanel').addEventListener('input', e => { if (e.target.id === 'rEtc') rEtcVal = e.target.value; });
    if (new URLSearchParams(location.search).get('mode') === 'regular') setMode('regular');
    $('#fPhone').addEventListener('blur', e => { if (e.target.value) e.target.value = fmtPhone(e.target.value); });
    $('#applyForm').addEventListener('submit', submit);
  }
  start();
})();
