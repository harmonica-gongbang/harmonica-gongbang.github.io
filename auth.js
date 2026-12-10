/* Google 로그인 + '내 악보' 계정 동기화
   - 로그인하면 악보를 Realtime Database의 users/{uid}/scores 에 저장합니다.
   - 규칙(database.rules.json)으로 본인만 읽고 쓸 수 있습니다.
   - 화면 쪽 처리는 index.html의 window.HGMine 이 맡습니다. */
import { getFb, SDK } from './fb.js';

const M = window.HGMine;
if (M) (async () => {
  try {
    const app = await getFb();
    if (!app) return;
    const A = await import(SDK + 'firebase-auth.js');
    const D = await import(SDK + 'firebase-database.js');
    const auth = A.getAuth(app);
    const db = D.getDatabase(app);
    const prov = new A.GoogleAuthProvider();
    prov.setCustomParameters({ prompt: 'select_account' });
    let uid = null, off = null;
    const clean = x => JSON.parse(JSON.stringify(x));

    window.HGCloud = {
      async login() {
        try { await A.signInWithPopup(auth, prov); }
        catch (e) {
          const c = e && e.code || '';
          if (c === 'auth/popup-blocked' || c === 'auth/operation-not-supported-in-environment') return A.signInWithRedirect(auth, prov);
          if (c !== 'auth/popup-closed-by-user' && c !== 'auth/cancelled-popup-request') M.authError(c || String(e));
        }
      },
      logout() { return A.signOut(auth); },
      // 악보 사진 인식 사용 횟수 (하루 단위)
      async getUse(day) { if (!uid) return 0; const s = await D.get(D.ref(db, 'users/' + uid + '/aiUse/' + day)); return s.val() || 0; },
      addUse(day) { if (!uid) return Promise.reject(new Error('not signed in')); return D.runTransaction(D.ref(db, 'users/' + uid + '/aiUse/' + day), n => (n || 0) + 1); },
      // upd: { 악보id: 악보 | null(삭제) }
      patch(upd) {
        if (!uid) return Promise.reject(new Error('not signed in'));
        return D.update(D.ref(db, 'users/' + uid + '/scores'), clean(upd));
      }
    };

    A.onAuthStateChanged(auth, u => {
      if (off) { off(); off = null; }
      uid = u ? u.uid : null;
      M.setUser(u ? { uid: u.uid, name: u.displayName || '', email: u.email || '' } : null);
      if (u) off = D.onValue(D.ref(db, 'users/' + u.uid + '/scores'),
        s => M.setCloud(Object.values(s.val() || {})),
        e => M.authError(e && e.code || 'read'));
    });
    M.ready();
  } catch (e) {
    console.warn('로그인 기능을 불러오지 못했습니다', e);
  }
})();
