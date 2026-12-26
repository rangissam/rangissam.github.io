/* 랑이쌤컴퓨터 윈터스쿨 — 세 페이지가 함께 쓰는 도구 (날짜, 반 계산, 시간표 그리기, 서버 연결) */
(function () {
  const CFG = window.APP_CONFIG || {};
  const DEMO = !CFG.GAS_URL;
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

  /* ---------- 날짜 ---------- */
  const W = '일월화수목금토';
  const WORDER = [1, 2, 3, 4, 5, 6, 0];
  const pad = n => String(n).padStart(2, '0');
  const toD = s => new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  const isoOf = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const addDay = s => { const d = toD(s); d.setDate(d.getDate() + 1); return isoOf(d); };
  const wdOf = s => toD(s).getDay();
  const md = s => (+s.slice(5, 7)) + '/' + (+s.slice(8, 10));
  const fmt = s => md(s) + '(' + W[wdOf(s)] + ')';
  const dayLabel = days => WORDER.filter(d => days.indexOf(d) >= 0).map(d => W[d]).join('·');
  const okIso = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '');

  /* ---------- 노선·분류 (로고 색) ---------- */
  const LOGO = { navy: '#00009D', yellow: '#FEC700', pink: '#C81653', green: '#7CAF11' };
  const LN = {
    doc: { n: '수행평가 대비선', c: LOGO.green, d: '학교 과제 → 문서 자격증' },
    code: { n: '코딩선', c: LOGO.navy, d: '블록 → 파이썬 → 코딩 자격증' },
    make: { n: '코딩활용선', c: LOGO.pink, d: '중고등 · AI와 웹앱 만들기' }
  };
  const GC = { use: LOGO.green, code: LOGO.navy, cert: '#333333', make: LOGO.pink };
  const GN2 = { use: '수행평가 대비', code: '코딩', cert: '자격증', make: '코딩 활용' };
  const TL = { jan: '1월반', feb: '2월반', both: '1~2월 연결' };
  const TM = { jan: [1], feb: [2], both: [1, 2] };
  const ST = {
    start: { n: '출발', s: '우리 아이', c: '#333333', col: 1, row: 2, cls: [] },
    use: { n: '활용반', s: '한글·파워포인트·엑셀', c: LN.doc.c, col: 2, row: 1, cls: [], p: '한 반에서 각자 고른 프로그램을 자기 수준에 맞춰 배우는 반이에요.' },
    blk: { n: '블록코딩반', s: '엔트리 · 오후반은 정보 수행평가 대비', c: LN.code.c, col: 2, row: 2, cls: [], p: '엔트리로 반복·조건·변수를 익혀요. 오후반은 중학교 정보 교과 수행평가 대비반이에요. 같은 반이어도 수준에 따라 다른 미션으로 수업해요.' },
    py: { n: '파이썬 기초반', s: '생각하는 힘을 기르는 코딩', c: LN.code.c, col: 3, row: 2, cls: [], p: 'AI 시대에 생각하는 힘을 기르는 코딩, 파이썬의 첫걸음이에요. 토요일반과 일요일반은 같은 과정이고, 수준에 따라 기본 미션과 도전 미션으로 나눠 수업해요.' },
    cert: { n: '자격증 준비반', s: 'ITQ·COS·COS Pro·컴활 2급', c: '#333333', col: 4, row: 1, cls: [], x: 1, p: '수행평가 대비선과 코딩선이 만나는 환승역이에요. COS·COS Pro는 우리 원에서 응시해요.' },
    app: { n: '학습비서 웹앱반', s: 'AI 공부 도우미 만들기', c: LN.make.c, col: 3, row: 3, cls: [], p: '내 공부에 맞는 공부 도우미 웹앱을 AI와 함께 만들어요. AI에게 맡기지 않고, AI가 만든 코드를 읽고 고치며 생각하는 힘을 길러요.' },
    vibe: { n: '바이브코딩반', s: '내 아이디어로 서비스', c: LN.make.c, col: 4, row: 3, cls: [], p: '생활 속 불편한 점을 골라 기획서부터 웹 서비스 완성까지 해요. 기획을 쪼개 AI에게 정확히 설명하는 생각하는 힘을 길러요.' }
  };
  const STATUS = ['접수됨', '상담 완료', '등록 확정', '대기', '취소'];

  /* ---------- 시간표 계산 ---------- */
  const S = { state: null, CL: {}, HOLS: new Map(), counts: {} };
  function derive(state) {
    S.state = state;
    const H = new Map();
    state.holidays.forEach(h => { if (!okIso(h.f)) return; const to = okIso(h.t) && h.t >= h.f ? h.t : h.f; for (let s = h.f; s <= to; s = addDay(s)) H.set(s, h.l || '휴강'); });
    S.HOLS = H;
    Object.keys(ST).forEach(k => { if (k !== 'start') ST[k].cls = state.classes.filter(c => c.st === k).map(c => c.id); });
    const CL = {};
    state.classes.forEach(c => {
      const days = Array.isArray(c.days) ? c.days : [];
      const iso = (Array.isArray(c.d) ? c.d : []).filter(x => okIso(x) && !H.has(x)).sort();
      const term = TM[c.term] ? c.term : 'jan';
      CL[c.id] = Object.assign({}, c, { days, term, iso, day: dayLabel(days), t: c.s + '~' + c.e, d: iso.map(fmt), nm: c.n + (term === 'both' ? '' : ' (' + TM[term][0] + '월)'), cap: +c.cap || 0, fee: +c.fee || 0, closed: !!c.closed || !!c.stop, stop: !!c.stop });
    });
    S.CL = CL;
    /* 정규 시간표 (윈터스쿨 시간이 안 맞는 학생용) — 저장된 값이 없으면 기본값 */
    const R0 = state.regular || (window.WS_DEFAULT && window.WS_DEFAULT.regular) || {};
    S.REG = {
      courses: (Array.isArray(R0.courses) ? R0.courses : []).filter(c => c && c.id && c.n).map(c => ({ id: String(c.id), n: String(c.n), g: c.g || 'code', cnt: +c.cnt || 0, fee: +c.fee || 0, pick: !!c.pick })),
      slots: (Array.isArray(R0.slots) ? R0.slots : []).filter(x => x && x.id && W[x.day] && /^\d{2}:\d{2}$/.test(x.s || '')).map(x => ({ id: String(x.id), day: +x.day, s: x.s, cap: +x.cap || 0, closed: !!x.closed }))
        .sort((a, b) => WORDER.indexOf(a.day) - WORDER.indexOf(b.day) || (a.s < b.s ? -1 : 1))
    };
    return CL;
  }
  const CLx = id => S.CL[id];
  /* 남은 자리가 이만큼 이하면 '곧 마감' (정원 6명 → 2자리, 정원 2~4명 → 1자리) */
  const soonOf = cap => Math.max(1, Math.round((+cap || 0) / 3));
  /* 학부모 화면에는 인원수 대신 상태만: 접수 가능 / 곧 마감 / 마감 */
  const seatWord = (l, cap) => l == null ? '' : l === 0 ? '마감' : l <= soonOf(cap) ? '곧 마감' : '접수 가능';
  /* 정규 시간: 접수 기록에는 시간 'R:아이디', 과정 'C:아이디'로 적어요 */
  const hm = s => { const h = +s.slice(0, 2), m = s.slice(3); return (h < 12 ? '오전 ' : '오후 ') + (h > 12 ? h - 12 : h) + '시' + (m !== '00' ? ' ' + +m + '분' : ''); };
  const regSlot = id => S.REG && S.REG.slots.find(x => x.id === id);
  const regCourse = id => S.REG && S.REG.courses.find(x => x.id === id);
  const regSlotTxt = x => x ? W[x.day] + ' ' + hm(x.s) : '';
  const regLeft = id => { const x = regSlot(id); if (x && x.closed) return 0; return x && x.cap ? Math.max(0, x.cap - ((S.counts || {})['R:' + id] || 0)) : null; };
  const regFull = id => regLeft(id) === 0;
  const regSeatTxt = id => { const x = regSlot(id); return seatWord(regLeft(id), x ? x.cap : 0); };
  const regLabel = tok => { const t = String(tok || ''); if (t.slice(0, 2) === 'R:') { const x = regSlot(t.slice(2)); return x ? '정규 ' + regSlotTxt(x) : t; } if (t.slice(0, 2) === 'C:') { const c = regCourse(t.slice(2)); return c ? '정규 ' + c.n : t; } return t; };
  const regFee = tok => { const t = String(tok || ''); if (t.slice(0, 2) !== 'C:') return 0; const c = regCourse(t.slice(2)); return c ? c.fee : 0; };
  const hr = id => (+S.CL[id].s.slice(0, 2)) + '시';
  const months = id => [...new Set(S.CL[id].iso.map(s => +s.slice(5, 7)))];
  const per = id => { const m = months(id); return m.length ? (m.length > 1 ? m[0] + '~' + m[m.length - 1] + '월' : m[0] + '월') : '날짜 없음'; };
  const perTxt = id => { const m = months(id); return m.length > 1 ? m[0] + '월부터 ' + m[m.length - 1] + '월까지' : m.length ? m[0] + '월에만' : '날짜를 정하는 중이에요'; };
  const clash = (a, b) => { const A = S.CL[a], B = S.CL[b]; return a !== b && A && B && A.days.some(d => B.days.indexOf(d) >= 0) && A.s < B.e && B.s < A.e; };
  const freeAny = (as, bs) => as.some(a => bs.some(b => !clash(a, b)));
  const freeTxt = (as, bs) => freeAny(as, bs) ? ' (시간이 겹치지 않아요)' : '';
  const stDays = k => dayLabel([...new Set(ST[k].cls.flatMap(id => S.CL[id] ? S.CL[id].days : []))]);
  const stW = k => [...new Set(ST[k].cls.filter(id => S.CL[id]).map(id => [S.CL[id].ab, S.CL[id].day, hr(id)].filter(Boolean).join(' ')))].join(' · ');
  const inM = (id, m) => S.CL[id].iso.filter(x => +x.slice(5, 7) === m).length;
  /* 자격증반은 준비하는 자격증에 따라 횟수가 달라서 '몇 회'로 적지 않아요 */
  const CERT_CNT = '자격증 종류에 따라 준비 횟수가 정해져요';
  const isCert = id => !!(S.CL[id] && S.CL[id].g === 'cert');
  const cntOf = id => isCert(id) ? CERT_CNT : S.CL[id].d.length + '회';
  const GBASE = { 초: 0, 중: 6, 고: 9 };
  /* 초4 → 4, 중1 → 7, 고3 → 12 */
  const gNo = g => { const m = /^(초|중|고)([1-6])$/.exec(g || ''); return m ? GBASE[m[1]] + +m[2] : 0; };
  /* 반의 '대상' 글자(예: 초4~초6, 중고등, 초6·중고등, 중1~고3 (초6 가능))로 들을 수 있는 학년 범위를 정해요.
     학년 글자가 없으면(예: 파이썬을 처음 배우는 학생) 모든 학년이 들을 수 있어요. */
  function gradeRange(c) {
    const read = t => {
      t = String(t || ''); const n = [];
      t.replace(/(초|중|고)\s*([1-6])/g, (m, a, b) => { n.push(GBASE[a] + +b); return m; });
      if (/초등/.test(t)) n.push(4, 6);
      if (/중고/.test(t)) n.push(7, 12);
      if (/중등|중학/.test(t)) n.push(7, 9);
      if (/고등|고교/.test(t)) n.push(10, 12);
      return n;
    };
    let n = read(c.who); if (!n.length) n = read(c.ab);
    return n.length ? [Math.min(...n), Math.max(...n)] : [1, 12];
  }
  const canTake = (c, g) => { const r = gradeRange(c); return g >= r[0] && g <= r[1]; };
  const termCnt = ids => [...new Set(ids.filter(id => S.CL[id]).map(id => isCert(id) ? CERT_CNT : TM[S.CL[id].term].map(m => (ids.length > 1 || S.CL[id].term === 'both' ? m + '월 ' : '') + inM(id, m) + '회').join(' · ')))].join(' / ');
  const pairOf = id => [id, id + 'f'].filter(x => S.CL[x]);
  const won = n => Number(n || 0).toLocaleString('ko-KR') + '원';
  const showFee = () => !S.state || S.state.showFee !== false;
  const feeTxt = id => { const c = S.CL[id]; return c && c.fee && showFee() ? '교육비 ' + won(c.fee) : ''; };
  /* 관리자가 '마감 처리'한 반은 자리가 남아도 마감 */
  const left = id => { const c = S.CL[id]; if (c && c.closed) return 0; return c && c.cap ? Math.max(0, c.cap - (S.counts[id] || 0)) : null; };
  const isFull = id => left(id) === 0;

  /* ---------- 작은 표시 ---------- */
  const tagHTML = t => '<span class="badge tg ' + (t || 'jan') + '">' + (TL[t] || TL.jan) + '</span>';
  const hlHTML = h => h ? '<span class="badge hlb">' + esc(h) + '</span>' : '';
  const noteHTML = n => n ? '<p class="cnote">' + esc(n) + '</p>' : '';
  const seatHTML = id => {
    const c = S.CL[id];
    if (c && c.stop) return '<span class="badge text-bg-dark">접수 마감</span>';
    const w = seatWord(left(id), c ? c.cap : 0);
    if (!w) return '';
    return w === '마감' ? '<span class="badge text-bg-secondary">마감 · 대기 접수 가능</span>' : w === '곧 마감' ? '<span class="badge text-bg-warning">곧 마감</span>' : '<span class="badge text-bg-success">접수 가능</span>';
  };
  function slotHTML(id) {
    const k = S.CL[id];
    const ms = [...new Set(k.iso.map(x => +x.slice(5, 7)))];
    return '<div class="slot">' + tagHTML(k.term) + ' ' + seatHTML(id) + '<div class="slot-t"><b>' + esc(k.day) + ' ' + esc(k.t) + '</b> <span class="text-secondary">· ' + cntOf(id) + '</span></div>' + (feeTxt(id) ? '<div class="fee">' + feeTxt(id) + '</div>' : '') +
      (ms.length ? ms.map(m => '<div class="days"><em>' + m + '월</em>' + k.iso.filter(x => +x.slice(5, 7) === m).map(x => '<span>' + esc(fmt(x)) + '</span>').join('') + '</div>').join('') : '<div class="days"><span>날짜 없음</span></div>') + '</div>';
  }

  /* ---------- 전체 시간표 (학부모: 보기 / 관리자: 편집) ---------- */
  function renderTT(opt) {
    const o = Object.assign({ edit: false, filter: 'all', mon: '1', wk: '#wk', dl: '#dl', tbl: '#tbl', note: '#termNote', hol: '#holNote' }, opt || {});
    const all = S.state.classes.map(c => S.CL[c.id]);
    const inMon = c => o.mon === 'all' || TM[c.term].indexOf(+o.mon) >= 0;
    const shown = c => o.filter === 'all' || c.g === o.filter;
    const cnt = c => c.g === 'cert' ? CERT_CNT : o.mon === 'all' ? TM[c.term].map(m => (c.term === 'both' ? m + '월 ' : '') + inM(c.id, m) + '회').join(' · ') : inM(c.id, +o.mon) + '회';
    const list = all.filter(inMon);
    /* 여러 요일에 수업하는 반은 첫 요일에만 자세히 보여 주고, 나머지 요일에는 '같은 반' 표시만 해요 */
    const first = c => WORDER.find(d => c.days.indexOf(d) >= 0);
    const chip = (c, d) => {
      const tag = o.edit ? 'button' : 'div', multi = c.days.length > 1, again = multi && d != null && d !== first(c);
      const open = '<' + tag + (o.edit ? ' type="button" data-edit="' + esc(c.id) + '" title="눌러서 수정"' : '') + ' class="tc' + (again ? ' again' : '') + '" style="--c:' + (GC[c.g] || GC.use) + (again ? ';border-style:dashed;background:#fff' : '') + '"' + (shown(c) ? '' : ' hidden') + '>';
      if (again) return open + '<b><i></i>' + esc(c.n) + '</b><span>' + W[first(c)] + '요일 반과 같은 반이에요</span><span class="p">' + esc(c.day) + ' 주 ' + c.days.length + '회 수업</span></' + tag + '>';
      return open + '<b><i></i>' + esc(c.n) + '</b>' + tagHTML(c.term) + ' ' + hlHTML(c.hl) + ' ' + seatHTML(c.id) + (o.edit && c.stop ? ' <span class="badge text-bg-danger">접수 중단</span>' : o.edit && c.closed ? ' <span class="badge text-bg-dark">수동 마감</span>' : '') +
        (multi ? '<span><strong>' + esc(c.day) + ' 주 ' + c.days.length + '회 · ' + (o.mon !== 'all' ? '모두 ' : '') + cnt(c) + '</strong></span><span>' + esc(c.t) + '</span>' : '<span>' + esc(c.t) + ' · ' + cnt(c) + '</span>') +
        '<span class="p">' + esc(c.who || '대상 미정') + '</span></' + tag + '>';
    };
    const slots = [...new Set(list.map(c => c.s))].sort();
    let h = '<div></div>' + WORDER.map(d => '<div class="wh' + (d === 0 || d === 6 ? ' we' : '') + '">' + W[d] + '</div>').join('');
    slots.forEach(s => {
      h += '<div class="wt">' + esc(s) + '</div>';
      WORDER.forEach(d => { h += '<div class="wc">' + list.filter(c => c.s === s && c.days.indexOf(d) >= 0).map(c => chip(c, d)).join('') + '</div>'; });
    });
    if (!slots.length) h += '<div class="wt"></div><div class="wc" style="grid-column:2/-1"><p class="text-secondary m-0">이 달에는 수업이 없어요.</p></div>';
    if ($(o.wk)) $(o.wk).innerHTML = h;
    if ($(o.dl)) $(o.dl).innerHTML = WORDER.map(d => {
      const cs = list.filter(c => c.days.indexOf(d) >= 0).sort((a, b) => a.s < b.s ? -1 : 1);
      if (!cs.length) return '';
      return '<div class="dlr"' + (cs.some(shown) ? '' : ' hidden') + '><b' + (d === 0 || d === 6 ? ' class="we"' : '') + '>' + W[d] + '</b><div class="cs">' + cs.map(c => chip(c, d)).join('') + '</div></div>';
    }).join('');
    if (!$(o.tbl + ' tbody')) return;
    $(o.tbl + ' tbody').innerHTML = list.map(c => {
      const nm = '<b class="nmb" style="--c:' + (GC[c.g] || GC.use) + '"><i></i>' + esc(c.n) + '</b>';
      return '<tr' + (shown(c) ? '' : ' hidden') + '><td class="nm" data-l="반">' + (o.edit ? '<button type="button" class="btn btn-link p-0 text-start" data-edit="' + esc(c.id) + '">' + nm + '</button>' : nm) + (c.hl ? '<br>' + hlHTML(c.hl) : '') + (c.note ? '<span class="tnote">' + esc(c.note) + '</span>' : '') + '</td><td data-l="기간">' + tagHTML(c.term) + '</td><td data-l="대상">' + esc(c.who) + '</td><td class="tm" data-l="요일·시간">' + esc(c.day) + ' ' + esc(c.t) + '</td><td class="cn" data-l="횟수">' + cntOf(c.id) + (c.cap ? '<br><small class="text-secondary">정원 ' + c.cap + '명</small>' : '') + (c.fee && (o.edit || showFee()) ? '<br><small class="fee">교육비 ' + won(c.fee) + (o.edit && !showFee() ? ' (학부모 화면 비공개)' : '') + '</small>' : (o.edit ? '<br><small class="text-secondary">교육비 미입력</small>' : '')) + '</td><td class="dt" data-l="수업 날짜">' + (c.d.length ? c.d.map(esc).join(', ') : '날짜 없음') + '</td></tr>';
    }).join('') || '<tr><td colspan="6" class="text-secondary">이 조건에 맞는 반이 없어요.</td></tr>';
    const sp = [...new Set(all.filter(c => c.term !== 'both').map(c => (ST[c.st] && c.st !== 'start') ? ST[c.st].n : c.n))].join('·');
    const bd = dayLabel([...new Set(all.filter(c => c.term === 'both').flatMap(c => c.days))]);
    if (o.note && $(o.note)) $(o.note).textContent = [bd ? bd + ' 반은 1월부터 2월까지 이어져요.' : '', sp ? sp + '은 1월반과 2월반을 따로 운영해요.' : '', all.some(c => c.days.length > 1) ? '월·수처럼 요일이 여러 개인 반은 한 반이고, 횟수는 모든 요일을 합친 수예요.' : '', all.some(c => c.g === 'cert') ? '자격증 준비반은 자격증 종류에 따라 준비 횟수가 정해져요.' : ''].filter(Boolean).join(' ');
    if (o.hol && $(o.hol)) $(o.hol).textContent = '수업 날짜는 휴강일(' + S.state.holidays.map(x => (x.t && x.t !== x.f ? md(x.f) + '~' + md(x.t) : md(x.f)) + ' ' + (x.l || '휴강')).join(', ') + ')을 뺀 실제 수업일이에요.';
  }

  /* ---------- 서버 연결 (구글 앱스 스크립트) / 데모 ---------- */
  const DK = { regs: 'ws27demo-regs', state: 'ws27demo-state-v2' };
  const ls = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };
  function withTimeout(p, ms) { return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]); }
  async function gas(body) {
    if (!body) { const r = await withTimeout(fetch(CFG.GAS_URL + '?action=public', { cache: 'no-store' }), 12000); return r.json(); }
    const r = await withTimeout(fetch(CFG.GAS_URL, { method: 'POST', body: JSON.stringify(body) }), 20000);
    return r.json();
  }
  function demoCounts() {
    const c = {};
    ls.get(DK.regs, []).forEach(r => { if (r.status !== '취소' && r.status !== '대기') (r.ids || []).forEach(id => { c[id] = (c[id] || 0) + 1; }); });
    return c;
  }
  const DEMO_PW = 'demo';
  async function demo(body) {
    await new Promise(r => setTimeout(r, 250));
    if (!body) return { ok: true, state: ls.get(DK.state, null), counts: demoCounts() };
    const regs = ls.get(DK.regs, []);
    if (body.action === 'apply') {
      const d = body.data || {};
      const st = ls.get(DK.state, null) || window.WS_DEFAULT;
      const cnt = demoCounts();
      if (d.website) return { ok: true, no: 'W27-0000' };
      if (d.kind === 'regular') {
        const st2 = ls.get(DK.state, null) || window.WS_DEFAULT, R = st2.regular || window.WS_DEFAULT.regular;
        const full = (d.slots || []).filter(id => { const x = R.slots.find(y => y.id === id); return x && (x.closed || (+x.cap && (cnt['R:' + id] || 0) >= +x.cap)); });
        if (full.length) return { ok: false, error: 'full', full };
        const no = 'W27-' + pad(regs.length + 1).padStart(4, '0');
        regs.push({ no, at: new Date().toISOString(), status: '접수됨', name: d.name, grade: d.grade, school: d.school, phone: d.phone, guardian: d.guardian, ids: (d.slots || []).map(x => 'R:' + x).concat((d.courses || []).map(x => 'C:' + x)), classes: d.label, pick: '', memoParent: d.ask || '', memo: '' });
        ls.set(DK.regs, regs);
        return { ok: true, no };
      }
      const stopped = (d.ids || []).filter(id => { const c = st.classes.find(x => x.id === id); return c && c.stop; });
      if (stopped.length) return { ok: false, error: 'stopped', stopped };
      const wait = (d.ids || []).filter(id => { const c = st.classes.find(x => x.id === id); return c && (c.closed || (+c.cap && (cnt[id] || 0) >= +c.cap)); });
      const okIds = (d.ids || []).filter(id => wait.indexOf(id) < 0);
      const lab = list => list.map(id => (d.labels || {})[id] || id).join(', ');
      const at = new Date().toISOString(), base = { at, name: d.name, grade: d.grade, school: d.school, phone: d.phone, guardian: d.guardian, pick: d.pick, memoParent: d.ask || '' };
      let no = '', waitNo = '';
      if (okIds.length) { no = 'W27-' + pad(regs.length + 1).padStart(4, '0'); regs.push(Object.assign({ no, status: '접수됨', ids: okIds, classes: lab(okIds), memo: '' }, base)); }
      if (wait.length) { waitNo = 'W27-' + pad(regs.length + 1).padStart(4, '0'); regs.push(Object.assign({ no: waitNo, status: '대기', ids: wait, classes: lab(wait), memo: no ? '함께 접수: ' + no : '' }, base)); }
      ls.set(DK.regs, regs);
      return { ok: true, no, waitNo, wait };
    }
    if (body.pw !== DEMO_PW) return { ok: false, error: 'auth' };
    if (body.action === 'login') return { ok: true };
    if (body.action === 'list') return { ok: true, rows: regs };
    if (body.action === 'update') { const r = regs.find(x => x.no === body.no); if (!r) return { ok: false, error: 'notfound' }; if (body.status != null) r.status = body.status; if (body.memo != null) r.memo = body.memo; if (body.ids != null) { r.ids = body.ids; r.classes = body.classes || ''; } if (body.plan != null) r.plan = body.plan; r.upd = new Date().toISOString(); ls.set(DK.regs, regs); return { ok: true }; }
    if (body.action === 'note') { const r = regs.find(x => x.no === body.no); if (!r) return { ok: false, error: 'notfound' }; r.hist = (r.hist || []).concat([{ at: new Date().toISOString(), kind: '메모', text: body.text }]); r.memo = body.text; ls.set(DK.regs, regs); return { ok: true }; }
    if (body.action === 'remove') { ls.set(DK.regs, regs.filter(x => x.no !== body.no)); return { ok: true }; }
    if (body.action === 'saveSchedule') { const s = Object.assign({}, body.state, { savedAt: new Date().toISOString() }); ls.set(DK.state, s); return { ok: true, savedAt: s.savedAt }; }
    return { ok: false, error: 'unknown' };
  }
  const call = body => DEMO ? demo(body) : gas(body);
  function validState(s) { return s && Array.isArray(s.classes) && s.classes.length && Array.isArray(s.holidays) && Array.isArray(s.months); }
  /* 시간표·신청 인원 불러오기: 서버가 안 되면 기본 시간표로 */
  async function loadPublic() {
    let state = null, counts = {}, offline = false;
    try { const r = await call(null); if (r && r.ok) { if (validState(r.state)) state = r.state; counts = r.counts || {}; } else offline = true; } catch (e) { offline = true; }
    if (!window.WS_DEFAULT) throw new Error('기본 시간표 파일(js/data.js)을 읽지 못했어요.');
    const base = () => JSON.parse(JSON.stringify(window.WS_DEFAULT));
    S.counts = counts;
    S.fromServer = !!state;
    /* 서버에 저장된 시간표가 깨져 있어도 화면이 멈추지 않게 기본 시간표로 */
    try { derive(state || base()); } catch (e) { if (!state) throw e; S.fromServer = false; offline = true; derive(base()); }
    return { offline };
  }

  /* ---------- 공통 화면 도구 ---------- */
  let toastT = 0;
  function toast(msg) {
    let t = $('#toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'app-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2800);
  }
  function navToggle() {
    document.querySelectorAll('[data-nav-toggle]').forEach(b => b.addEventListener('click', () => {
      const m = document.getElementById(b.getAttribute('aria-controls'));
      const open = !m.classList.contains('show');
      m.classList.toggle('show', open); b.setAttribute('aria-expanded', String(open));
    }));
  }
  function demoBanner() {
    if (!DEMO) return;
    const b = document.createElement('div');
    b.className = 'demo-bar';
    b.textContent = '미리보기(데모) 모드예요. 접수 내용은 이 브라우저에만 저장돼요.';
    document.body.prepend(b);
  }
  const copyText = async txt => { try { await navigator.clipboard.writeText(txt); return true; } catch (e) { return false; } };

  window.WS = { CFG, DEMO, DEMO_PW, $, esc, W, WORDER, pad, toD, isoOf, addDay, wdOf, md, fmt, dayLabel, okIso, LOGO, LN, GC, GN2, TL, TM, ST, STATUS, S, derive, CLx, hr, months, per, perTxt, clash, freeAny, freeTxt, stDays, stW, inM, termCnt, hm, regSlot, regCourse, regSlotTxt, regLeft, regFull, regSeatTxt, regLabel, regFee, soonOf, seatWord, CERT_CNT, isCert, cntOf, gNo, gradeRange, canTake, pairOf, won, showFee, feeTxt, left, isFull, tagHTML, hlHTML, noteHTML, seatHTML, slotHTML, renderTT, call, loadPublic, validState, toast, navToggle, demoBanner, copyText, ls };
})();
