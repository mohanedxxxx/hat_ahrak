/* حط إحراك — مؤثرات صوتية WebAudio مولدة محلياً (أوفلاين 100%) */
window.SFX = (function () {
  'use strict';
  var ctx = null, muted = false;

  function ac() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch (e) { return null; }
    }
    if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
    return ctx;
  }

  function tone(freq, o) {
    o = o || {};
    var c = ac(); if (!c || muted) return;
    var t0 = c.currentTime + (o.delay || 0);
    var dur = o.dur || 0.2;
    var osc = c.createOscillator();
    var g = c.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, o.slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(o.vol || 0.25, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(c.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  // خرخشة النرد: نقرات متقاربة عشوائية
  function rattle(times) {
    var c = ac(); if (!c || muted) return;
    var n = times || 8;
    for (var i = 0; i < n; i++) {
      (function (i) {
        setTimeout(function () {
          tone(160 + Math.random() * 280, { type: 'square', dur: 0.05, vol: 0.08, slide: 110 });
        }, i * (95 + Math.random() * 90));
      })(i);
    }
  }

  function noiseBurst(dur, vol, freq) {
    var c = ac(); if (!c || muted) return;
    var len = Math.max(1, Math.floor(c.sampleRate * dur));
    var buf = c.createBuffer(1, len, c.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = c.createBufferSource(); src.buffer = buf;
    var f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq || 1200;
    var g = c.createGain(); g.gain.value = vol || 0.15;
    src.connect(f); f.connect(g); g.connect(c.destination);
    src.start();
  }

  var lib = {
    click: function () { tone(620, { type: 'triangle', dur: 0.07, vol: 0.16 }); },
    deal:  function () { tone(340, { type: 'triangle', dur: 0.09, vol: 0.2, slide: 520 }); },
    roll:  function () { rattle(8); noiseBurst(0.5, 0.06, 900); },
    land:  function () { tone(140, { type: 'sine', dur: 0.18, vol: 0.3, slide: 70 }); noiseBurst(0.12, 0.12, 700); },
    flip:  function () { noiseBurst(0.22, 0.12, 2400); tone(880, { type: 'sine', dur: 0.1, vol: 0.1, slide: 660 }); },
    score: function () {
      tone(523, { dur: 0.12, vol: 0.22 });
      tone(659, { dur: 0.12, vol: 0.22, delay: 0.1 });
      tone(784, { dur: 0.2, vol: 0.22, delay: 0.2 });
    },
    fail:  function () { tone(320, { type: 'sawtooth', dur: 0.25, vol: 0.16, slide: 180 }); },
    win:   function () {
      [523, 659, 784, 1046].forEach(function (f, i) { tone(f, { dur: 0.18, vol: 0.24, delay: i * 0.14 }); });
      tone(1318, { dur: 0.5, vol: 0.2, delay: 0.62 });
      noiseBurst(0.8, 0.05, 3000);
    }
  };

  function play(name) {
    if (muted) return;
    if (lib[name]) { try { lib[name](); } catch (e) {} }
  }

  return {
    play: play,
    setMuted: function (m) { muted = !!m; },
    isMuted: function () { return muted; },
    unlock: function () { ac(); }
  };
})();
