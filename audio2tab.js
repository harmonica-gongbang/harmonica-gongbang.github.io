/* 음원 → 멜로디 (Spotify Basic Pitch, Apache-2.0, 브라우저 안에서만 처리)
   음원은 서버로 보내지 않습니다. 결과는 하모니카 공방 입력 형식(C4 D4:2 | …)으로 돌려줍니다. */
const SR = 22050;
let ready = null;

function loadScript(src) {
  return new Promise((ok, no) => {
    if (globalThis.tf) return ok();
    const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('load ' + src)); document.head.appendChild(s);
  });
}
async function load() {
  if (!ready) ready = (async () => {
    await loadScript(new URL('vendor/tf.min.js', import.meta.url).href);
    const bp = await import('./vendor/basic-pitch/basic-pitch.js');
    try { await tf.setBackend('webgl'); } catch (e) { await tf.setBackend('cpu'); }
    await tf.ready();
    return { bp, model: new bp.BasicPitch(new URL('vendor/basic-pitch/model.json', import.meta.url).href) };
  })().catch(e => { ready = null; throw e; });
  return ready;
}

// 파일 → 22050Hz 모노, [start, start+len) 구간
async function decode(file, start, len) {
  const buf = await file.arrayBuffer();
  const AC = window.AudioContext || window.webkitAudioContext;
  const ac = new AC();
  let audio;
  try { audio = await ac.decodeAudioData(buf); } finally { ac.close && ac.close(); }
  const s = Math.max(0, Math.min(start, audio.duration - 1));
  const l = Math.max(1, Math.min(len, audio.duration - s));
  const off = new OfflineAudioContext(1, Math.ceil(l * SR), SR);
  const src = off.createBufferSource(); src.buffer = audio; src.connect(off.destination); src.start(0, s, l);
  const out = await off.startRendering();
  return { data: out.getChannelData(0), duration: audio.duration, used: l, start: s };
}

// 여러 음 → 멜로디 한 줄: 매 순간 가장 높은 음(반주·베이스 제거)
function skyline(notes) {
  const ns = notes.filter(n => n.pitchMidi >= 52 && n.pitchMidi <= 100 && n.durationSeconds >= 0.06)
    .sort((a, b) => a.startTimeSeconds - b.startTimeSeconds);
  if (!ns.length) return [];
  const maxA = Math.max(...ns.map(n => n.amplitude));
  // 배음 제거: 동시에 울리는 더 강한 음의 옥타브·12도·2옥타브 위 등은 진짜 음이 아님
  const HARM = [12, 19, 24, 28, 31, 36];
  const over = (a, b) => Math.min(a.startTimeSeconds + a.durationSeconds, b.startTimeSeconds + b.durationSeconds) - Math.max(a.startTimeSeconds, b.startTimeSeconds);
  const all = notes.filter(n => n.durationSeconds >= 0.06);
  const strong = ns.filter(n => n.amplitude >= maxA * 0.25 &&
    !all.some(p => HARM.includes(n.pitchMidi - p.pitchMidi) && p.amplitude > n.amplitude * 1.3 && over(n, p) > n.durationSeconds * 0.5));
  const end = Math.max(...strong.map(n => n.startTimeSeconds + n.durationSeconds));
  const STEP = 0.02, frames = Math.ceil(end / STEP) + 1, top = new Array(frames).fill(-1), own = new Array(frames).fill(-1);
  strong.forEach((n, i) => {
    const a = Math.floor(n.startTimeSeconds / STEP), b = Math.ceil((n.startTimeSeconds + n.durationSeconds) / STEP);
    for (let f = a; f < b && f < frames; f++) if (n.pitchMidi > top[f]) { top[f] = n.pitchMidi; own[f] = i; }
  });
  // 프레임을 음으로 묶기 (같은 음이라도 새 음이 시작하면 나눔)
  const mel = []; let cur = null;
  for (let f = 0; f < frames; f++) {
    if (own[f] < 0) { cur = null; continue; }
    if (cur && cur.id === own[f]) { cur.e = (f + 1) * STEP; continue; }
    cur = { id: own[f], m: top[f], s: f * STEP, e: (f + 1) * STEP }; mel.push(cur);
  }
  // 너무 짧은 조각은 앞 음에 붙임
  const out = [];
  for (const n of mel) {
    if (n.e - n.s < 0.07 && out.length && n.s - out[out.length - 1].e < 0.03) { out[out.length - 1].e = n.e; continue; }
    out.push({ m: n.m, s: n.s, e: n.e });
  }
  return out;
}

// 박자 길이 추정: 음 시작 간격이 반 박 격자에 가장 잘 맞는 값 (60~160 BPM)
function beatLen(mel) {
  const ioi = []; for (let i = 1; i < mel.length; i++) { const d = mel[i].s - mel[i - 1].s; if (d > 0.08 && d < 2.5) ioi.push(d); }
  if (ioi.length < 3) return 0.5;
  let best = 0.5, bestE = Infinity;
  for (let b = 0.375; b <= 1.0; b += 0.0025) {
    const g = b / 2; let e = 0;
    for (const d of ioi) { const q = Math.max(1, Math.round(d / g)); e += Math.abs(d - q * g) / g; }
    e = e / ioi.length + (b < 0.45 ? 0.04 : 0); // 너무 빠른 템포는 조금 불리하게
    if (e < bestE) { bestE = e; best = b; }
  }
  return best;
}

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const nm = m => NAMES[m % 12] + (Math.floor(m / 12) - 1);
const fmt = d => d === 1 ? '' : ':' + (Math.round(d * 2) / 2);

function toSrc(mel, beat) {
  const half = beat / 2, t0 = mel[0].s, toks = [];
  for (let i = 0; i < mel.length; i++) {
    const n = mel[i], next = mel[i + 1];
    const on = Math.round((n.s - t0) / half);
    const nextOn = next ? Math.round((next.s - t0) / half) : on + Math.max(1, Math.round((n.e - n.s) / half));
    let slots = Math.max(1, nextOn - on);
    let sound = Math.max(1, Math.min(slots, Math.round((n.e - n.s) / half)));
    // 남는 칸이 1박 이상이면 쉼표, 아니면 음을 늘림
    let rest = slots - sound; if (rest < 2) { sound = slots; rest = 0; }
    toks.push({ m: n.m, d: Math.min(sound / 2, 8) });
    if (rest) toks.push({ r: true, d: Math.min(rest / 2, 8) });
  }
  // 4/4로 마디 나누기 (마디를 넘는 음은 다음 마디로 이어 적지 않고 그대로 둠)
  let beats = 0, bars = 0, line = [], lines = [];
  for (const t of toks) {
    line.push(t.r ? 'R' + fmt(t.d) : nm(t.m) + fmt(t.d));
    beats += t.d;
    if (beats >= 4 - 1e-6) { beats = 0; bars++; if (bars % 4 === 0) { lines.push(line.join(' ')); line = []; } else line.push('|'); }
  }
  if (line.length) lines.push(line.join(' ').replace(/\s*\|\s*$/, ''));
  return lines.join('\n');
}

export async function transcribe(file, { start = 0, len = 60, onProgress = () => {} } = {}) {
  onProgress(0, '변환 도구를 불러오는 중…');
  const { bp, model } = await load();
  onProgress(0.03, '음원을 읽는 중…');
  const au = await decode(file, start, len);
  const frames = [], onsets = [], contours = [];
  await model.evaluateModel(au.data, (f, o, c) => { frames.push(...f); onsets.push(...o); contours.push(...c); },
    p => onProgress(0.05 + p * 0.9, '음을 듣는 중… ' + Math.round(p * 100) + '%'));
  onProgress(0.96, '멜로디를 고르는 중…');
  const notes = bp.noteFramesToTime(bp.outputToNotesPoly(frames, onsets, 0.5, 0.3, 11, true, null, null, true));
  const mel = skyline(notes);
  if (mel.length < 4) throw new Error('NO_MELODY');
  const beat = beatLen(mel);
  onProgress(1, '');
  return { src: toSrc(mel, beat), bpm: Math.round(60 / beat), notes: mel.length, used: au.used, duration: au.duration, start: au.start };
}
