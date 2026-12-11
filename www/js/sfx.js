/* ===== حط إحراك — مؤثرات صوتية مولّدة بـ WebAudio (من غير أي ملفات صوت) ===== */
const SFX = (() => {
  let ctx = null;
  let muted = false;
  try { muted = localStorage.getItem('hat_ahrak_muted') === '1'; } catch (e) {}

  function ensure() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) ctx = new AC();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function noiseBuffer(c, dur) {
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  /* طرقعة نرد */
  function clack() {
    if (muted) return;
    const c = ensure(); if (!c) return;
    const t = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c, 0.09);
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 1500 + Math.random() * 700; bp.Q.value = 1.2;
    const g = c.createGain();
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    src.connect(bp).connect(g).connect(c.destination);
    src.start(t);
  }

  /* لفّ الكرت */
  function flip() {
    if (muted) return;
    const c = ensure(); if (!c) return;
    const t = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c, 0.3);
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass'; bp.Q.value = 2;
    bp.frequency.setValueAtTime(500, t);
    bp.frequency.exponentialRampToValueAtTime(2600, t + 0.28);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    src.connect(bp).connect(g).connect(c.destination);
    src.start(t);
  }

  function tone(freq, t0, dur, type, vol) {
    const c = ensure(); if (!c) return;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.22, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(c.destination);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  /* نقاط تضاف */
  function ding() {
    if (muted) return;
    const c = ensure(); if (!c) return;
    const t = c.currentTime;
    tone(880, t, 0.14, 'triangle', 0.2);
    tone(1320, t + 0.07, 0.18, 'triangle', 0.16);
  }

  /* نقاط بتتشال */
  function thud() {
    if (muted) return;
    const c = ensure(); if (!c) return;
    tone(180, c.currentTime, 0.18, 'sine', 0.3);
  }

  /* فوز */
  function win() {
    if (muted) return;
    const c = ensure(); if (!c) return;
    const t = c.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, t + i * 0.13, 0.35, 'triangle', 0.22));
    tone(1046.5, t + 0.62, 0.5, 'sine', 0.18);
  }

  function setMuted(m) {
    muted = m;
    try { localStorage.setItem('hat_ahrak_muted', m ? '1' : '0'); } catch (e) {}
  }
  function isMuted() { return muted; }

  return { clack, flip, ding, thud, win, setMuted, isMuted };
})();
