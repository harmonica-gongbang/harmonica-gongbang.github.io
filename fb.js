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
