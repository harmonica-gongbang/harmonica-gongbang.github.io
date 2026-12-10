/* Firebase 공통 설정 — 접속자 지표(stats.js)와 로그인·내 악보 동기화(auth.js)가 함께 씁니다.
   apiKey 등은 공개되어도 되는 값입니다. 데이터 보호는 데이터베이스 '규칙'(database.rules.json)으로 합니다. */
export const CONFIG = {
  apiKey: 'AIzaSyCuQJoN8x5uT_TNw9go1SSUYVF8pV1Z4Z8',
  authDomain: 'harmonica-gongbang.firebaseapp.com',
  databaseURL: 'https://harmonica-gongbang-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'harmonica-gongbang',
  storageBucket: 'harmonica-gongbang.firebasestorage.app',
  messagingSenderId: '1027822803421',
  appId: '1:1027822803421:web:2d044b8b07ff78e508fe34'
};

export const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';

let p = null;
export function getFb() {
  if (!CONFIG.databaseURL) return Promise.resolve(null);
  return p || (p = import(SDK + 'firebase-app.js').then(m => m.initializeApp(CONFIG)));
}

/* 악보 사진·PDF 인식(sheet2tab.js) — Firebase AI Logic + Gemini Developer API(무료 등급)
   AI 기능은 기존 로그인·통계와 섞이지 않도록 별도 버전의 SDK와 별도 앱 이름('ai')으로 띄웁니다. */
export const AI_SDK = 'https://www.gstatic.com/firebasejs/13.4.0/';
export const AI_MODEL = 'gemini-4-hydrogen';      // 무료 등급에서 쓸 수 있는 가장 좋은 모델
export const AI_MODEL_BACKUP = 'gemini-3.8-flash'; // 위 모델을 쓸 수 없을 때
// App Check(Fraud Defense = reCAPTCHA Enterprise, 점수 기반 Web 키) 사이트 키. Firebase 콘솔 App Check에 등록한 키를 넣으세요. 비어 있으면 App Check 없이 호출합니다.
export const APPCHECK_SITE_KEY = '6LfcBEQuAAAAAGwvuI-TXVSlflctc8lnLAe2fS1-';
export const AI_DAILY_LIMIT = 10; // 한 사람당 하루 인식 횟수
