/* 첫 화면 — 간단 과정 찾기 (학년·분야·경험 → 들을 수 있는 반 안내) */
(function () {
  const { $, esc, S, GC, GN2, canTake, cntOf, tagHTML, seatHTML } = WS;
  const LV = { e: [4, 5, 6], m: [7, 8, 9], h: [10, 11, 12] };
  const LN = { e: '초등학생', m: '중학생', h: '고등학생' };
  const GOAL = { use: '수행평가 대비', code: '코딩', make: '코딩 활용', cert: '자격증' };
  const KAKAO = (WS.CFG && WS.CFG.KAKAO) || 'http://qr.kakao.com/talk/VEuvwnoJPfX_KVBYlvZAvJXYroM-';
  let ready = false;

  const listOf = (lv, g) => !ready ? [] : S.state.classes.map(c => S.CL[c.id])
    .filter(c => c && (g === 'none' || c.g === g) && LV[lv].some(n => canTake(c, n)));
  const itemHTML = c => '<li style="--c:' + (GC[c.g] || GC.use) + '"><b>' + esc(c.nm) + '</b> ' + tagHTML(c.term) + ' ' + seatHTML(c.id) +
    '<span class="hf-meta">' + esc(c.day) + ' ' + esc(c.t) + ' · ' + esc(cntOf(c.id)) + ' · 대상 ' + esc(c.who || '-') + '</span></li>';

  function render(lv, g, ex) {
    let list = listOf(lv, g), g2 = g, note = '';
    if (g === 'make' && ready && !list.length) { note = '코딩 활용반은 중고등학생 반이에요. 초등학생은 코딩 반에서 먼저 기초를 다져요.'; g2 = 'code'; list = listOf(lv, 'code'); }
    const title = g === 'none' ? LN[lv] + '이 들을 수 있는 반이에요' : GOAL[g] + ' 분야 추천 반이에요';
    const stage = ex === 'new' ? '처음 배우는 학생은 입문 단계부터 시작해요.' : '배운 경험이 있으면 첫 수업 전 진단평가로 확인해 활용 단계부터 시작할 수 있어요.';
    const groups = g2 === 'none' ? ['use', 'code', 'cert', 'make'] : [g2];
    const body = groups.map(k => { const cs = list.filter(c => c.g === k); return cs.length ? (groups.length > 1 ? '<p class="hf-gh" style="--c:' + GC[k] + '"><i></i>' + esc(GN2[k]) + '</p>' : '') + '<ul class="hf-list">' + cs.map(itemHTML).join('') + '</ul>' : ''; }).join('');
    const link = 'curriculum.html?' + (g2 !== 'none' ? 'g=' + g2 + '&' : '') + 'lv=' + lv;
    $('#finderResult').innerHTML = '<div class="hf-res"><h3>' + esc(title) + '</h3><p class="mb-2">' + esc(LN[lv] + ' · ' + (ex === 'new' ? '처음 배워요' : '배운 경험이 있어요')) + '. ' + esc(stage) + '</p>' +
      (note ? '<p class="cnote">' + esc(note) + '</p>' : '') +
      (body || '<p class="text-secondary">' + (ready ? '조건에 맞는 반이 없어요. 카카오톡으로 상담해 주시면 맞는 반을 안내해 드릴게요.' : '반 정보를 불러오지 못했어요. 전체 커리큘럼에서 확인해 주세요.') + '</p>') +
      '<p class="reg-note mt-3 mb-0">윈터스쿨 시간표에 맞는 시간이 없을 때에는 정규 시간표에서 가능한 시간을 선택할 수 있습니다. <a href="apply.html?mode=regular">정규 시간으로 신청하기 →</a></p>' +
      '<div class="d-flex flex-wrap gap-2 mt-3"><a class="btn btn-primary" href="apply.html">수강 신청하기</a><a class="btn btn-outline-secondary" href="' + link + '">커리큘럼·시간표 자세히 보기</a><a class="btn btn-outline-secondary" href="' + KAKAO + '" target="_blank" rel="noopener">카카오톡 상담</a></div></div>';
    $('#finderResult').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  WS.navToggle(); WS.demoBanner();
  WS.loadPublic().then(() => { ready = true; const b = document.querySelector('[data-boot]'); if (b) b.remove(); }).catch(() => {});
  $('#courseFinder').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target), lv = f.get('grade'), g = f.get('goal'), ex = f.get('level');
    if (!lv || !g || !ex) { $('#finderResult').innerHTML = '<p class="text-danger fw-bold mt-3 mb-0">학년, 분야, 경험을 모두 골라 주세요.</p>'; return; }
    render(lv, g, ex);
  });
})();
