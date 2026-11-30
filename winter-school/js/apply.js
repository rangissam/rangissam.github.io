/* 접수 페이지 */
(function () {
  const { $, esc, S, GC, GN2, TL, TM, tagHTML, hlHTML, seatHTML, isFull, months, toast, won, showFee, feeTxt } = WS;
  const sel = new Set();
  let rec = new Set();
  const GRADE_FROM = { e6: '초6' };
  const ORDER = ['use', 'code', 'cert', 'make'];

  /* 같은 달·같은 요일·겹치는 시간이면 겹침 */
  function clashM(a, b) {
    const A = S.CL[a], B = S.CL[b];
    if (!A || !B || a === b) return false;
    const mo = months(a).some(m => months(b).indexOf(m) >= 0);
    return mo && A.days.some(d => B.days.indexOf(d) >= 0) && A.s < B.e && B.s < A.e;
  }
  function itemHTML(c) {
    const full = isFull(c.id), on = sel.has(c.id);
    return '<label class="cls-item' + (on ? ' on' : '') + (full ? ' dis' : '') + '" style="--c:' + (GC[c.g] || GC.use) + '">' +
      '<input class="form-check-input" type="checkbox" value="' + esc(c.id) + '"' + (on ? ' checked' : '') + (full ? ' disabled' : '') + '>' +
      '<span><b>' + esc(c.nm) + '</b> ' + (rec.has(c.id) ? '<span class="badge rec">길찾기 추천</span> ' : '') + tagHTML(c.term) + ' ' + hlHTML(c.hl) + ' ' + seatHTML(c.id) +
      '<span class="meta d-block mt-1">' + esc(c.day) + ' ' + esc(c.t) + ' · ' + c.d.length + '회 · 대상 ' + esc(c.who || '-') + '</span>' + (feeTxt(c.id) ? '<span class="meta d-block fee">' + feeTxt(c.id) + '</span>' : '') +
      (c.note ? '<span class="meta d-block text-secondary">' + esc(c.note) + '</span>' : '') +
      (full ? '<span class="meta d-block text-danger fw-bold">정원이 찼어요. 대기 접수는 카카오톡으로 문의해 주세요.</span>' : '') + '</span></label>';
  }
  function renderList() {
    const all = S.state.classes.map(c => S.CL[c.id]);
    $('#classList').innerHTML = ORDER.map(g => {
      const cs = all.filter(c => c.g === g);
      if (!cs.length) return '';
      return '<p class="grp-h" style="--c:' + GC[g] + '"><i></i>' + GN2[g] + '</p>' + cs.map(itemHTML).join('');
    }).join('');
  }
  function renderSum() {
    const ids = [...sel].filter(id => S.CL[id]);
    $('#sumList').innerHTML = ids.length ? '<ul class="list-unstyled mb-0 small">' + ids.map(id => { const c = S.CL[id]; return '<li class="mb-2"><b>' + esc(c.nm) + '</b><br><span class="text-secondary">' + esc(c.day) + ' ' + esc(c.t) + ' · ' + c.d.length + '회</span>' + (feeTxt(id) ? '<br><span class="fee">' + feeTxt(id) + '</span>' : '') + '</li>'; }).join('') + '</ul>' : '<p class="text-secondary small mb-0">아직 고른 반이 없어요.</p>';
    if (ids.length && showFee() && ids.some(id => S.CL[id].fee)) {
      const total = ids.reduce((a, id) => a + S.CL[id].fee, 0), miss = ids.filter(id => !S.CL[id].fee).length;
      $('#sumList').insertAdjacentHTML('beforeend', '<div class="fee-total">교육비 합계 <b>' + won(total) + '</b></div>' + (miss ? '<p class="small text-secondary mb-0 mt-1">교육비가 아직 정해지지 않은 반은 상담 때 안내해요.</p>' : ''));
    }
    const pairs = [];
    ids.forEach((a, i) => ids.slice(i + 1).forEach(b => { if (clashM(a, b)) pairs.push(S.CL[a].nm + '와 ' + S.CL[b].nm); }));
    $('#sumWarn').innerHTML = pairs.length ? '<div class="alert alert-warning small mt-2 mb-0">시간이 겹치는 반이 있어요: ' + esc(pairs.join(', ')) + '</div>' : '';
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
    if (!grade) { showErr('학년을 골라 주세요.'); $('#fGrade').focus(); return; }
    if (!phoneOk(phone)) { showErr('보호자 연락처를 010-0000-0000 형태로 적어 주세요.'); $('#fPhone').focus(); return; }
    const ids = [...sel].filter(id => S.CL[id] && !isFull(id));
    if (!ids.length) { showErr('듣고 싶은 반을 하나 이상 골라 주세요.'); $('#classList').scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
    if (!$('#fAgree').checked) { showErr('개인정보 수집·이용에 동의해 주세요.'); $('#fAgree').focus(); return; }
    showErr('');
    const pick = WS.ls.get('ws27-pick', null);
    const data = {
      name, grade, school: $('#fSchool').value.trim(), guardian: $('#fGuardian').value.trim(), phone: fmtPhone(phone),
      ids, classes: ids.map(id => S.CL[id].nm + ' (' + S.CL[id].day + ' ' + S.CL[id].t + ')').join(', '),
      pick: pick && pick.text ? pick.text : '', ask: $('#fMemo').value.trim(), agree: true, website: $('#fWebsite').value
    };
    const btn = $('#submitBtn');
    btn.disabled = true; btn.textContent = '접수하는 중…';
    try {
      const r = await WS.call({ action: 'apply', data });
      if (r && r.ok) {
        $('#applyForm').hidden = true; $('#pickNote').innerHTML = '';
        $('#doneNo').textContent = r.no;
        $('#doneSum').innerHTML = '<ul class="list-group">' + '<li class="list-group-item"><b>학생</b> ' + esc(name) + ' (' + esc(grade) + ')</li>' + ids.map(id => '<li class="list-group-item">' + esc(S.CL[id].nm) + ' <span class="text-secondary small">' + esc(S.CL[id].day + ' ' + S.CL[id].t) + '</span></li>').join('') + '</ul>';
        $('#doneCard').hidden = false;
        WS.ls.set('ws27-pick', null);
        $('#doneCard').scrollIntoView({ block: 'start', behavior: 'smooth' });
        return;
      }
      if (r && r.error === 'full') {
        const r2 = await WS.call(null); S.counts = (r2 && r2.counts) || S.counts;
        (r.full || []).forEach(id => sel.delete(id));
        renderList(); renderSum();
        showErr('그사이 정원이 찬 반이 있어요: ' + (r.full || []).map(id => S.CL[id] ? S.CL[id].nm : id).join(', ') + '. 다른 반을 고르거나 카카오톡으로 문의해 주세요.');
      } else showErr('접수하지 못했어요. 잠시 뒤 다시 눌러 주시거나 카카오톡으로 문의해 주세요.');
    } catch (err) {
      showErr('인터넷 연결이 불안정해 접수하지 못했어요. 잠시 뒤 다시 눌러 주세요.');
    }
    btn.disabled = false; btn.textContent = '접수하기';
  }

  async function start() {
    WS.navToggle(); WS.demoBanner();
    await WS.loadPublic();
    const pick = WS.ls.get('ws27-pick', null);
    if (pick && pick.items && Date.now() - (pick.at || 0) < 1000 * 60 * 60 * 24 * 3) {
      pick.items.forEach(it => { it.ids.forEach(id => rec.add(id)); if (it.ids.length === 1 && !isFull(it.ids[0])) sel.add(it.ids[0]); });
      if (GRADE_FROM[pick.grade]) $('#fGrade').value = GRADE_FROM[pick.grade];
      $('#pickNote').innerHTML = '<div class="alert alert-info"><b>길찾기 추천:</b> ' + esc(pick.items.map(i => i.name).join(' + ')) + '<br><span class="small">추천 반에 표시를 해 두었어요. 1월반·2월반이나 요일이 나뉜 반은 원하는 쪽을 골라 주세요.</span></div>';
    }
    renderList(); renderSum();
    $('#classList').addEventListener('change', e => {
      const i = e.target.closest('input[type=checkbox]'); if (!i) return;
      if (i.checked) sel.add(i.value); else sel.delete(i.value);
      i.closest('.cls-item').classList.toggle('on', i.checked);
      renderSum();
    });
    $('#fPhone').addEventListener('blur', e => { if (e.target.value) e.target.value = fmtPhone(e.target.value); });
    $('#applyForm').addEventListener('submit', submit);
  }
  start();
})();
