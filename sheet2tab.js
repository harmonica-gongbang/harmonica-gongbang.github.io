/* 악보 사진·PDF → 멜로디 (Gemini, Firebase AI Logic)
   로그인한 사람만, 하루 AI_DAILY_LIMIT회까지. 사용 횟수는 users/{uid}/aiUse/{날짜}에 기록합니다. */
import { CONFIG, AI_SDK, AI_MODEL, AI_MODEL_BACKUP, APPCHECK_SITE_KEY, AI_DAILY_LIMIT } from './fb.js';

let modelP = null;
async function getModel() {
  if (!modelP) modelP = (async () => {
    const { initializeApp, getApps } = await import(AI_SDK + 'firebase-app.js');
    const app = getApps().find(a => a.name === 'ai') || initializeApp(CONFIG, 'ai');
    if (APPCHECK_SITE_KEY) {
      const ac = await import(AI_SDK + 'firebase-app-check.js');
      ac.initializeAppCheck(app, { provider: new ac.ReCaptchaEnterpriseProvider(APPCHECK_SITE_KEY), isTokenAutoRefreshEnabled: true });
    }
    const m = await import(AI_SDK + 'firebase-ai.js');
    const ai = m.getAI(app, { backend: new m.GoogleAIBackend() });
    // 생각 수준: 최고(기본값)는 몇 분씩 걸려 시간 초과, 최저는 대충 읽고 지어냄 → 중간
    const TL = m.ThinkingLevel || {}, lvl = TL.MEDIUM || TL.LOW;
    const thinking = lvl ? { thinkingConfig: { thinkingLevel: lvl } } : {};
    const mk = name => m.getGenerativeModel(ai, {
      model: name,
      generationConfig: { responseMimeType: 'application/json', temperature: 0, maxOutputTokens: 8192, ...thinking }
    }, { timeout: 170000 });
    return { main: mk(AI_MODEL), backup: AI_MODEL_BACKUP ? mk(AI_MODEL_BACKUP) : null };
  })().catch(e => { modelP = null; throw e; });
  return modelP;
}

const PROMPT = `You are an optical music recognition engine. Transcribe the melody of this sheet music EXACTLY as printed, so a harmonica player can play it.
Read ONLY the first page. Work staff by staff (system by system), top to bottom, and inside each staff measure by measure, left to right.
For each staff, first count the barlines to know how many measures it has, then write exactly that many measures.
Read every notehead's vertical position carefully against the five staff lines (treble clef: bottom line E4, lines E4 G4 B4 D5 F5, spaces F4 A4 C5 E5; ledger line below = C4). Do NOT guess from a familiar tune and do NOT repeat a previous measure unless it is printed the same.
Lyrics under the notes help: usually one syllable per note.
Transcribe only the main melody (top voice / vocal line). Ignore lyrics text, chord symbols, accompaniment, watermarks.
Apply the key signature and accidentals (an accidental lasts until the end of its measure). Tie: write the tied continuation as the same pitch with a trailing "~" (e.g. "C5:0.5~" then next note "C5:1"), so each measure keeps its own beats.
Write repeats, D.S., Coda and 1st/2nd endings once, in printed order (do not expand them).
Durations are in quarter-note beats after a colon (omit for 1): eighth C4:0.5, dotted eighth C4:0.75, sixteenth C4:0.25, quarter C4, dotted quarter C4:1.5, half C4:2, dotted half C4:3, whole C4:4, eighth triplet C4:1/3. Rests: R, R:0.5, R:2 ...
Notes: letter + optional # or b + octave, e.g. C4, F#4, Bb4.
Return JSON: {"title": "", "timeSignature": "4/4", "staves": [ {"measures": ["C4:0.5 C4:0.5 D4 E4:2", "..."]} ], "confidence": "high|medium|low", "note": "짧은 한국어 설명 또는 빈 문자열"}.
If the image is not sheet music, return staves [] and explain in note.`;

const NOTE_TOK = /^(?:[A-G](?:#|b)?-?\d|R)(?::(?:\d+(?:\.\d+)?|\d+\/\d+))?~?$/;

const beatsOf = t => { const m = t.replace(/~$/, '').match(/:(.+)$/); if (!m) return 1; const v = m[1].includes('/') ? m[1].split('/').reduce((a, b) => a / b) : parseFloat(m[1]); return v > 0 ? v : 1; };

// staves → 입력 형식. 붙임줄(~)은 다음 같은 음과 합쳐 한 음으로 만듦. 박자가 안 맞는 마디 수도 셈
function build(staves, ts) {
  const per = (() => { const [n, d] = String(ts).split('/').map(Number); return n && d ? n * 4 / d : 4; })();
  let bad = 0, total = 0;
  const lines = [];
  (Array.isArray(staves) ? staves : []).forEach(st => {
    const ms = (st && Array.isArray(st.measures) ? st.measures : []).map(x => String(x || '').split(/\s+/).filter(t => NOTE_TOK.test(t)));
    ms.forEach((toks, i) => { if (!toks.length) return; total++; const sum = toks.reduce((a, t) => a + beatsOf(t), 0); if (Math.abs(sum - per) > 0.05 && !(i === 0 && lines.length === 0 && sum < per)) bad++; });
    const parts = ms.filter(t => t.length).map(t => t.join(' '));
    if (parts.length) lines.push(parts.join(' | '));
  });
  // 붙임줄 합치기 (마디선·줄바꿈을 건너서도)
  let src = lines.join('\n');
  const toks = src.split(/(\s+)/), out = [];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (/~$/.test(t)) {
      const pitch = t.replace(/:.*$/, '').replace(/~$/, ''); let d = beatsOf(t), j = i + 1, sep = '';
      while (j < toks.length) {
        if (/^\s+$/.test(toks[j]) || toks[j] === '|') { sep += toks[j]; j++; continue; }
        const nt = toks[j];
        if (nt.replace(/:.*$/, '').replace(/~$/, '') === pitch) { d += beatsOf(nt); const more = /~$/.test(nt); toks[j] = ''; j++; if (!more) break; continue; }
        break;
      }
      out.push(pitch + (Math.abs(d - 1) < 1e-6 ? '' : ':' + (+d.toFixed(3))));
      continue;
    }
    out.push(t);
  }
  src = out.join('').split('\n').map(l => l.replace(/\s+/g, ' ').replace(/(\|\s*)+\|/g, '|').replace(/^\s*\|\s*|\s*\|\s*$/g, '').trim()).filter(Boolean).join('\n');
  return { src, bad, total };
}

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

function toB64(file) {
  return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = () => no(r.error); r.readAsDataURL(file); });
}

// 큰 사진은 긴 변 2000px JPEG로 줄여 보냄
async function shrink(file) {
  if (!/^image\//.test(file.type) || file.size < 1.5e6) return file;
  try {
    const bmp = await createImageBitmap(file), k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.9));
    return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch (e) { return file; }
}

/* usage: { used(): Promise<number>, add(): Promise<void> } — index.html이 계정 DB로 구현해 넘겨줍니다 */
export async function readSheet(file, { usage, onProgress = () => {} } = {}) {
  if (!/^(image\/(png|jpe?g|webp|heic|heif)|application\/pdf)$/.test(file.type)) throw new Error('TYPE');
  if (file.size > 15e6) throw new Error('SIZE');
  const day = today();
  if (usage && (await usage.used(day)) >= AI_DAILY_LIMIT) throw new Error('LIMIT');
  onProgress('AI를 준비하는 중…');
  const model = await getModel();
  const f = await shrink(file);
  onProgress('악보를 읽는 중… (보통 10~30초)');
  const parts = [PROMPT, { inlineData: { mimeType: f.type, data: await toB64(f) } }];
  let res;
  try { res = await model.main.generateContent(parts); }
  catch (e) {
    // 주 모델을 쓸 수 없으면(없는 모델·권한·사용량) 예비 모델로 한 번 더
    if (!model.backup || /DEADLINE|deadline|timeout/i.test(String(e && e.message))) throw e;
    onProgress('다른 AI 모델로 다시 읽는 중…');
    res = await model.backup.generateContent(parts);
  }
  if (usage) await usage.add(day).catch(() => {});
  let j;
  try { j = JSON.parse(res.response.text().replace(/^```(?:json)?|```$/g, '').trim()); } catch (e) { throw new Error('PARSE'); }
  const ts = /^\d+\/\d+$/.test(j.timeSignature || '') ? j.timeSignature : '4/4';
  const { src, bad, total } = build(j.staves || (j.melody ? [{ measures: String(j.melody).split(/\||\n/) }] : []), ts);
  if (!src) { const err = new Error('NO_MELODY'); err.note = j.note || ''; throw err; }
  return { src, title: String(j.title || '').slice(0, 40), ts, confidence: j.confidence || 'medium', note: String(j.note || '').slice(0, 200), bad, total };
}

export const DAILY_LIMIT = AI_DAILY_LIMIT;
