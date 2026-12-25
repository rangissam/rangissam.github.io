/* 관리자 — 등록 확정 학생 시간표 (주간)
 * 날짜·시간마다 어떤 반에 어떤 학생이 있는지, 그 학생이 몇 번째 수업인지 보여 줘요. */
(function () {
  const { esc, W, pad, addDay, wdOf, md, fmt, okIso, S } = WS;
  const RE_CERT = /\[준비 자격증: ([^\]]+)\]/, RE_TOOL = /\[배울 프로그램: ([^\]]+)\]/;
  const tag = (re, s) => (re.exec(s || '') || [])[1] || '';
  const GCOL = { use: '#e95420', code: '#00009D', cert: '#333333', make: '#2e8b57' };
  const O = { week: '', q: '', pre: false, reg: true };
  let host = null, getRows = () => [];

  const isoD = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  function monday(s) { const d = new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return isoD(d); }
  /* 수업이 있는 주 목록 (월요일 날짜) */
  function weeks() {
    const set = new Set();
    Object.values(S.CL).forEach(k => k.iso.forEach(s => set.add(monday(s))));
    return [...set].sort();
  }
  const planOf = (r, id) => { const p = r && r.plan && r.plan[id]; return p && Array.isArray(p.d) && p.d.length ? p : null; };
  const okStatus = r => r.status === '등록 확정' || (O.pre && (r.status === '접수됨' || r.status === '상담 완료'));
  function match(r) { const q = O.q.trim().toLowerCase(); return !q || [r.name, r.school, r.grade].join(' ').toLowerCase().indexOf(q) >= 0; }

  /* 한 주의 수업 모으기: { '2027-01-04': [ {t, s, e, title, color, cap, list:[{r, n, tot, info}]} ] } */
  function collect(wk) {
    const rows = getRows().filter(okStatus), days = {};
    for (let i = 0, s = wk; i < 7; i++, s = addDay(s)) days[s] = [];
    Object.values(S.CL).forEach(k => {
      k.iso.forEach((s, idx) => {
        if (!(s in days)) return;
        const list = rows.filter(r => (r.ids || []).indexOf(k.id) >= 0).map(r => {
          const p = planOf(r, k.id);
          /* 학생별 수업 설정이 있으면 그 학생이 고른 날짜만, 회차도 그 날짜 기준으로 */
          if (p) { const j = p.d.indexOf(s); if (j < 0) return null; return { r, n: j + 1, tot: p.d.length, info: [p.c || tag(RE_CERT, r.classes), tag(RE_TOOL, r.classes)].filter(String).join(' · ') }; }
          const cert = WS.isCert && WS.isCert(k.id);
          return { r, n: idx + 1, tot: cert ? 0 : k.iso.length, info: [tag(RE_TOOL, r.classes), tag(RE_CERT, r.classes)].filter(String).join(' · '), need: cert };
        }).filter(Boolean);
        days[s].push({ s: k.s, e: k.e, title: k.nm, color: GCOL[k.g] || '#8a5442', cap: k.cap, list, id: k.id });
      });
    });
    /* 정규 시간 신청 학생: 시작일이 정해지지 않아 매주 같은 요일·시간에 보여요 */
    if (O.reg && S.REG) S.REG.slots.forEach(x => {
      const list = rows.filter(r => (r.ids || []).indexOf('R:' + x.id) >= 0).map(r => ({
        r, n: 0, tot: 0, info: (r.ids || []).filter(id => String(id).slice(0, 2) === 'C:').map(id => { const c = WS.regCourse(String(id).slice(2)); return c ? c.n : ''; }).filter(String).join(', ') + (tag(RE_TOOL, r.classes) ? ' · ' + tag(RE_TOOL, r.classes) : '')
      }));
      if (!list.length) return;
      Object.keys(days).forEach(s => { if (wdOf(s) === x.day && !S.HOLS.has(s)) days[s].push({ s: x.s, e: '', title: '정규 수업', color: '#8a5442', cap: x.cap, list, reg: true }); });
    });
    Object.keys(days).forEach(s => days[s].sort((a, b) => a.s < b.s ? -1 : a.s > b.s ? 1 : a.title < b.title ? -1 : 1));
    return days;
  }

  function render() {
    if (!host) return;
    const ws = weeks();
    if (!ws.length) { host.innerHTML = '<p class="text-secondary">시간표에 수업 날짜가 없어요.</p>'; return; }
    if (ws.indexOf(O.week) < 0) { const now = monday(isoD(new Date())); O.week = ws.find(w => w >= now) || ws[0]; }
    const wi = ws.indexOf(O.week), days = collect(O.week), keys = Object.keys(days);
    const all = getRows().filter(okStatus);
    const inWeek = new Set(); let sessions = 0;
    keys.forEach(s => days[s].forEach(c => { if (c.list.length) sessions++; c.list.forEach(x => inWeek.add(x.r.no)); }));
    const q = O.q.trim();
    const card = c => {
      const shown = c.list.filter(x => match(x.r));
      if (q && !shown.length) return '';
      const full = c.cap && c.list.length >= c.cap;
      return '<div class="rs-cls' + (c.list.length ? '' : ' empty') + '" style="--c:' + c.color + '">' +
        '<div class="rs-h"><b>' + esc(c.s) + (c.e ? '~' + esc(c.e) : '') + '</b><span class="rs-n' + (full ? ' full' : '') + '">' + c.list.length + (c.cap ? '/' + c.cap : '') + '명</span></div>' +
        '<div class="rs-t">' + esc(c.title) + '</div>' +
        (c.list.length ? '<ul>' + (q ? shown : c.list).map(x => '<li class="' + (x.r.status !== '등록 확정' ? 'pre' : '') + (q && match(x.r) ? ' hit' : '') + '">' +
          '<button type="button" class="rs-stu" data-open="' + esc(x.r.no) + '">' + esc(x.r.name) + '</button> <span class="rs-g">' + esc(x.r.grade) + '</span>' +
          (x.need ? '<span class="rs-k need" title="학생 창에서 자격증반 수업 설정을 해 주세요">설정 필요</span>' : x.n ? '<span class="rs-k">' + x.n + (x.tot ? '/' + x.tot : '') + '회차</span>' : '<span class="rs-k reg">정규</span>') +
          (x.info ? '<div class="rs-i">' + esc(x.info) + '</div>' : '') + (x.r.status !== '등록 확정' ? '<div class="rs-i">' + esc(x.r.status) + '</div>' : '') + '</li>').join('') + '</ul>' : '<div class="rs-none">확정 학생 없음</div>') +
        '</div>';
    };
    host.innerHTML =
      '<div class="rs-bar">' +
      '<div class="btn-group" role="group" aria-label="주 이동"><button type="button" class="btn btn-outline-secondary btn-sm" data-rs="prev"' + (wi <= 0 ? ' disabled' : '') + '>◀ 이전 주</button>' +
      '<select class="form-select form-select-sm rs-wsel" data-rs="week" aria-label="주 선택">' + ws.map(w => '<option value="' + w + '"' + (w === O.week ? ' selected' : '') + '>' + md(w) + ' ~ ' + md(addDay(addDay(addDay(addDay(addDay(addDay(w))))))) + ' 주</option>').join('') + '</select>' +
      '<button type="button" class="btn btn-outline-secondary btn-sm" data-rs="next"' + (wi >= ws.length - 1 ? ' disabled' : '') + '>다음 주 ▶</button></div>' +
      '<input class="form-control form-control-sm rs-q" type="search" data-rs="q" placeholder="학생 이름·학교 검색" value="' + esc(O.q) + '">' +
      '<label class="form-check mb-0 small"><input class="form-check-input" type="checkbox" data-rs="pre"' + (O.pre ? ' checked' : '') + '> 확정 전(접수됨·상담 완료)도 보기</label>' +
      '<label class="form-check mb-0 small"><input class="form-check-input" type="checkbox" data-rs="reg"' + (O.reg ? ' checked' : '') + '> 정규 시간 학생도 보기</label>' +
      '</div>' +
      '<p class="small text-secondary my-2">' + (O.pre ? '보이는 학생' : '등록 확정 학생') + ' 전체 ' + all.length + '명 · 이번 주 수업 ' + sessions + '개, 학생 ' + inWeek.size + '명' + (O.reg ? ' · 정규 시간 학생은 시작일이 정해지지 않아 매주 같은 칸에 보여요' : '') + '</p>' +
      '<div class="rs-wk">' + keys.map(s => {
        const hol = S.HOLS.get(s), list = days[s].map(card).join('');
        return '<section class="rs-day' + (hol ? ' hol' : '') + (wdOf(s) === 0 || wdOf(s) === 6 ? ' we' : '') + '"><h4>' + esc(fmt(s)) + '</h4>' +
          (hol ? '<div class="rs-hol">' + esc(hol) + '</div>' : '') + (list || (hol ? '' : '<div class="rs-none">수업 없음</div>')) + '</section>';
      }).join('') + '</div>';
  }

  const css = document.createElement('style');
  css.textContent = '.rs-bar{display:flex;flex-wrap:wrap;gap:.6rem 1rem;align-items:center}.rs-bar .btn-group{flex-wrap:nowrap}.rs-wsel{width:auto;border-radius:0}.rs-q{max-width:220px}' +
    '.rs-wk{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:.35rem;padding-bottom:.5rem}@media (max-width:899px){.rs-wk{grid-template-columns:repeat(auto-fill,minmax(150px,1fr))}}' +
    '.rs-day{background:#faf7f4;border:1px solid #eee3da;border-radius:10px;padding:.35rem;min-height:120px;min-width:0}.rs-day.we h4{color:#c0392b}.rs-day h4{font-size:.95rem;font-weight:800;margin:.1rem .2rem .5rem}' +
    '.rs-day.hol{background:repeating-linear-gradient(-45deg,#f6f1ec,#f6f1ec 8px,#efe7df 8px,#efe7df 16px)}.rs-hol{font-weight:800;color:#86685b;text-align:center;padding:1rem 0}' +
    '.rs-cls{background:#fff;border:1px solid #eadfd7;border-left:3px solid var(--c);border-radius:8px;padding:.35rem .4rem;margin-bottom:.35rem;overflow-wrap:anywhere}.rs-cls.empty{opacity:.55}' +
    '.rs-h{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0 .2rem;font-size:.78rem}.rs-n{font-size:.75rem;font-weight:800;background:#f3ece6;border-radius:99px;padding:0 .45rem}.rs-n.full{background:#fde2dc;color:#c0392b}' +
    '.rs-t{font-weight:800;font-size:.8rem;color:var(--c);margin:.1rem 0 .3rem;line-height:1.3}' +
    '.rs-cls ul{list-style:none;padding:0;margin:0}.rs-cls li{padding:.2rem 0;border-top:1px dashed #eee3da;font-size:.8rem;line-height:1.3}.rs-cls li.pre{opacity:.6}.rs-cls li.hit{background:#fff4c2;border-radius:6px}' +
    '.rs-stu{border:0;background:none;padding:0;font-weight:800;color:inherit;text-decoration:underline;text-underline-offset:2px}.rs-g{color:#86685b;font-size:.78rem}' +
    '.rs-k{display:inline-block;margin-left:.15rem;white-space:nowrap;font-size:.75rem;font-weight:800;background:var(--c);color:#fff;border-radius:6px;padding:0 .35rem}.rs-k.reg{background:#8a5442}.rs-k.need{background:#fff;color:#c0392b;border:1px dashed #c0392b}'+
    '.pl-box{border:1px solid #eadfd7;border-radius:12px;padding:.7rem .8rem;margin-bottom:.6rem;background:#fffdf9}.pl-box h4{font-size:.95rem;font-weight:800;margin:0 0 .5rem}.pl-days{display:flex;flex-wrap:wrap;gap:.3rem;margin:.4rem 0}.pl-days button{border:1px solid #d9c7b9;background:#fff;border-radius:8px;padding:.2rem .5rem;font-size:.85rem}.pl-days button[aria-pressed=true]{background:#333;border-color:#333;color:#fff;font-weight:700}.pl-days button[aria-pressed=true] i{font-style:normal;font-size:.7rem;opacity:.8;margin-left:.15rem}.pl-days button:not([aria-pressed=true]) i{display:none}.pl-cnt{font-weight:800}.pl-fee{margin-top:.3rem;font-size:.92rem}.pl-fee b{color:#c2410c;font-size:1.05rem}.rs-i{font-size:.75rem;color:#86685b}.rs-none{font-size:.8rem;color:#b3a196;text-align:center;padding:.6rem 0}' +
    '@media print{.rs-bar{display:none}.rs-wk{grid-template-columns:repeat(7,minmax(0,1fr))}}';
  document.head.appendChild(css);

  function mount(el, rowsFn) {
    host = el; getRows = rowsFn;
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-rs]'); if (!b || b.tagName === 'SELECT' || b.tagName === 'INPUT') return;
      const ws = weeks(), i = ws.indexOf(O.week);
      if (b.dataset.rs === 'prev' && i > 0) O.week = ws[i - 1];
      if (b.dataset.rs === 'next' && i < ws.length - 1) O.week = ws[i + 1];
      render();
    });
    el.addEventListener('change', e => {
      const t = e.target; if (!t.dataset.rs) return;
      if (t.dataset.rs === 'week') O.week = t.value;
      if (t.dataset.rs === 'pre' || t.dataset.rs === 'reg') O[t.dataset.rs] = t.checked;
      render();
    });
    el.addEventListener('input', e => {
      if (e.target.dataset.rs !== 'q') return;
      O.q = e.target.value; render();
      const q = host.querySelector('[data-rs="q"]'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
    });
  }
  /* ---------- 학생별 수업 설정 (자격증반) — 학생 창에서 씀 ---------- */
  /* 학생이 등록한 반 가운데 자격증반마다: 과정(준비 자격증) + 수업할 날짜(누른 날짜만, 순서대로 1회차, 2회차…) */
  /* 1회 수업료 기본값: 반 교육비 ÷ 반 수업 횟수, 없으면 정규 과정의 1회 금액 */
  function unitOf(id) {
    const k = S.CL[id];
    if (k && k.fee && k.iso.length) return Math.round(k.fee / k.iso.length / 100) * 100;
    const c = S.REG && S.REG.courses.find(x => x.fee && x.cnt);
    return c ? Math.round(c.fee / c.cnt / 100) * 100 : 0;
  }
  /* 학생별 수업 설정의 수업료 = 1회 수업료 × 고른 날짜 수 (설정이 없으면 null) */
  function planFee(r, id) { const p = planOf(r, id); return p ? (+p.u || 0) * p.d.length : null; }
  const wonS = n => Number(n || 0).toLocaleString('ko-KR') + '원';
  function planIds(r) { return (r.ids || []).filter(id => WS.isCert && WS.isCert(id) && S.CL[id]); }
  function planHTML(r) {
    const ids = planIds(r); if (!ids.length) return '';
    return '<h3>자격증반 수업 설정</h3><p class="small text-secondary mb-2">학생마다 준비하는 자격증과 수업 횟수가 달라요. 과정을 적고 수업할 날짜를 눌러 고르면, 확정 시간표에 그 날짜에만 회차와 함께 나와요.</p>' +
      ids.map(id => {
        const k = S.CL[id], p = (r.plan && r.plan[id]) || { c: tag(RE_CERT, r.classes), d: [] }, on = new Set(p.d || []);
        const u = p.u != null && p.u !== '' ? +p.u : unitOf(id);
        let n = 0;
        return '<div class="pl-box" data-pl="' + esc(id) + '"><h4>' + esc(k.nm) + ' <span class="text-secondary fw-normal small">' + esc(k.day + ' ' + k.t) + '</span></h4>' +
          '<div class="row g-2 align-items-end"><div class="col-sm-7"><label class="form-label small mb-1">과정 (준비 자격증)</label><input class="form-control form-control-sm" data-pl-c maxlength="60" placeholder="예: ITQ 한글, COS 2급, COS Pro 파이썬 2급" value="' + esc(p.c || '') + '"></div>' +
          '<div class="col-sm-5"><label class="form-label small mb-1">1회 수업료 (원)</label><input class="form-control form-control-sm" data-pl-u type="number" min="0" step="500" inputmode="numeric" value="' + (u || '') + '" placeholder="예: 27500"></div></div>' +
          '<div class="small mt-2">총 <span class="pl-cnt">' + on.size + '</span>회 · <button type="button" class="btn btn-link btn-sm p-0" data-pl-all>모두 선택</button> · <button type="button" class="btn btn-link btn-sm p-0" data-pl-none>모두 해제</button></div>' +
          '<div class="pl-days">' + k.iso.map(s => { const sel = on.has(s); if (sel) n++; return '<button type="button" data-pl-day="' + s + '" aria-pressed="' + sel + '">' + esc(fmt(s)) + '<i>' + (sel ? n + '회' : '') + '</i></button>'; }).join('') + '</div>' +
          '<div class="pl-fee">' + feeLine(on.size, u) + '</div></div>';
      }).join('') + '<div class="d-flex align-items-center gap-2"><button type="button" class="btn btn-primary btn-sm" data-sd="plan">수업 설정 저장</button><span class="small text-secondary" id="plMsg">저장하면 기록에 남아요.</span></div>';
  }
  function feeLine(n, u) { return u ? '수업료 <b>' + wonS(n * u) + '</b> <span class="text-secondary">(' + n + '회 × ' + wonS(u) + ')</span>' : '<span class="text-secondary">1회 수업료를 적으면 수업료가 자동으로 계산돼요.</span>'; }
  function planNumber(box) {
    let n = 0;
    box.querySelectorAll('[data-pl-day]').forEach(b => { const on = b.getAttribute('aria-pressed') === 'true'; if (on) n++; b.querySelector('i').textContent = on ? n + '회' : ''; });
    box.querySelector('.pl-cnt').textContent = n;
    box.querySelector('.pl-fee').innerHTML = feeLine(n, +box.querySelector('[data-pl-u]').value || 0);
  }
  function planInput(e) { const box = e.target.closest('[data-pl]'); if (box && e.target.matches('[data-pl-u]')) { planNumber(box); return true; } return false; }
  /* 학생 창 안의 클릭을 받아 날짜를 켜고 꺼요. 처리했으면 true */
  function planClick(e) {
    const box = e.target.closest('[data-pl]'); if (!box) return false;
    const d = e.target.closest('[data-pl-day]'), all = e.target.closest('[data-pl-all]'), none = e.target.closest('[data-pl-none]');
    if (d) d.setAttribute('aria-pressed', String(d.getAttribute('aria-pressed') !== 'true'));
    else if (all || none) box.querySelectorAll('[data-pl-day]').forEach(b => b.setAttribute('aria-pressed', String(!!all)));
    else return false;
    planNumber(box); return true;
  }
  function planRead(root, r) {
    const plan = Object.assign({}, (r && r.plan) || {});
    root.querySelectorAll('[data-pl]').forEach(box => {
      const d = [...box.querySelectorAll('[data-pl-day][aria-pressed="true"]')].map(b => b.dataset.plDay).sort();
      const c = box.querySelector('[data-pl-c]').value.trim(), u = Math.max(0, parseInt(box.querySelector('[data-pl-u]').value, 10) || 0);
      if (c || d.length) plan[box.dataset.pl] = { c, d, u }; else delete plan[box.dataset.pl];
    });
    return plan;
  }
  window.Roster = { mount, render, planHTML, planClick, planInput, planRead, planOf, planFee, unitOf };
})();
