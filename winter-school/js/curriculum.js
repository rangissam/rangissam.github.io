/* 학부모 페이지 — 전체 커리큘럼 (반별 배우는 내용 + 전체 시간표) */
(function () {
  const { $, esc, S, GC, GN2, tagHTML, hlHTML, seatHTML, feeTxt, cntOf, gradeRange, toast } = WS;
  const C = window.WS_COURSES;
  const ORDER = ['use', 'code', 'cert', 'make'];
  const LVS = { e: [4, 6], m: [7, 9], h: [10, 12] };
  const F = { g: 'all', lv: '', q: '' };
  let MON = 'all', GROUPS = [];
  /* '파이썬 기초반 (토)'와 '파이썬 기초반 (일)'처럼 이름이 같은 반은 한 과정으로 묶어요 */
  const base = n => String(n || '').replace(/\s*\([^)]*\)\s*$/, '').trim();

  function ctText(ct) {
    if (!ct) return '';
    if (ct.kind === 'lv') return [ct.n, ...ct.base, ...ct.adv, ct.why || ''].join(' ');
    if (ct.kind === 'tool') return ct.tools.map(t => [t.n, ...t.base, ...t.adv].join(' ')).join(' ');
    if (ct.kind === 'cert') return ct.certs.map(x => [x.n, ...x.l].join(' ')).join(' ') + ' ' + ct.note;
    return '';
  }
  function build() {
    const map = new Map();
    S.state.classes.forEach(x => {
      const c = S.CL[x.id]; if (!c) return;
      const k = c.g + '|' + base(c.n);
      if (!map.has(k)) map.set(k, { g: c.g, name: base(c.n), ids: [] });
      map.get(k).ids.push(c.id);
    });
    GROUPS = [...map.values()].sort((a, b) => ORDER.indexOf(a.g) - ORDER.indexOf(b.g));
    GROUPS.forEach(G => {
      const cs = G.ids.map(id => S.CL[id]);
      G.who = [...new Set(cs.map(c => c.who).filter(Boolean))].join(' / ');
      G.hl = [...new Set(cs.map(c => c.hl).filter(Boolean))];
      G.note = [...new Set(cs.map(c => c.note).filter(Boolean))];
      G.ct = C ? C.contentOf(cs[0]) : null;
      const r = cs.map(gradeRange);
      G.range = [Math.min(...r.map(x => x[0])), Math.max(...r.map(x => x[1]))];
      G.text = [G.name, G.who, ...G.hl, ...G.note, ctText(G.ct)].join(' ').toLowerCase();
    });
  }

  const list = a => '<ul>' + a.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>';
  const NUM = '①②③④⑤⑥⑦⑧';
  const nlist = a => '<ul class="list-unstyled mb-0">' + a.map((x, i) => '<li class="mb-1">' + NUM[i] + ' ' + esc(x) + '</li>').join('') + '</ul>';
  const lv2 = (b, a, n) => { const f = n ? nlist : list; return '<div class="lvs"><div class="lvc"><p class="lvh"><b>입문 단계</b></p>' + f(b) + '</div><div class="lvc"><p class="lvh"><b>활용 단계</b></p>' + f(a) + '</div></div>'; };
  function contentHTML(ct) {
    if (!ct) return '';
    if (ct.kind === 'lv') return '<p class="cur-st">배우는 내용</p>' + lv2(ct.base, ct.adv) + (ct.why ? '<p class="cur-why">' + esc(ct.why) + '</p>' : '');
    if (ct.kind === 'tool') return '<p class="cur-st">배우는 내용</p><p class="cur-sub"><b>학교 수행평가 준비 - 파워포인트, 한글, 엑셀</b><br>세 프로그램 중 골라서 내 수준에 맞춰 배워요. 눌러서 펼쳐 보세요.</p>' +
      ct.tools.map((t, i) => '<details class="cur-d"' + (i ? '' : ' open') + '><summary>' + esc(t.n) + '</summary>' + (t.both ? '<p class="cur-sub mt-2"><b>초등</b></p>' + lv2(t.both[0].base, t.both[0].adv, 1) + '<p class="cur-sub mt-2"><b>중·고등</b></p>' + lv2(t.both[1].base, t.both[1].adv, 1) : lv2(t.base, t.adv, 1)) + '</details>').join('');
    if (ct.kind === 'cert') return '<p class="cur-st">준비하는 자격증</p><p class="cur-cnote">' + esc(ct.note) + '</p><div class="lvs">' +
      ct.certs.map(x => '<div class="lvc"><p class="lvh"><b>' + esc(x.n) + '</b></p>' + list(x.l) + '</div>').join('') + '</div>';
    return '';
  }
  function whenHTML(G) {
    return '<div class="cur-when">' + G.ids.map(id => {
      const c = S.CL[id];
      return '<div class="cw">' + tagHTML(c.term) + ' ' + seatHTML(id) + '<div class="cw-t"><b>' + esc(c.day) + ' ' + esc(c.t) + '</b> <span>· ' + esc(cntOf(id)) + '</span></div>' + (feeTxt(id) ? '<div class="fee">' + feeTxt(id) + '</div>' : '') + '</div>';
    }).join('') + '</div>';
  }
  function cardHTML(G) {
    return '<article class="cur-card" id="cur-' + esc(G.ids[0]) + '" style="--c:' + (GC[G.g] || GC.use) + '">' +
      '<h3><i></i>' + esc(G.name) + '</h3>' +
      (G.hl.length ? '<div class="mt-1">' + G.hl.map(h => hlHTML(h)).join(' ') + '</div>' : '') +
      '<p class="who">대상 ' + esc(G.who || '-') + '</p>' + whenHTML(G) + contentHTML(G.ct) +
      G.note.map(n => '<p class="cnote">' + esc(n) + '</p>').join('') +
      '<div class="cur-cta"><a class="btn btn-primary btn-sm" href="apply.html">접수하기</a><a class="btn btn-outline-secondary btn-sm" href="#timetable" data-tt="' + esc(G.g) + '">시간표에서 보기</a></div></article>';
  }
  function match(G) {
    if (F.g !== 'all' && G.g !== F.g) return false;
    if (F.lv) { const r = LVS[F.lv]; if (G.range[1] < r[0] || G.range[0] > r[1]) return false; }
    if (F.q) { const ws = F.q.toLowerCase().split(/\s+/).filter(Boolean); if (!ws.every(w => G.text.indexOf(w) >= 0)) return false; }
    return true;
  }
  function renderList() {
    const shown = GROUPS.filter(match);
    if (!$('#curList')) return;
    $('#curList').innerHTML = shown.length ? ORDER.map(g => {
      const gs = shown.filter(G => G.g === g);
      return gs.length ? '<h2 class="cur-gh" style="--c:' + GC[g] + '"><i></i>' + esc(GN2[g]) + ' <small>' + gs.length + '개 과정</small></h2><div class="cur-grid">' + gs.map(cardHTML).join('') + '</div>' : '';
    }).join('') : '<div class="panel mt-4 text-secondary">조건에 맞는 과정이 없어요. 분류나 학년을 바꿔 보세요.</div>';
    if ($('#cfCount')) $('#cfCount').textContent = '전체 ' + GROUPS.length + '개 과정 중 ' + shown.length + '개를 보여 드려요. 고른 분류는 아래 시간표에도 적용돼요.';
  }
  function tt() { WS.renderTT({ edit: false, filter: F.g, mon: MON }); }
  /* 정규 시간표: 과정·교육비와 요일별 수업 시간(잔여석·마감) */
  function renderReg() {
    const R = S.REG; if (!R || !$('#regInfo')) return;
    const cs = R.courses.map(c => '<li style="--c:' + (GC[c.g] || GC.use) + '"><b>' + esc(c.n) + '</b><span>' + (c.cnt ? c.cnt + '회' : '') + (c.fee && WS.showFee() ? ' · <span class="fee">' + WS.won(c.fee) + '</span>' : '') + (c.pick ? ' · 파워포인트·한글·엑셀 중 선택' : '') + '</span></li>').join('');
    const days = WS.WORDER.filter(d => R.slots.some(x => x.day === d));
    const xs = days.map(d => '<div class="rs-row"><b>' + WS.W[d] + '</b><div class="rs-cells">' + R.slots.filter(x => x.day === d).map(x => { const full = WS.regFull(x.id), l = WS.regLeft(x.id); return '<span class="rs-cell view' + (full ? ' full' : '') + '"><span><b>' + esc(WS.hm(x.s)) + '</b><small>' + (full ? '마감' : l == null ? '' : '잔여 ' + l + '석') + '</small></span></span>'; }).join('') + '</div></div>').join('');
    if (!$('#regInfo')) return;
    $('#regInfo').innerHTML = (cs ? '<p class="fw-bold mb-1 mt-3">정규 과정</p><ul class="hf-list">' + cs + '</ul>' : '') + (xs ? '<p class="fw-bold mb-1 mt-3">수업 가능한 시간</p><div class="rs">' + xs + '</div>' : '');
  }
  function setG(g) {
    F.g = g;
    document.querySelectorAll('#cfG button').forEach(b => b.classList.toggle('active', b.dataset.f === g));
    renderList(); tt();
  }

  async function start() {
    WS.navToggle(); WS.demoBanner();
    if ($('#cfG')) $('#cfG').innerHTML = [['all', '전체']].concat(ORDER.map(g => [g, GN2[g]])).map(([k, l]) => '<button type="button" class="btn btn-outline-secondary btn-sm' + (k === 'all' ? ' active' : '') + '" data-f="' + k + '">' + esc(l) + '</button>').join('');
    const r = await WS.loadPublic();
    build(); renderReg();
    const qs = new URLSearchParams(location.search);
    if (LVS[qs.get('lv')]) { F.lv = qs.get('lv'); if ($('#cfLv')) $('#cfLv').value = F.lv; }
    if (ORDER.indexOf(qs.get('g')) >= 0) setG(qs.get('g')); else { renderList(); tt(); }
    document.addEventListener('click', e => {
      const t = e.target.closest('button,a'); if (!t) return;
      if (t.dataset.f) { setG(t.dataset.f); return; }
      if (t.dataset.m) { MON = t.dataset.m; document.querySelectorAll('#mtabs button').forEach(b => b.classList.toggle('active', b.dataset.m === MON)); tt(); return; }
      if (t.dataset.tt) { e.preventDefault(); setG(t.dataset.tt); $('#timetable').scrollIntoView({ block: 'start', behavior: 'smooth' }); }
    });
    if ($('#cfLv')) $('#cfLv').addEventListener('change', e => { F.lv = e.target.value; renderList(); });
    if (location.hash && location.hash.length > 1) { const el = document.getElementById(location.hash.slice(1)); if (el) el.scrollIntoView(); }
    if (r.offline && !WS.DEMO) toast('최신 시간표를 불러오지 못해 기본 시간표를 보여 드려요.');
  }
  start();
})();
