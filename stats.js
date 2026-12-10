/* ───────────────────────────────────────────────
   접속자 지표 (현재 접속 · 오늘 · 전체) — Firebase Realtime Database 사용
   1) Firebase 콘솔에서 웹 앱을 만들면 나오는 firebaseConfig 값을 아래 CONFIG에 붙여 넣으세요.
      (apiKey 등은 공개되어도 되는 값입니다. 데이터 보호는 데이터베이스 '규칙'으로 합니다)
   2) databaseURL이 비어 있으면 지표는 숨겨지고 사이트는 그대로 동작합니다.
   셈 방법
   - 현재 접속: 지금 페이지를 열어 둔 브라우저 탭 수
   - 오늘: 한국 시간 기준 오늘 처음 들어온 브라우저 수 (같은 브라우저는 하루 한 번만)
   - 전체: 날마다 센 '오늘' 숫자의 누적 합
   ─────────────────────────────────────────────── */
const CONFIG = {
  apiKey: 'AIzaSyCuQJoN8x5uT_TNw9go1SSUYVF8pV1Z4Z8',
  authDomain: 'harmonica-gongbang.firebaseapp.com',
  databaseURL: 'https://harmonica-gongbang-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'harmonica-gongbang',
  storageBucket: 'harmonica-gongbang.firebasestorage.app',
  messagingSenderId: '1027822803421',
  appId: '1:1027822803421:web:2d044b8b07ff78e508fe34'
};

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';

(async () => {
  const boxes = [...document.querySelectorAll('.stats-strip')];
  if (!CONFIG.databaseURL || !boxes.length) return;
  try {
    const { initializeApp } = await import(SDK + 'firebase-app.js');
    const db = await import(SDK + 'firebase-database.js');
    const app = initializeApp(CONFIG);
    const d = db.getDatabase(app);

    // 한국 시간 날짜 (YYYY-MM-DD)
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

    // 현재 접속: 연결될 때마다 내 자리를 만들고, 연결이 끊기면 자동 삭제
    const me = db.push(db.ref(d, 'online'));
    db.onValue(db.ref(d, '.info/connected'), snap => {
      if (snap.val() !== true) return;
      db.onDisconnect(me).remove().then(() => db.set(me, true));
    });

    // 오늘·전체: 이 브라우저가 오늘 처음이면 한 번만 +1
    let seen = '';
    try { seen = localStorage.getItem('hg.visit.day') || ''; } catch (e) {}
    if (seen !== today) {
      await db.runTransaction(db.ref(d, 'daily/' + today), n => (n || 0) + 1);
      await db.runTransaction(db.ref(d, 'total'), n => (n || 0) + 1);
      try { localStorage.setItem('hg.visit.day', today); } catch (e) {}
    }

    const nf = new Intl.NumberFormat('ko-KR');
    const put = (k, v) => boxes.forEach(b => { const el = b.querySelector(`[data-k="${k}"]`); if (el) el.textContent = nf.format(v || 0); });
    db.onValue(db.ref(d, 'online'), s => put('online', s.size));
    db.onValue(db.ref(d, 'daily/' + today), s => put('today', s.val()));
    db.onValue(db.ref(d, 'total'), s => put('total', s.val()));
    boxes.forEach(b => { b.hidden = false; });
  } catch (e) {
    console.warn('접속자 지표를 불러오지 못했습니다', e);
  }
})();
