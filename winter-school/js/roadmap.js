/* 학부모 페이지 — 과정 길찾기, 노선도, 전체 시간표 */
(function () {
  const { $, esc, ST, LN, TL, TM, S, hr, per, perTxt, clash, freeTxt, stDays, stW, termCnt, pairOf, tagHTML, hlHTML, noteHTML, slotHTML, toast, CFG } = WS;
  let CL = {};

  /* ---------- 수업 내용 ---------- */
  const TOOL = {
    ppt: { n: '파워포인트', ask: '파워포인트로 발표 자료를 혼자 만들어 본 적이 있나요?',
      base: ['디자인 테마, 그림·도형, 표와 차트, 애니메이션 기본', 'AI로 발표 목차를 잡고 검색으로 확인해 출처 달기', '결과물: 자기소개 슬라이드를 동영상으로 저장'],
      adv: ['슬라이드 마스터로 디자인 통일, 인포그래픽·SmartArt', '수행평가 자료 조사와 AI 이미지 쓸 때 주의점', '결과물: 수행평가 실전 주제 슬라이드와 녹화 동영상'] },
    hwp: { n: '한글', ask: '한글로 표가 들어간 문서를 혼자 만들어 본 적이 있나요?',
      base: ['저장 규칙과 글자 모양, 표, 그림·도형', '쪽 설정과 인쇄, AI로 찾은 자료에 출처 달기', '결과물: 나의 겨울방학 계획서'],
      adv: ['스타일·개요, 머리말·쪽 번호·각주', '표와 차트로 자료 정리, 차례 자동 만들기', '결과물: 교과 탐구보고서 (중고등은 수행평가 양식)'] },
    xls: { n: '엑셀', ask: '엑셀로 표를 만들고 합계를 내 본 적이 있나요?',
      base: ['입력과 서식, SUM·AVERAGE 같은 기본 함수', '정렬·필터, 막대·꺾은선 차트', '결과물: 나의 용돈 관리표와 차트'],
      adv: ['IF·COUNTIF·VLOOKUP, 조건부 서식', '피벗 테이블로 공공데이터 분석', '결과물: 데이터 분석 보고서 (중고등은 컴활 2급 실기 유형 맛보기)'] },
    dl: { n: '컴퓨터 기본기', ask: '폴더 정리와 인터넷 검색을 혼자서 잘하는 편인가요?',
      base: ['윈도우 11 파일·폴더 정리와 타자', '인터넷 검색 기초, 안전한 계정과 피싱 문자 구별', '결과물: 우리 동네 소개 카드 (출처 표기)'],
      adv: ['고급 검색과 진짜 정보 가려내기', '저작권과 무료 자료, AI 답 검증하기', '결과물: 디지털 안전 가이드북'] }
  };
  const BLK = {
    base: ['엔트리로 이동·반복·조건·신호·변수 익히기', 'AI에게 게임 아이디어를 묻고 검색으로 비교하기', '결과물: 피하기 미니 게임'],
    adv: ['게임 규칙 설계, 리스트와 복제본', '엔트리 인공지능 블록 (번역·읽어주기·음성 인식)', '결과물: 교과 연계 AI 퀴즈 게임']
  };
  const INFO = {
    base: ['중학교 정보 교과의 순차·반복·선택 구조를 엔트리로 익히기', '문제를 단계로 나누고 순서도로 설명하기', '결과물: 수행평가형 미니 프로젝트'],
    adv: ['변수·리스트·함수로 조건이 여러 개인 문제 해결하기', '작품 만들기와 설명하기, 학교 수행평가 유형으로 실전 연습', '결과물: 수행평가 실전 프로젝트와 설명 자료']
  };
  TOOL.info = { n: '정보 수행평가', ask: '엔트리로 작품을 혼자 만들어 본 적이 있나요?', base: INFO.base, adv: INFO.adv };
  const PY = {
    base: ['출력과 변수, 입력, 조건문, 반복문 기초 문법', '예제 따라 하기 → 기본 미션, 에러는 AI에게 묻고 직접 실행해 확인', '결과물: 숫자 맞히기 게임'],
    adv: ['같은 문법으로 조건이 여러 겹인 도전 미션', 'AI가 만든 코드를 읽고 더 짧고 알기 쉬운 코드로 고치기', '결과물: 터틀 그림 작품이나 나만의 미니 게임']
  };
  const CERT = {
    itq: { n: 'ITQ', l: ['한글·엑셀·파워포인트 중 한 과목을 골라 준비', '기출 유형을 제한 시간 안에 완성하는 연습', '2027년 시험은 2월 13일(토)·28일(일) 예정이에요. 공지가 나오면 다시 안내해요.'] },
    cos: { n: 'COS (블록코딩)', l: ['엔트리·스크래치로 보는 10문제 실기 시험', '시험 유형 익히기 → 기출 연습 → 실전 모의시험', '우리 원에서 응시하고, 끝나면 바로 점수 확인'] },
    cospro: { n: 'COS Pro 파이썬 2급', l: ['50분 10문제, 1,000점 만점에 600점 이상 합격', '시험 유형 익히기 → 기출 풀이 → 실전 모의시험', '우리 원에서 응시하고, 끝나면 바로 점수 확인'] },
    khl: { n: '컴퓨터활용능력 2급', l: ['필기: 컴퓨터 일반·스프레드시트 일반, 40문항 40분', '실기: 엑셀 (MS Office 2021), 40분, 70점 이상 합격', '필기에 먼저 합격한 뒤 실기에 응시'] }
  };
  const APP = {
    base: ['원하는 기능을 AI에게 단계별로 설명해 공부 도우미 웹앱 만들기', '만든 웹앱을 직접 써 보며 고칠 점 찾기', '결과물: 단어장이나 공부 계획표 웹앱 1개'],
    adv: ['AI가 만든 코드를 읽고 어디를 고칠지 스스로 찾기', '저장·체크·점수 기록 같은 기능 직접 더하기', '결과물: 시험 기간에 실제로 쓸 공부 도우미 웹앱']
  };
  const VIBE = {
    base: ['생활 속 불편한 점 찾기, 누가·왜·어떤 기능인지 기획서 쓰기', 'AI와 대화하며 첫 버전 만들고 직접 써 보기', '결과물: 기획서와 웹 서비스 첫 버전'],
    adv: ['기획서를 기능 단위로 쪼개 AI에게 정확히 요청하기', '오류를 스스로 찾아 고치고 다른 사람 의견으로 개선하기', '결과물: 기획서와 완성한 웹 서비스 (포트폴리오)']
  };
  const WHY = {
    py: 'AI가 코드를 대신 써 주는 시대일수록 문제를 작게 나누고, 순서를 세우고, 결과가 맞는지 판단하는 힘이 필요해요. 그 생각하는 힘을 기르는 코딩이 바로 파이썬이에요.',
    make: 'AI에게 만들어 달라고만 하면 생각하는 힘은 자라지 않아요. 이 반에서는 만들 것을 AI에게 정확히 설명하고, AI가 만든 코드를 읽고 고치며 생각하는 힘을 길러요. 그 바탕이 되는 코딩이 바로 파이썬이에요.'
  };
  const GN = { e45: '초등 4~5학년', e6: '초등 6학년', m: '중학생', h: '고등학생' };
  const LVT = { base: '입문', adv: '활용' };
  const sec = c => c.grade === 'm' || c.grade === 'h';
  const hlTxt = id => CL[id] && CL[id].hl ? ' · ' + CL[id].hl : '';
  const opt2 = (k, id) => ({ k, l: () => CL[id].n, s: () => { const ids = pairOf(id); return CL[id].day + ' ' + CL[id].t + ' · ' + (ids.length > 1 ? termCnt(ids) : TL[CL[id].term] + ' ' + CL[id].d.length + '회') + hlTxt(id); } });

  /* ---------- 질문 ---------- */
  const N = {
    grade: { key: 'grade', short: '학년', q: '아이는 지금 몇 학년인가요?', hint: '지금 다니는 학년으로 골라 주세요. 윈터스쿨은 초등 4학년부터 고등학생까지 들을 수 있어요.',
      opts: [{ k: 'e45', l: '초등 4~5학년' }, { k: 'e6', l: '초등 6학년', s: '오전 초등반, 오후 중고등반 모두 가능' }, { k: 'm', l: '중학생' }, { k: 'h', l: '고등학생' }],
      next: () => 'goal' },
    goal: { key: 'goal', short: '하고 싶은 것', q: '이번 방학에 가장 해 보고 싶은 것은 무엇인가요?', hint: '가장 가까운 하나만 골라 주세요. 함께 들으면 좋은 반은 결과에서 알려 드려요.',
      opts: [{ k: 'use', l: '학교 과제·수행평가를 잘하고 싶어요', s: c => (c.grade === 'e6' || c.grade === 'm') ? '한글 · 파워포인트 · 엑셀 · 정보 교과 코딩' : '한글 보고서 · 파워포인트 발표 · 엑셀 표' }, { k: 'code', l: '코딩을 배우고 싶어요', s: '엔트리 블록코딩 · 파이썬' }, { k: 'cert', l: '자격증을 따고 싶어요', s: 'ITQ · COS · COS Pro · 컴활 2급' }, { k: 'make', l: 'AI와 함께 무언가 만들어 보고 싶어요', s: c => sec(c) ? '공부 도우미 웹앱 · 내 아이디어로 만드는 서비스' : '엔트리 인공지능 블록으로 AI 작품 만들기' }],
      next: c => ({ use: 'tool', code: 'cexp', cert: 'cert', make: sec(c) ? 'make' : 'END' })[c.goal] },
    tool: { key: 'tool', short: '과목', q: '어떤 과제를 잘하고 싶나요?', hint: '활용반은 한 반에서 각자 고른 프로그램을 자기 수준에 맞춰 배워요.',
      opts: [{ k: 'ppt', l: '파워포인트', s: '발표 자료 · 수행평가 슬라이드' }, { k: 'hwp', l: '한글', s: '보고서 · 안내문 같은 문서' }, { k: 'xls', l: '엑셀', s: '표 · 계산 · 차트' }, { k: 'info', l: '정보 교과 코딩 수행평가', s: () => CL.c6.n + ' · 엔트리로 준비해요', show: c => c.grade === 'e6' || c.grade === 'm' }, { k: 'dl', l: '컴퓨터 기본기', s: '파일 정리 · 검색 · 안전한 인터넷' }],
      next: () => 'lvl' },
    lvl: { key: 'lvl', short: '경험', q: c => TOOL[c.tool].ask, hint: '같은 반이어도 경험에 따라 배우는 내용이 달라요. 첫 수업 전 진단평가로 한 번 더 확인해요.',
      opts: [{ k: 'n', l: '거의 처음이에요' }, { k: 's', l: '조금 해 봤어요', s: '보고 따라 하면 할 수 있어요' }, { k: 'y', l: '혼자서 완성할 수 있어요' }],
      next: c => c.grade === 'e6' && c.tool !== 'info' ? 't6' : 'END' },
    t6: { key: 't6', short: '시간', q: '초6은 초등반과 중고등반 중에 고를 수 있어요. 어느 쪽이 좋을까요?', hint: c => c.goal === 'use' ? '중고등 활용반에서는 중학교 수행평가를 미리 볼 수 있어요.' : CL.c6.n + '은 중학교 정보 교과 수행평가 대비반이에요.',
      opts: c => c.goal === 'use' ? [opt2('am', 'c1'), opt2('pm', 'c5')] : [opt2('am', 'c2'), opt2('pm', 'c6')],
      next: () => 'END' },
    cexp: { key: 'cexp', short: '코딩 경험', q: '코딩을 해 본 적이 있나요?', hint: '학교나 학원에서 조금이라도 해 봤다면 해 본 쪽으로 골라 주세요.',
      opts: [{ k: 'none', l: '처음이에요' }, { k: 'blk', l: '블록코딩을 해 봤어요', s: '엔트리 · 스크래치' }, { k: 'py', l: '파이썬을 조금 배웠어요' }],
      next: c => c.cexp === 'none' ? (c.grade === 'e45' ? 'END' : c.grade === 'e6' ? 't6' : 'cstart') : c.cexp === 'blk' ? (c.grade === 'h' ? 'END' : 'cnext') : 'pnext' },
    cstart: { key: 'cstart', short: '시작 방법', q: '코딩을 어떻게 시작하고 싶나요?', hint: () => CL.c6.n + '은 ' + perTxt('c6') + ', 파이썬 기초반은 ' + perTxt('c7') + ' 수업해요.',
      opts: [{ k: 'blk', l: '엔트리로 차근차근', s: () => CL.c6.n + ' · ' + CL.c6.day + hlTxt('c6') }, { k: 'py', l: '바로 파이썬으로', s: '파이썬 기초반 · AI 시대에 생각하는 힘을 기르는 코딩' }],
      next: () => 'END' },
    cnext: { key: 'cnext', short: '다음 도전', q: '블록코딩 다음에는 무엇에 도전할까요?', hint: '',
      opts: c => c.grade === 'm'
        ? [{ k: 'info', l: '학교 정보 수행평가 대비', s: () => CL.c6.n + ' · ' + CL.c6.day + ' ' + hr('c6') }, { k: 'py', l: '파이썬 시작하기', s: 'AI 시대에 생각하는 힘을 기르는 코딩' }]
        : [{ k: 'deep', l: '블록코딩 더 깊게', s: '게임 설계 · 엔트리 인공지능 블록' }, { k: 'py', l: '파이썬 시작하기', s: '글자로 코딩하는 첫걸음' }],
      next: c => c.cnext === 'deep' && c.grade === 'e6' ? 't6' : 'END' },
    pnext: { key: 'pnext', short: '다음 목표', q: '파이썬 다음 목표는 무엇인가요?', hint: '',
      opts: [{ k: 'cos', l: 'COS Pro 자격증 따기', s: '우리 원에서 바로 응시' }, { k: 'base', l: '파이썬 실력 더 탄탄히', s: '파이썬 기초반 도전 미션' }, { k: 'make', l: '내가 쓸 웹앱 만들기', s: 'AI와 함께 만드는 웹앱', show: sec }],
      next: c => c.pnext === 'cos' ? 'ftime' : c.pnext === 'make' ? 'make' : 'END' },
    cert: { key: 'cert', short: '자격증', q: '어떤 자격증을 생각하고 있나요?', hint: '',
      opts: [{ k: 'itq', l: 'ITQ', s: '한글 · 엑셀 · 파워포인트 중 한 과목' }, { k: 'cos', l: 'COS · COS Pro', s: '코딩 자격증 · 우리 원에서 응시' }, { k: 'khl', l: '컴퓨터활용능력 2급', s: '필기 + 엑셀 실기' }, { k: 'unsure', l: '아직 잘 모르겠어요', s: '질문 하나로 골라 드려요' }],
      next: c => c.cert === 'cos' ? 'cosq' : c.cert === 'unsure' ? 'lean' : 'ftime' },
    lean: { key: 'lean', short: '자신 있는 쪽', q: '아이가 더 좋아하거나 자신 있는 쪽은?', hint: '',
      opts: [{ k: 'doc', l: '문서 · 발표 만들기', s: 'ITQ로 안내해요' }, { k: 'code', l: '코딩', s: 'COS · COS Pro로 안내해요' }],
      next: c => c.lean === 'code' ? 'cosq' : 'ftime' },
    cosq: { key: 'cosq', short: '배운 코딩', q: '어떤 코딩을 배웠나요?', hint: 'COS는 블록코딩, COS Pro는 파이썬으로 시험을 봐요.',
      opts: [{ k: 'blk', l: '블록코딩', s: '엔트리 · 스크래치 → COS' }, { k: 'py', l: '파이썬', s: '→ COS Pro' }, { k: 'none', l: '아직 배운 적 없어요', s: '블록코딩반과 함께 COS 준비' }],
      next: () => 'ftime' },
    ftime: { key: 'ftime', short: '자격증반 시간', q: '자격증 준비반, 어느 시간이 편한가요?', hint: '두 시간 모두 같은 자격증을 준비해요.',
      opts: [{ k: 'am', l: () => CL.c3.day + ' ' + CL.c3.t, s: () => CL.c3.d.length + '회 · ' + per('c3') }, { k: 'pm', l: () => CL.c9.day + ' ' + CL.c9.t, s: () => CL.c9.d.length + '회 · ' + per('c9') }],
      next: () => 'END' },
    make: { key: 'make', short: '만들고 싶은 것', q: '어떤 걸 만들어 보고 싶나요?', hint: '두 반 모두 중고등학생 반이에요. AI에게 맡기지 않고, AI와 함께 생각하며 만들어요.',
      opts: [{ k: 'app', l: '공부할 때 쓸 나만의 도우미', s: () => '단어장 · 공부 계획표 · 단원 퀴즈 웹앱' + hlTxt('c4') }, { k: 'vibe', l: '내 아이디어로 만드는 서비스', s: '불편한 점 찾기 → 기획서 → 웹 서비스' }, { k: 'both', l: '둘 다 해 보고 싶어요', s: () => CL.c4.day + ' ' + hr('c4') + ' · ' + CL.vb.day + ' ' + hr('vb') + (clash('c4', 'vb') ? '' : ' · 시간이 겹치지 않아요') }],
      next: () => 'END' }
  };
  const val = (v, c) => typeof v === 'function' ? v(c) : v;
  const optsOf = (n, c) => (typeof n.opts === 'function' ? n.opts(c) : n.opts).filter(o => !o.show || o.show(c));

  /* ---------- 도착역 정하기 ---------- */
  function decide(c) {
    const R = { items: [], st: [], routes: [], learn: [], lv: null, why: '', learnNote: '', next: [], notes: [], level: '', track: '' };
    const s = sec(c);
    const add = (st, route, ids, name, pick) => { ids = ids.filter(id => CL[id]); if (!ids.length) return; R.st.push(st); R.routes.push(route); R.items.push({ st, ids, name: name || (ids.length > 1 ? CL[ids[0]].n : CL[ids[0]].nm), pick }); };
    const PICK = '1월반과 2월반은 따로 운영해요. 편한 달을 골라 주세요.';
    const setLv = (T, rec, mid) => { R.lv = { base: T.base, adv: T.adv, rec }; R.level = rec ? LVT[rec] : (mid || '진단평가로 결정'); };
    const lvOf = l => ({ n: 'base', s: '', y: 'adv' })[l];
    const blk = (id, rec, mid) => {
      const ids = pairOf(id), info = id === 'c6';
      add('blk', ['start', 'blk'], ids, null, ids.length > 1 ? PICK : '');
      R.track = info ? ((CL.c6 && CL.c6.hl) || '정보 교과 수행평가 대비') : '엔트리';
      setLv(info ? INFO : BLK, rec, mid);
      R.next.push({ st: 'py', t: (info ? '정보 교과 다음 단계는 파이썬이에요. ' : '블록코딩 다음 정거장은 ') + '파이썬 기초반 (' + stDays('py') + ')' }, { st: 'cert', t: '블록코딩 실력으로 COS 자격증도 준비할 수 있어요' + freeTxt(ids, ST.cert.cls) });
    };
    const py = (rec, note) => {
      add('py', ['start', 'blk', 'py'], ['c7', 'c8'], '파이썬 기초반', '토요일반과 일요일반은 같은 과정이에요. 편한 요일 하나를 골라 주세요.');
      R.track = '파이썬 기초 문법'; setLv(PY, rec); R.why = 'py';
      R.next.push({ st: 'cert', t: '기초 문법을 마치면 COS Pro 파이썬 2급 (우리 원에서 응시)' });
      if (s) R.next.push({ st: 'app', t: '파이썬으로 기른 생각하는 힘을 AI와 웹앱 만들기에 써 봐요' + freeTxt(['c7', 'c8'], ['c4', 'vb']) });
      if (note) R.notes.push(note);
    };
    const cert = kind => {
      const id = c.ftime === 'pm' ? 'c9' : 'c3';
      const doc = kind === 'itq' || kind === 'khl';
      add('cert', doc ? ['start', 'use', 'cert'] : ['start', 'blk', 'py', 'cert'], [id]);
      R.track = CERT[kind].n; R.learn = CERT[kind].l;
      R.learnNote = '같은 반에서도 자격증 종류와 급수, 아이 실력에 따라 다른 문제로 준비해요.';
      if (kind === 'itq') R.next.push({ st: 'use', t: '프로그램 기초부터 다지고 싶다면 활용반을 함께 들어요' + freeTxt([id], ST.use.cls) });
      if (kind === 'khl') { R.next.push({ st: 'use', t: '중고등 활용반 엑셀로 실기 기초를 함께 다져요' + freeTxt([id], pairOf('c5')) }); if (!s) R.notes.push('초등학생은 상담 때 ITQ 엑셀부터 시작할지 함께 정해요.'); }
      if (kind === 'cos') R.next.push({ st: 'py', t: 'COS 다음은 파이썬 기초반을 거쳐 COS Pro로 이어져요' });
      if (kind === 'cospro') { R.why = 'py'; R.next.push(s ? { st: 'vibe', t: '파이썬 실력을 살려 바이브코딩반에서 나만의 서비스를 만들어 봐요' } : { st: 'py', t: '문법이 아직 불안하면 파이썬 기초반을 함께 들어요' + freeTxt([id], ST.py.cls) }); }
      R.notes.push('응시료는 수강료와 별도예요.');
    };
    const make = () => {
      if (!s) {
        blk('c2', '');
        R.track = '엔트리 인공지능 블록';
        R.notes.push('학습비서 웹앱반과 바이브코딩반은 중고등학생 반이에요. 초등은 엔트리 인공지능 블록으로 AI 작품을 만들어요.');
        return;
      }
      const m = c.make;
      if (m !== 'vibe') add('app', ['start', 'app'], ['c4']);
      if (m !== 'app') add('vibe', ['start', 'app', 'vibe'], ['vb']);
      R.track = m === 'both' ? '공부 도우미 웹앱 + 웹 서비스' : m === 'app' ? 'AI 공부 도우미 웹앱' : '기획부터 완성까지 웹 서비스';
      const T = m === 'app' ? APP : m === 'vibe' ? VIBE : { base: [APP.base[0], VIBE.base[0], '결과물: 공부 도우미 웹앱과 웹 서비스 첫 버전'], adv: [APP.adv[0], VIBE.adv[0], '결과물: 공부 도우미 웹앱과 완성한 웹 서비스'] };
      setLv(T, c.cexp === 'py' ? 'adv' : '');
      R.why = 'make';
      if (m === 'app') R.next.push({ st: 'vibe', t: '공부 도우미를 만들어 봤다면, 바이브코딩반에서 내 아이디어로 서비스까지' + freeTxt(['c4'], ['vb']) });
      if (c.cexp !== 'py') R.next.push({ st: 'py', t: '생각하는 힘을 기르는 코딩, 파이썬 기초반 (' + CL.c7.day + ' ' + hr('c7') + ')을 함께 들으면 더 탄탄해져요' + freeTxt(R.items.flatMap(i => i.ids), ['c7']) });
      if (!clash('c4', 'c7') && !clash('c4', 'vb') && !clash('c7', 'vb')) R.notes.push(CL.c4.nm + ', 파이썬 기초반(' + CL.c7.day + ' ' + hr('c7') + '), ' + CL.vb.nm + '은 시간이 겹치지 않아 함께 들을 수 있어요.');
      R.notes.push('AI 서비스는 연령 기준에 맞춰 보호자 동의를 받아 사용해요.');
    };
    if (c.goal === 'use') {
      if (c.tool === 'info') blk('c6', lvOf(c.lvl), '입문 또는 활용');
      else {
        const id = (s || c.t6 === 'pm') ? 'c5' : 'c1';
        const T = TOOL[c.tool];
        const ids = pairOf(id);
        add('use', ['start', 'use'], ids, null, ids.length > 1 ? PICK : '');
        R.track = T.n; setLv(T, lvOf(c.lvl), '입문 또는 활용');
        if (c.tool === 'dl') R.next.push({ st: 'use', t: '기본기를 다지면 같은 활용반에서 한글·파워포인트로 이어 가요' }, { st: 'blk', t: '코딩이 궁금하다면 블록코딩반' + freeTxt(ids, ST.blk.cls) });
        else R.next.push({ st: 'cert', t: '자격증 준비반에서 ITQ ' + T.n + ' 자격증까지 도전해요' + freeTxt(ids, ST.cert.cls) });
        if (s && c.tool === 'xls') R.next.push({ st: 'cert', t: '엑셀을 더 깊게 하려면 컴퓨터활용능력 2급' });
      }
    } else if (c.goal === 'code') {
      if (c.cexp === 'none') {
        if (c.grade === 'e45') blk('c2', 'base');
        else if (c.grade === 'e6') blk(c.t6 === 'pm' ? 'c6' : 'c2', 'base');
        else if (c.cstart === 'blk') blk('c6', 'base');
        else py('base');
      } else if (c.cexp === 'blk') {
        if (c.cnext === 'info') blk('c6', 'adv');
        else if (!s && c.cnext === 'deep') blk(c.t6 === 'pm' ? 'c6' : 'c2', 'adv');
        else py('base');
      } else if (c.pnext === 'cos') cert('cospro');
      else if (c.pnext === 'make') make();
      else py('', '이미 배운 부분은 같은 반 안의 도전 미션으로 더 깊게 해요.');
    } else if (c.goal === 'cert') {
      const kind = (c.cert === 'itq' || c.lean === 'doc') ? 'itq' : c.cert === 'khl' ? 'khl' : (c.cosq === 'py' ? 'cospro' : 'cos');
      if (c.cosq === 'none') { const b = pairOf(s ? 'c6' : 'c2'); add('blk', ['start', 'blk'], b, null, b.length > 1 ? PICK : ''); R.level = '입문'; }
      cert(kind);
      if (c.cosq === 'none') R.notes.unshift('블록코딩반에서 엔트리 기초를 배우면서 자격증 준비반에서 COS를 준비해요.');
    } else make();
    return R;
  }
  function replay(ans) {
    let c = {}, node = 'grade';
    const steps = [];
    for (const k of ans) {
      if (node === 'END') break;
      const n = N[node], o = optsOf(n, c).find(x => x.k === k);
      if (!o) break;
      c = Object.assign({}, c, { [n.key]: k });
      steps.push({ node, o, c });
      node = n.next(c);
    }
    return { c, node, steps };
  }
  function reach(node, c, acc) {
    if (node === 'END') { decide(c).routes.forEach(r => acc.push(r)); return acc; }
    const n = N[node];
    for (const o of optsOf(n, c)) { const c2 = Object.assign({}, c, { [n.key]: o.k }); reach(n.next(c2), c2, acc); }
    return acc;
  }

  /* ---------- 노선도 ---------- */
  const E = [['start', 'use', 'doc'], ['start', 'blk', 'code'], ['start', 'app', 'make'], ['use', 'cert', 'doc'], ['blk', 'py', 'code'], ['py', 'cert', 'code'], ['app', 'vibe', 'make']];
  const AN = { start: { doc: 8, code: 20, make: 32 }, cert: { doc: 20, code: 36 } };
  const LST = { doc: ['use', 'cert'], code: ['blk', 'py', 'cert'], make: ['app', 'vibe'] };
  let MS = { mode: 'q', on: new Set(Object.keys(ST)), dest: new Set(), nx: new Set(), edges: new Set() };
  let animate = false;
  const segs = (t, sep) => t.split(sep).map(x => '<span class="nw">' + esc(x) + '</span>').join(sep + '<wbr>');
  let net, svg;
  function buildStations() {
    net.querySelectorAll('.st').forEach(el => el.remove());
    net.insertAdjacentHTML('beforeend', Object.keys(ST).map(k => {
      const s = ST[k], dc = k === 'start' ? ' s' : s.x ? ' c' : '', w = k === 'start' ? '초4~고3' : stW(k);
      return '<button class="st" type="button" data-st="' + k + '" style="grid-column:' + s.col + ';grid-row:' + s.row + ';--c:' + s.c + '"><span class="dk"><i class="dot' + dc + '"></i></span><span class="lb"><em class="tag">도착</em><em class="tag nx">다음 정거장</em><b>' + esc(s.n) + '</b><small class="sub">' + segs(s.s, '·') + '</small><small class="w">' + segs(w, ' · ') + '</small></span></button>';
    }).join(''));
    $('#lines').innerHTML = Object.keys(LST).map(l => '<div class="ln" style="--c:' + LN[l].c + '"><h3><i></i>' + LN[l].n + ' <small>' + LN[l].d + '</small></h3><ol>' +
      LST[l].map(k => { const s = ST[k]; return '<li><button class="lst' + (s.x ? ' cx' : '') + '" type="button" data-st="' + k + '" style="--c:' + s.c + '"><em class="tag">도착</em><em class="tag nx">다음 정거장</em><b>' + esc(s.n) + '</b><small>' + esc(s.s) + ' · ' + esc(stW(k)) + (s.x ? ' · 환승역' : '') + '</small></button></li>'; }).join('') + '</ol></div>').join('');
  }
  function round(pts, r) {
    let d = 'M' + pts[0][0] + ' ' + pts[0][1];
    for (let i = 1; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
      const d1 = Math.hypot(x1 - x0, y1 - y0) || 1, d2 = Math.hypot(x2 - x1, y2 - y1) || 1, rr = Math.min(r, d1 / 2, d2 / 2);
      d += 'L' + (x1 + (x0 - x1) / d1 * rr).toFixed(1) + ' ' + (y1 + (y0 - y1) / d1 * rr).toFixed(1) + 'Q' + x1 + ' ' + y1 + ' ' + (x1 + (x2 - x1) / d2 * rr).toFixed(1) + ' ' + (y1 + (y2 - y1) / d2 * rr).toFixed(1);
    }
    const L = pts[pts.length - 1];
    return d + 'L' + L[0] + ' ' + L[1];
  }
  function draw() {
    if (!net || !net.offsetParent) return;
    const box = net.getBoundingClientRect();
    const pt = (k, l) => {
      const btn = net.querySelector('.st[data-st="' + k + '"]'), dk = btn.querySelector('.dk').getBoundingClientRect(), b = btn.getBoundingClientRect();
      return { x: +(dk.left + dk.width / 2 - box.left).toFixed(1), y: +(dk.top - box.top + ((AN[k] && AN[k][l]) || 20)).toFixed(1), xr: +(b.right - box.left).toFixed(1) };
    };
    svg.innerHTML = E.map(([a, b, l]) => {
      const p = pt(a, l), q = pt(b, l);
      const d = Math.abs(p.y - q.y) < 1 ? 'M' + p.x + ' ' + p.y + 'H' + q.x : round([[p.x, p.y], [p.xr, p.y], [p.xr, q.y], [q.x, q.y]], 14);
      const on = MS.edges.has(a + '>' + b);
      const cls = MS.mode === 'r' ? (on ? 'hot' + (animate ? ' an' : '') : 'dim') : (on ? '' : 'dim');
      return '<path class="ed ' + cls + '" d="' + d + '" stroke="' + LN[l].c + '" pathLength="1"/>';
    }).join('');
  }
  function setMap(anim) {
    document.querySelectorAll('.st[data-st],.lst[data-st]').forEach(el => {
      const k = el.dataset.st, dest = MS.dest.has(k), nx = !dest && MS.nx.has(k), on = MS.on.has(k);
      el.classList.toggle('dest', dest); el.classList.toggle('nx', nx); el.classList.toggle('off', !on && !nx);
    });
    animate = !!anim && MS.mode === 'r'; draw(); animate = false;
  }
  function routeState(routes) {
    const on = new Set(['start']), edges = new Set();
    routes.forEach(r => r.forEach((k, i) => { on.add(k); if (i) edges.add(r[i - 1] + '>' + k); }));
    return { on, edges };
  }
  function showStation(k) {
    const s = ST[k], box = $('#stinfo');
    if (k === 'start') { box.innerHTML = '<h3 style="--c:' + s.c + '"><i></i>출발역</h3><p class="mb-0">왼쪽 질문에 답하며 길을 찾아요. 답할수록 갈 수 없는 역은 흐려져요.</p>'; return; }
    box.innerHTML = '<h3 style="--c:' + s.c + '"><i></i>' + esc(s.n) + '</h3><p class="mt-1 mb-0">' + esc(s.p) + '</p><div class="sig">' +
      s.cls.filter(id => CL[id]).map(id => { const c = CL[id]; return '<div><b>' + esc(c.nm) + '</b> ' + hlHTML(c.hl) + '<p class="who">대상 ' + esc(c.who) + '</p>' + slotHTML(id) + noteHTML(c.note) + '</div>'; }).join('') + '</div>';
  }

  /* ---------- 결과 ---------- */
  let lastR = null, lastC = null, COPIED = false;
  function lvHTML(R) {
    if (!R.lv) return '<div class="sec"><h3>이런 걸 준비해요</h3><ul class="mt-2 mb-0">' + R.learn.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' + (R.learnNote ? '<p class="lvlead">' + esc(R.learnNote) + '</p>' : '') + '</div>';
    const rec = R.lv.rec;
    const card = k => '<div class="lvc' + (rec === k ? ' rec' : rec ? ' dim' : '') + '"><p class="lvh"><b>' + LVT[k] + ' 단계</b>' + (rec === k ? '<span class="badge text-bg-success">추천</span>' : '') + '</p><ul>' + R.lv[k].map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div>';
    return '<div class="sec"><h3>같은 반이어도 수준에 따라 배우는 내용이 달라요</h3><p class="lvlead">' + (rec ? '답해 주신 경험으로는 ' + LVT[rec] + ' 단계가 잘 맞아요. ' : '어느 단계에서 시작할지는 첫 수업 전 진단평가로 정해요. ') + '진단평가 결과에 따라 아이마다 다른 내용과 미션으로 수업해요.</p><div class="lvs">' + card('base') + card('adv') + '</div></div>';
  }
  function resultHTML(c, R) {
    const title = R.items.map(i => i.name).join(' + ');
    const cards = R.items.map(it => {
      const s = ST[it.st], first = CL[it.ids[0]];
      const sameDay = it.ids.every(id => CL[id].day === first.day);
      const head = it.ids.length > 1 ? (sameDay ? it.ids.map(id => TL[CL[id].term]).join(' 또는 ') : it.ids.map(id => CL[id].day + '요일').join(' 또는 ')) : TL[first.term];
      return '<div class="dc" style="--c:' + s.c + '"><h3><i></i>' + esc(it.name) + '</h3>' + (first.hl ? '<div class="mt-1">' + hlHTML(first.hl) + '</div>' : '') + '<p class="who">대상 ' + esc(first.who) + (head ? ' · ' + esc(head) : '') + '</p>' + it.ids.map(slotHTML).join('') + (it.pick ? '<p class="pick alert alert-warning py-2 px-3 mb-0">' + esc(it.pick) + '</p>' : '') + noteHTML(first.note) + '</div>';
    }).join('');
    const badges = (R.track ? '<span class="badge text-bg-primary">' + esc(R.track) + '</span> ' : '') + (R.level ? '<span class="badge text-bg-success">' + esc(R.level === '진단평가로 결정' ? '단계: 진단평가로 결정' : '추천 단계: ' + R.level) + '</span>' : '');
    return '<div class="res"><p class="arrive"><i>✓</i>도착했어요</p><h2 tabindex="-1">' + esc(title) + '</h2>' +
      (badges ? '<div class="badges mt-2">' + badges + '</div>' : '') + cards +
      (R.why ? '<div class="why"><p class="wyt">AI 시대, 생각하는 힘은 파이썬 코딩으로</p><p>' + esc(WHY[R.why]) + '</p></div>' : '') + lvHTML(R) +
      '<div class="sec">' + (R.next.length ? '<h3>다음 정거장</h3><ul class="nxl">' + R.next.map(n => '<li><button class="nxb" type="button" data-goto="' + n.st + '" style="--c:' + ST[n.st].c + '"><i></i><span><b>' + esc(ST[n.st].n) + '</b><span>' + esc(n.t) + '</span></span></button></li>').join('') + '</ul>' : '') + '</div>' +
      (R.notes.length ? '<div class="notes">' + R.notes.map(x => '<p>' + esc(x) + '</p>').join('') + '</div>' : '') +
      '<div class="cta"><p class="ctat">이 반으로 접수할까요?</p><p class="sub">접수 페이지에 추천 반이 표시돼 있어요. 접수하면 원장님이 확인하고 연락드려요.</p>' +
      '<button class="btn btn-primary btn-lg w-100 mt-2" type="button" data-act="apply">이 반으로 접수하기</button>' +
      '<div class="consult"><b>접수 전에 먼저 상담하고 싶다면</b><ol><li>결과를 복사하고</li><li>카카오톡 상담창에 붙여 넣어 주세요.</li></ol><div class="d-grid gap-2 mt-2" style="grid-template-columns:1fr 1fr"><button class="btn btn-outline-primary" type="button" data-act="copy" id="copyBtn">① 결과 복사</button><a class="btn btn-outline-secondary" id="kakaoBtn" data-kakao="1" href="' + esc(CFG.KAKAO) + '" target="_blank" rel="noopener">② 카카오톡 상담</a></div><div id="copyslot"></div></div></div>' +
      '<div class="mt-2"><button class="btn btn-link px-0" type="button" data-act="reset">처음부터 다시 찾기</button></div></div>';
  }
  function questionHTML(node, c, i) {
    const n = N[node], hint = val(n.hint, c);
    return '<div class="q"><p class="qn">질문 ' + (i + 1) + '</p><h2 tabindex="-1">' + esc(val(n.q, c)) + '</h2>' + (hint ? '<p class="hint">' + esc(hint) + '</p>' : '') +
      '<div class="list-group opts">' + optsOf(n, c).map(o => { const s = val(o.s, c); return '<button class="list-group-item list-group-item-action" type="button" data-k="' + o.k + '"><b>' + esc(val(o.l, c)) + '</b>' + (s ? '<span>' + esc(s) + '</span>' : '') + '</button>'; }).join('') + '</div>' +
      (i ? '<div class="mt-2"><button class="btn btn-link px-0" type="button" data-act="back">‹ 이전 질문</button></div>' : '') + '</div>';
  }
  function resultText(c, R) {
    const L = ['[' + (CFG.ACADEMY || '랑이쌤컴퓨터') + ' 윈터스쿨 길찾기 결과]', '학년: ' + GN[c.grade]];
    R.items.forEach(it => L.push('추천 반: ' + (it.ids.length > 1 ? it.name : CL[it.ids[0]].n) + ' (' + it.ids.map(id => (CL[id].term !== 'both' ? TL[CL[id].term] + ' ' : '') + CL[id].day + ' ' + CL[id].t).join(' 또는 ') + (it.ids.length === 1 && CL[it.ids[0]].hl && CL[it.ids[0]].hl !== R.track ? ' · ' + CL[it.ids[0]].hl : '') + ')'));
    R.items.forEach(it => { const n = CL[it.ids[0]].note; if (n) L.push('참고: ' + n); });
    const fees = R.items.flatMap(it => it.ids).filter(id => WS.feeTxt(id)).map(id => CL[id].nm + ' ' + WS.won(CL[id].fee));
    if (fees.length) L.push('교육비: ' + fees.join(', '));
    if (R.track) L.push('과정: ' + R.track + (R.level ? ' · ' + R.level : ''));
    if (R.next.length) L.push('다음 정거장: ' + ST[R.next[0].st].n);
    L.push('이 반으로 상담 받고 싶어요.');
    return L.join('\n');
  }

  /* ---------- 그리기 ---------- */
  const KEY = 'ws27-roadmap';
  let ans = WS.ls.get(KEY, []);
  if (!Array.isArray(ans)) ans = [];
  function render(moveFocus) {
    const r = replay(ans);
    ans = ans.slice(0, r.steps.length);
    WS.ls.set(KEY, ans);
    const trail = $('#trail');
    if (trail) trail.innerHTML = r.steps.map((s, i) => '<li><span><span class="tq">' + esc(N[s.node].short) + '</span><span class="ta">' + esc(val(s.o.l, s.c)) + '</span></span><button class="btn btn-link btn-sm" type="button" data-back="' + i + '">바꾸기</button></li>').join('');
    const from = $('#odFrom'), to = $('#odTo');
    if (from) { from.textContent = r.c.grade ? GN[r.c.grade] : '우리 아이'; from.classList.toggle('wait', !r.c.grade); }
    const sub = net && net.querySelector('.st[data-st="start"] .sub');
    if (sub) sub.textContent = r.c.grade ? GN[r.c.grade] : '우리 아이';
    const stage = $('#stage');
    if (r.node === 'END') {
      const R = decide(r.c);
      lastR = R; lastC = r.c; COPIED = false;
      stage.innerHTML = resultHTML(r.c, R);
      if (to) { to.textContent = R.items.map(i => i.name).join(' + '); to.classList.remove('wait'); }
      const rs = routeState(R.routes);
      MS = { mode: 'r', on: rs.on, edges: rs.edges, dest: new Set(R.st), nx: new Set(R.next.map(n => n.st)) };
    } else {
      lastR = null;
      stage.innerHTML = questionHTML(r.node, r.c, r.steps.length);
      if (to) { to.textContent = '질문에 답하면 나와요'; to.classList.add('wait'); }
      const rs = routeState(reach(r.node, r.c, []));
      MS = { mode: 'q', on: rs.on, edges: rs.edges, dest: new Set(), nx: new Set() };
    }
    setMap(moveFocus);
    if (moveFocus) {
      const h = stage.querySelector('h2'); if (h) h.focus({ preventScroll: true });
      const top = stage.getBoundingClientRect().top;
      if (top < 80 || top > innerHeight - 120) stage.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
  }
  function markCopied() {
    COPIED = true;
    const b = $('#copyBtn'); if (b) { b.textContent = '복사했어요 ✓'; b.classList.replace('btn-outline-primary', 'btn-success'); }
    const k = $('#kakaoBtn'); if (k) k.classList.replace('btn-outline-secondary', 'btn-primary');
  }
  async function copyResult(auto) {
    if (!lastR) return;
    const txt = resultText(lastC, lastR);
    if (await WS.copyText(txt)) { markCopied(); toast(auto ? '결과를 복사해 두었어요. 상담창에 붙여 넣어 주세요.' : '복사했어요. 이제 카카오톡 상담창에 붙여 넣어 주세요.'); return; }
    const slot = $('#copyslot'); if (!slot) return;
    slot.innerHTML = '<p class="small text-secondary mt-2 mb-0">아래 글을 길게 눌러 복사한 뒤 상담창에 붙여 넣어 주세요.</p><textarea class="form-control copybox" id="copybox" readonly></textarea>';
    const ta = $('#copybox'); ta.value = txt; ta.focus(); ta.select();
  }
  function goApply() {
    if (!lastR) { location.href = 'apply.html'; return; }
    WS.ls.set('ws27-pick', { grade: lastC.grade, items: lastR.items.map(i => ({ ids: i.ids, name: i.name })), text: resultText(lastC, lastR), at: Date.now() });
    location.href = 'apply.html';
  }

  /* ---------- 전체 시간표 ---------- */
  let FILTER = 'all', MON = '1';
  const CHIPS = [['all', '전체'], ['use', '문서·발표'], ['code', '코딩'], ['cert', '자격증'], ['make', '만들기']];
  function tt() { WS.renderTT({ edit: false, filter: FILTER, mon: MON }); }

  /* ---------- 시작 ---------- */
  document.addEventListener('click', e => {
    const t = e.target.closest('button,a');
    if (!t) return;
    if (t.dataset.k) { ans.push(t.dataset.k); render(true); return; }
    if (t.dataset.back != null) { ans = ans.slice(0, +t.dataset.back); render(true); return; }
    const act = t.dataset.act;
    if (act === 'back') { ans.pop(); render(true); return; }
    if (act === 'reset') { ans = []; render(true); return; }
    if (act === 'copy') { copyResult(false); return; }
    if (act === 'apply') { goApply(); return; }
    if (t.dataset.kakao) { if (lastR && !COPIED) copyResult(true); return; }
    if (t.dataset.goto) { showStation(t.dataset.goto); $('#stinfo').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
    if (t.dataset.st) { showStation(t.dataset.st); return; }
    if (t.dataset.f) { FILTER = t.dataset.f; document.querySelectorAll('#chips button').forEach(b => b.classList.toggle('active', b.dataset.f === FILTER)); tt(); return; }
    if (t.dataset.m) { MON = t.dataset.m; document.querySelectorAll('#mtabs button').forEach(b => b.classList.toggle('active', b.dataset.m === MON)); tt(); return; }
  });
  async function start() {
    WS.navToggle(); WS.demoBanner();
    net = $('#net'); svg = $('#svg');
    const chips = $('#chips');
    if (chips) chips.innerHTML = CHIPS.map(([k, l]) => '<button type="button" class="btn btn-outline-secondary btn-sm' + (k === 'all' ? ' active' : '') + '" data-f="' + k + '">' + l + '</button>').join('');
    const r = await WS.loadPublic();
    CL = S.CL;
    const mc = $('#mCount'); if (mc) mc.textContent = '반 ' + S.state.classes.length + '개';
    buildStations();
    render(false);
    tt();
    const fl = $('#finderLoading'); if (fl) fl.remove();
    new ResizeObserver(() => draw()).observe(net);
    if (r.offline && !WS.DEMO) toast('최신 시간표를 불러오지 못해 기본 시간표를 보여 드려요.');
  }
  start();
})();
