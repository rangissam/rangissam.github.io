/* 수업 전 진단평가 — 학생 화면
 * 문제·정답·시간은 서버(구글 앱스 스크립트)가 정해요. 이 화면은 지금 문제 하나만 받아서 보여 줘요. */
(function () {
  const CFG = window.APP_CONFIG || {};
  const app = document.getElementById('app');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const code = (new URLSearchParams(location.search).get('c') || '').trim().toLowerCase();
  let V = null, busy = false, timer = 0, deadline = 0, answered = false, last = null;

  function withTimeout(p, ms) { return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]); }
  async function call(body) {
    const r = await withTimeout(fetch(CFG.GAS_URL, { method: 'POST', body: JSON.stringify(Object.assign({ action: 'test', code }, body)) }), 20000);
    return r.json();
  }
  function note(msg, err) { const n = document.getElementById('note'); if (n) { n.textContent = msg || ''; n.className = 'note' + (err ? ' err' : ''); } }

  /* 서버에 보내고 받은 화면을 그려요. 인터넷이 끊기면 같은 요청을 다시 보낼 수 있게 해 줘요. */
  async function send(body) {
    if (busy) return;
    busy = true; last = body;
    note('저장하는 중…');
    let r = null;
    try { r = await call(body); } catch (e) { r = null; }
    busy = false;
    if (!r || !r.ok) {
      if (r && r.error === 'code') return bad();
      note('인터넷 연결이 불안정해요. 아래 버튼을 눌러 다시 보내 주세요.', true);
      showRetry();
      return;
    }
    draw(r);
  }
  function showRetry() {
    if (document.getElementById('retry')) return;
    const b = document.createElement('button');
    b.id = 'retry'; b.className = 'btn ghost'; b.style.marginTop = '.8rem'; b.textContent = '다시 보내기';
    b.onclick = () => { b.remove(); send(last); };
    app.appendChild(b);
  }
  function bad() {
    stop();
    app.innerHTML = '<div class="center"><div class="big">🔗</div><h1>링크를 확인해 주세요</h1><p class="lead">받은 링크 주소가 잘리지 않았는지 확인하고 다시 열어 주세요. 그래도 안 되면 랑이쌤에게 알려 주세요.</p></div>';
  }
  function stop() { clearInterval(timer); timer = 0; }
  function progress(i, total) {
    return '<div class="prog"><div class="bar"><i style="width:' + Math.round(i / total * 100) + '%"></i></div><b>' + (i + 1) + ' / ' + total + '</b></div>';
  }

  function draw(v) {
    stop(); V = v; answered = false;
    if (v.done) {
      app.innerHTML = '<div class="center"><div class="big">🎉</div><h1>' + (v.name ? esc(v.name) + ' 학생, ' : '') + '수고했어요!</h1><p class="lead">진단평가를 모두 제출했어요. 결과는 랑이쌤이 확인하고 첫 수업에서 수준에 맞춰 수업할게요.</p><p class="hint mb-0">이 창은 닫아도 돼요.</p></div>';
      return;
    }
    if (v.phase === 'intro') {
      app.innerHTML = '<h1>' + (v.name ? esc(v.name) + ' 학생, ' : '') + '반가워요!</h1><p class="lead">파이썬 수업을 시작하기 전에 지금 얼마나 알고 있는지 확인해요. 시험이 아니니까 편하게, 혼자 힘으로 풀어 주세요.</p>' +
        '<ul class="rules">' +
        '<li><i>1</i><span>모두 <b>' + v.total + '문항</b>이고 10~15분쯤 걸려요.</span></li>' +
        '<li><i>2</i><span>문항마다 먼저 <b>못해요 · 조금 알아요 · 모두 알아요</b> 중 하나를 골라요. 이건 시간 제한이 없어요.</span></li>' +
        '<li><i>3</i><span>"조금 알아요"나 "모두 알아요"를 고르면 <b>확인 문제</b>가 나와요. <b>15초~45초</b> 안에 답을 골라야 해요.</span></li>' +
        '<li><i>4</i><span>한 문제는 <b>한 번만</b> 풀 수 있고, 앞 문제로 돌아갈 수 없어요.</span></li>' +
        '<li><i>5</i><span>확인 문제를 푸는 중에 <b>새로고침하거나 창을 닫으면 그 문제는 시간 초과</b>가 돼요.</span></li>' +
        '<li><i>6</i><span>모르는 건 "못해요"를 골라도 괜찮아요. 검색하거나 다른 사람에게 묻지 말아 주세요.</span></li></ul>' +
        '<button class="btn" type="button" id="go">시작하기</button><p class="note" id="note"></p>';
      document.getElementById('go').onclick = () => send({ op: 'start' });
      return;
    }
    if (v.phase === 'self') {
      app.innerHTML = progress(v.i, v.total) + '<span class="chip">' + esc(v.area) + '</span>' +
        '<p class="ask">' + esc(v.k) + '</p><p class="hint">나에게 맞는 것을 골라요. 시간 제한은 없어요.</p>' +
        '<div class="three">' +
        '<button class="btn" type="button" data-v="0"><em>🙅</em><span>못해요<small>확인 문제 없이 다음으로 넘어가요</small></span></button>' +
        '<button class="btn" type="button" data-v="1"><em>🤔</em><span>조금 알아요<small>확인 문제를 풀어요</small></span></button>' +
        '<button class="btn" type="button" data-v="2"><em>😎</em><span>모두 알아요<small>확인 문제를 풀어요</small></span></button></div>' +
        '<p class="note" id="note"></p>';
      app.querySelectorAll('[data-v]').forEach(b => b.onclick = () => {
        app.querySelectorAll('[data-v]').forEach(x => { x.disabled = true; });
        send({ op: 'self', i: v.i, v: +b.dataset.v });
      });
      return;
    }
    if (v.phase === 'q') {
      const nums = ['1', '2', '3', '4'];
      app.innerHTML = progress(v.i, v.total) +
        '<div class="timer"><div class="tb"><i id="tbar" style="width:100%"></i></div><b id="tnum">' + v.left + '초</b></div>' +
        '<p class="qk">확인 문제 · ' + esc(v.area) + '</p><p class="q">' + esc(v.q) + '</p>' +
        '<div class="choices">' + v.choices.map((c, i) => '<button type="button" data-c="' + i + '"><span>' + nums[i] + '</span>' + esc(c) + '</button>').join('') + '</div>' +
        '<p class="note" id="note">답을 누르면 바로 제출돼요. 숫자 키 1~4로 골라도 돼요.</p>';
      app.querySelectorAll('[data-c]').forEach(b => b.onclick = () => pick(+b.dataset.c));
      deadline = Date.now() + v.left * 1000;
      tick(); timer = setInterval(tick, 200);
    }
  }
  function tick() {
    if (!V || V.phase !== 'q') return;
    const ms = Math.max(0, deadline - Date.now()), s = Math.ceil(ms / 1000), pct = ms / (V.sec * 1000) * 100;
    const bar = document.getElementById('tbar'), num = document.getElementById('tnum');
    if (bar) { bar.style.width = pct + '%'; bar.className = pct <= 25 ? 'low' : pct <= 50 ? 'mid' : ''; }
    if (num) { num.textContent = s + '초'; num.className = pct <= 25 ? 'low' : ''; }
    if (ms <= 0 && !answered) {
      answered = true; stop();
      app.querySelectorAll('[data-c]').forEach(x => { x.disabled = true; });
      note('시간이 끝났어요. 다음 문제로 넘어가요.', true);
      setTimeout(() => send({ op: 'answer', i: V.i, v: '' }), 900);
    }
  }
  function pick(n) {
    if (answered || !V || V.phase !== 'q') return;
    answered = true; stop();
    const b = app.querySelector('[data-c="' + n + '"]');
    app.querySelectorAll('[data-c]').forEach(x => { x.disabled = true; });
    if (b) b.classList.add('pick');
    send({ op: 'answer', i: V.i, v: V.choices[n] });
  }
  document.addEventListener('keydown', e => {
    if (!V || V.phase !== 'q' || answered) return;
    const n = '1234'.indexOf(e.key);
    if (n >= 0 && n < V.choices.length) pick(n);
  });
  /* 확인 문제를 푸는 중에 창을 닫으려 하면 한 번 물어봐요 */
  addEventListener('beforeunload', e => { if (V && V.phase === 'q' && !answered) { e.preventDefault(); e.returnValue = ''; } });

  (async function start() {
    if (!CFG.GAS_URL) { app.innerHTML = '<p class="center">서버 주소(config.js의 GAS_URL)가 비어 있어요.</p>'; return; }
    if (!/^[a-z0-9]{8,16}$/.test(code)) return bad();
    let r = null;
    try { r = await call({ op: 'open' }); } catch (e) { r = null; }
    if (r && r.ok) return draw(r);
    if (r && r.error === 'code') return bad();
    app.innerHTML = '<div class="center"><h1>서버에 연결하지 못했어요</h1><p class="lead">인터넷 연결을 확인하고 새로고침해 주세요.</p><button class="btn" type="button" onclick="location.reload()">새로고침</button></div>';
  })();
})();
