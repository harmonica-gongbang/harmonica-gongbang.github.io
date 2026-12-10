/* 악보 사진·PDF → 멜로디 (Gemini, Firebase AI Logic)
   로그인한 사람만, 하루 AI_DAILY_LIMIT회까지. 사용 횟수는 users/{uid}/aiUse/{날짜}에 기록합니다. */
import { CONFIG, AI_SDK, AI_MODEL, APPCHECK_SITE_KEY, AI_DAILY_LIMIT } from './fb.js';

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
    // 깊게 생각하기를 낮춰 응답 시간을 줄임 (기본값이면 악보 하나에 몇 분씩 걸려 시간 초과가 남)
    const thinking = m.ThinkingLevel && m.ThinkingLevel.LOW ? { thinkingConfig: { thinkingLevel: m.ThinkingLevel.LOW } } : {};
    return m.getGenerativeModel(ai, {
      model: AI_MODEL,
      generationConfig: { responseMimeType: 'application/json', temperature: 0, maxOutputTokens: 4096, ...thinking }
    }, { timeout: 120000 });
  })().catch(e => { modelP = null; throw e; });
  return modelP;
}

const PROMPT = `You are reading sheet music from an image or PDF to make a harmonica practice tab.
Work quickly. Read at most the first 2 pages and at most 48 measures.
Transcribe ONLY the main melody line (the top voice of the treble staff, or the vocal line). Ignore lyrics, chord symbols, accompaniment, bass, and lower voices.
Apply the key signature, accidentals within each measure, and ties (merge tied notes into one longer note). Treble clef middle line B4; middle C is C4. If the clef is 8va or 8vb, apply it.
If there are repeat signs or endings, write the music once in reading order without expanding repeats.
Output JSON: {"title": string (title printed on the sheet, or ""), "timeSignature": e.g. "4/4", "melody": string, "confidence": "high"|"medium"|"low", "note": short Korean sentence about anything uncertain or "" }.
melody format, tokens separated by single spaces:
- a note is letter + optional accidental (# or b) + octave number, e.g. C4, F#4, Bb3
- duration in quarter-note beats after a colon; omit for 1 beat: quarter=C4, half=C4:2, dotted half=C4:3, whole=C4:4, eighth=C4:0.5, dotted quarter=C4:1.5, sixteenth=C4:0.25, triplet eighth=C4:1/3
- rest: R with the same duration rule, e.g. R, R:2, R:0.5
- put " | " between measures, and a newline "\\n" at the end of each printed staff line.
Do not invent music that is not visible. If the image is not sheet music, return melody "" and explain in note.`;

const NOTE_TOK = /^(?:[A-G](?:#|b)?-?\d|R)(?::(?:\d+(?:\.\d+)?|\d+\/\d+))?$/;

function clean(melody) {
  const lines = String(melody || '').replace(/\r/g, '').split('\n').map(l =>
    l.replace(/\|/g, ' | ').split(/\s+/).filter(Boolean).filter(t => t === '|' || NOTE_TOK.test(t)).join(' ')
      .replace(/^(\|\s*)+/, '').replace(/(\s*\|)+$/, '').replace(/(\|\s*){2,}/g, '| '))
    .filter(l => l.trim());
  return lines.join('\n');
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
  const res = await model.generateContent([PROMPT, { inlineData: { mimeType: f.type, data: await toB64(f) } }]);
  if (usage) await usage.add(day).catch(() => {});
  let j;
  try { j = JSON.parse(res.response.text().replace(/^```(?:json)?|```$/g, '').trim()); } catch (e) { throw new Error('PARSE'); }
  const src = clean(j.melody);
  if (!src) { const err = new Error('NO_MELODY'); err.note = j.note || ''; throw err; }
  return { src, title: String(j.title || '').slice(0, 40), ts: /^\d+\/\d+$/.test(j.timeSignature || '') ? j.timeSignature : '4/4', confidence: j.confidence || 'medium', note: String(j.note || '').slice(0, 200) };
}

export const DAILY_LIMIT = AI_DAILY_LIMIT;
