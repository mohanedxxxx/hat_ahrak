/* حط إحراك — منطق اللعبة الكامل
   قواعد: نرد واحد يوقف على وجهين واللاعب يختار واحد — نقاط نظيفة من غير أي مضاعفات */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var G = window.GAME, SFX = window.SFX, Dice = window.Dice;

  var LS_PLAYERS = 'hatAhrak.savedPlayers.v1';
  var LS_LAST = 'hatAhrak.lastLineup.v1';
  var LS_MUTE = 'hatAhrak.muted.v1';
  var MAX_PLAYERS = 8;

  var state = {
    players: [],
    turn: 0,
    round: 1,
    chain: 0,        // دورين إضافيين بعد كرت "سلسلة التلات دور" (المجموع 3 دور)
    pendingWin: null,
    pendingCard: null,
    decks: null,
    busy: false,
    lastFaces: null
  };
  var OPEN = null; // الكرت المفتوح حالياً

  /* ---------- أدوات ---------- */
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function pick(a) { return a[rnd(a.length)]; }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = rnd(i + 1);
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function loadJSON(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function saveJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function avatarURL(a) { return 'assets/avatars/' + a + '.svg'; }

  /* ---------- توست ---------- */
  var toastTimer = null;
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.add('hidden'); }, 2400);
  }

  /* ---------- شاشات ---------- */
  function showScreen(id) {
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.remove('active'); });
    $('#screen-' + id).classList.add('active');
  }

  /* ---------- شاشة التجهيز ---------- */
  var selectedAvatar = 'a1';

  function buildAvatarGrid() {
    var g = $('#avatarGrid');
    g.innerHTML = '';
    for (var i = 1; i <= 12; i++) {
      (function (n) {
        var b = el('button', 'avatar-pick' + (n === 1 ? ' sel' : ''));
        b.type = 'button';
        b.innerHTML = '<img src="' + avatarURL('a' + n) + '" alt="أفاتار ' + n + '">';
        b.addEventListener('click', function () {
          selectedAvatar = 'a' + n;
          SFX.play('click');
          g.querySelectorAll('.avatar-pick').forEach(function (x) { x.classList.remove('sel'); });
          b.classList.add('sel');
        });
        g.appendChild(b);
      })(i);
    }
  }

  function renderLineup() {
    var L = $('#lineup');
    L.innerHTML = '';
    state.players.forEach(function (p, i) {
      var c = el('div', 'lineup-chip');
      c.innerHTML = '<img src="' + avatarURL(p.avatar) + '" alt=""><span class="ln-name">' + esc(p.name) + '</span>';
      var x = el('button', 'ln-x');
      x.type = 'button'; x.title = 'شيله'; x.textContent = '×';
      x.addEventListener('click', function () {
        state.players.splice(i, 1);
        SFX.play('click');
        renderLineup();
      });
      c.appendChild(x);
      L.appendChild(c);
    });
    $('#lineupEmpty').classList.toggle('hidden', state.players.length > 0);
    $('#startBtn').disabled = state.players.length < 2;
    renderSavedChips();
  }

  function saveSavedPlayer(name, avatar) {
    var list = loadJSON(LS_PLAYERS, []);
    list = list.filter(function (p) { return p.name.toLowerCase() !== name.toLowerCase(); });
    list.unshift({ name: name, avatar: avatar });
    if (list.length > 24) list = list.slice(0, 24);
    saveJSON(LS_PLAYERS, list);
  }

  function renderSavedChips() {
    var list = loadJSON(LS_PLAYERS, []);
    var inLineup = {};
    state.players.forEach(function (p) { inLineup[p.name.toLowerCase()] = 1; });
    var avail = list.filter(function (p) { return !inLineup[p.name.toLowerCase()]; });

    $('#savedRow').classList.toggle('hidden', avail.length === 0);
    $('#restoreLast').classList.toggle('hidden', !loadJSON(LS_LAST, null));

    var chips = $('#savedChips');
    chips.innerHTML = '';
    avail.forEach(function (p) {
      var b = el('button', 'chip');
      b.type = 'button';
      b.innerHTML = '<img src="' + avatarURL(p.avatar) + '" alt="">' + esc(p.name);
      b.addEventListener('click', function () {
        if (state.players.length >= MAX_PLAYERS) { toast('أقصى عدد لاعبين ' + MAX_PLAYERS); return; }
        state.players.push({ name: p.name, avatar: p.avatar, score: 0 });
        SFX.play('deal');
        renderLineup();
      });
      chips.appendChild(b);
    });
  }

  function addPlayer() {
    var inp = $('#nameInput');
    var name = inp.value.trim().replace(/\s+/g, ' ');
    if (!name) { toast('اكتب اسم الأول'); inp.focus(); return; }
    if (state.players.length >= MAX_PLAYERS) { toast('أقصى عدد لاعبين ' + MAX_PLAYERS); return; }
    var dup = state.players.some(function (p) { return p.name.toLowerCase() === name.toLowerCase(); });
    if (dup) { toast('الاسم متكرر — اختار اسم تاني'); return; }
    state.players.push({ name: name, avatar: selectedAvatar, score: 0 });
    saveSavedPlayer(name, selectedAvatar); // حفظ الاسم في الجهاز
    inp.value = '';
    inp.focus();
    SFX.play('deal');
    renderLineup();
  }

  function restoreLast() {
    var last = loadJSON(LS_LAST, null);
    if (!last || last.length < 2) { toast('مفيش جيم محفوظ'); return; }
    state.players = last.map(function (p) { return { name: p.name, avatar: p.avatar, score: 0 }; });
    SFX.play('deal');
    renderLineup();
    toast('رجّعنا لاعبين آخر جيم');
  }

  /* ---------- بداية الجيم ---------- */
  function current() { return state.players[state.turn]; }

  function startGame() {
    state.decks = {
      ask: shuffle(G.DECKS.ask.slice()),
      lucky: shuffle(G.DECKS.lucky.slice()),
      fromyou: shuffle(G.DECKS.fromyou.slice())
    };
    state.round = 1;
    state.chain = 0;
    state.pendingWin = null;
    state.pendingCard = null;
    state.turn = rnd(state.players.length);
    saveJSON(LS_LAST, state.players.map(function (p) { return { name: p.name, avatar: p.avatar }; }));
    showScreen('game');
    Dice.build($('#diceZone'));
    resetTurnUI();
    toast('يلا نبدأ — ' + current().name + ' يرمي الأول');
  }

  function renderAll() {
    renderRail();
    renderBanner();
    $('#roundLabel').textContent = 'الدور ' + state.round;
  }

  function renderRail() {
    var r = $('#rail');
    r.innerHTML = '';
    state.players.forEach(function (p, i) {
      var c = el('div', 'rail-chip' + (i === state.turn ? ' active' : ''));
      c.innerHTML =
        '<img src="' + avatarURL(p.avatar) + '" alt="">' +
        '<div class="rc-meta"><span class="rc-name">' + esc(p.name) + '</span>' +
        '<span class="rc-score">' + p.score + '<small>/100</small></span></div>' +
        '<i class="rc-bar" style="width:' + Math.min(100, p.score) + '%"></i>';
      r.appendChild(c);
    });
  }

  function renderBanner() {
    var p = current();
    var chainNote = state.chain > 0
      ? '<span class="tb-chain">سلسلة: فاضل ' + state.chain + ' دور</span>'
      : '';
    $('#turnBanner').innerHTML =
      '<img src="' + avatarURL(p.avatar) + '" alt="">' +
      '<div class="tb-txt"><span class="tb-k">دورك يا</span><b>' + esc(p.name) + '</b></div>' +
      '<span class="tb-score">' + p.score + ' نقطة</span>' + chainNote;
  }

  function resetTurnUI() {
    var z = $('#chooseZone');
    z.classList.add('hidden');
    z.innerHTML = '';
    $('#actionNote').classList.add('hidden');
    $('#rollBtn').disabled = false;
    renderAll();
  }

  /* ---------- النرد والاختيار ---------- */
  function onRoll() {
    if (state.busy) return;
    state.busy = true;
    $('#rollBtn').disabled = true;
    $('#chooseZone').classList.add('hidden');
    var note = $('#actionNote');
    note.classList.remove('hidden');
    note.textContent = 'النرد بيلف…';
    SFX.play('roll');

    var face = pick(G.FACES);
    Dice.roll(face.id).then(function () {
      SFX.play('land');
      state.busy = false;
      var others = G.FACES.filter(function (f) { return f.id !== face.id; });
      showChoose([face, pick(others)]);
    });
  }

  function showChoose(faces) {
    state.lastFaces = faces;
    var z = $('#chooseZone');
    z.innerHTML =
      '<div class="choose-title">النرد وقف على وجهين — اختار واحد</div>' +
      '<div class="choose-grid">' +
      faces.map(function (f, i) {
        return '<button type="button" class="choose-chip ' + f.cls + '" data-i="' + i + '">' +
          '<span class="cc-glyph">' + f.glyph + '</span>' +
          '<span class="cc-name">' + f.name + '</span>' +
          '<span class="cc-hint">' + f.hint + '</span></button>';
      }).join('') +
      '</div>';
    z.classList.remove('hidden');
    var note = $('#actionNote');
    note.textContent = 'مين فيهم هيجيب لك حظ أحسن؟';
    note.classList.remove('hidden');
    z.querySelectorAll('.choose-chip').forEach(function (b) {
      b.addEventListener('click', function () {
        SFX.play('click');
        pickFace(faces[+b.dataset.i]);
      });
    });
  }

  function pickFace(f) {
    if (f.id === 'any') { showTypeChoice(); return; }
    if (f.id === 'bonus') {
      SFX.play('score');
      addPts(current(), f.pts || 6);
      toast('نقاط هدية: +' + (f.pts || 6) + ' لـ ' + current().name);
      endTurn();
      return;
    }
    if (f.id === 'extra') {
      SFX.play('deal');
      toast('دور تاني — ارمي النرد تاني!');
      resetTurnUI();
      return;
    }
    drawCard(f.type);
  }

  function showTypeChoice() {
    var ids = ['ask', 'lucky', 'fromyou'];
    var z = $('#chooseZone');
    z.innerHTML =
      '<div class="choose-title">وجه «اختار بنفسك» — هات أي نوع كروت</div>' +
      '<div class="choose-grid">' +
      ids.map(function (t, i) {
        var T = G.TYPES[t];
        return '<button type="button" class="choose-chip f-' + t + '" data-i="' + i + '">' +
          '<span class="cc-glyph">' + T.glyph + '</span>' +
          '<span class="cc-name">' + T.name + '</span>' +
          '<span class="cc-hint">' + T.desc + '</span></button>';
      }).join('') +
      '</div>';
    z.classList.remove('hidden');
    var note = $('#actionNote');
    note.textContent = 'مفيش أي مضاعفات — النقاط بتحسب زي ما هي';
    note.classList.remove('hidden');
    z.querySelectorAll('.choose-chip').forEach(function (b) {
      b.addEventListener('click', function () {
        SFX.play('click');
        drawCard(ids[+b.dataset.i]);
      });
    });
  }

  /* ---------- الكروت ---------- */
  function drawCard(type) {
    if (!state.decks[type].length) state.decks[type] = shuffle(G.DECKS[type].slice());
    var card = state.decks[type].pop();
    if (G.TYPES[type].needsTarget) {
      state.pendingCard = { type: type, card: card };
      openTarget();
    } else {
      openCard(type, card, null);
    }
  }

  function openTarget() {
    var ov = $('#targetOverlay');
    $('#targetTitle').textContent = 'جاي منك — اختار لاعب للمنافسة';
    var g = $('#targetGrid');
    g.innerHTML = '';
    state.players.forEach(function (p, i) {
      if (i === state.turn) return;
      var b = el('button', 'target-btn');
      b.type = 'button';
      b.innerHTML = '<img src="' + avatarURL(p.avatar) + '" alt=""><span>' + esc(p.name) + '</span>';
      b.addEventListener('click', function () {
        SFX.play('click');
        ov.classList.add('hidden');
        var pc = state.pendingCard;
        state.pendingCard = null;
        openCard(pc.type, pc.card, p);
      });
      g.appendChild(b);
    });
    ov.classList.remove('hidden');
  }

  function openCard(type, card, target) {
    OPEN = { type: type, card: card, target: target };
    var T = G.TYPES[type];
    var c3 = $('#card3d');
    c3.className = 'card3d ' + T.cls; // بيشيل flipped كمان
    $('#cardType').textContent = T.name;
    $('#cardPts').textContent = '+' + card.pts;
    $('#cardArt').textContent = T.glyph;
    $('#cardText').textContent = card.text;
    $('#cardAnswer').textContent = card.answer || 'القوم يحكموا: عملها ولا لأ؟';

    var flip = $('#flipBtn');
    flip.textContent = type === 'ask' ? 'شوف ضهر الكرت'
      : type === 'lucky' ? 'قلب الكرت للتحكيم'
      : 'قلب الكرت للنتيجة';
    flip.classList.remove('hidden');
    $('#doEffectBtn').classList.add('hidden');

    var ok = $('#okBtn'), fail = $('#failBtn');
    fail.classList.remove('hidden');
    if (type === 'ask') { ok.textContent = 'جاوبتها صح'; fail.textContent = 'منتهاها'; }
    else if (type === 'lucky') { ok.textContent = 'عملتها'; fail.textContent = 'معرفتش'; }
    else { ok.textContent = 'أنا الكسبان'; fail.textContent = 'التاني كسب'; }

    $('#cardOverlay').classList.remove('hidden');
  }

  $('#flipBtn').addEventListener('click', function () {
    SFX.play('flip');
    $('#card3d').classList.add('flipped');
  });

  $('#okBtn').addEventListener('click', function () {
    if (!OPEN || !$('#card3d').classList.contains('flipped')) return;
    var o = OPEN;
    OPEN = null;
    SFX.play('score');
    addPts(current(), o.card.pts);
    if (o.card.effect && o.card.effect.chain3) state.chain = 2; // دورين إضافيين = 3 دور إجمالي
    $('#cardOverlay').classList.add('hidden');
    toast(o.type === 'ask' ? 'إجابة حلوة! +' + o.card.pts : 'برافو! +' + o.card.pts + ' لـ ' + current().name);
    endTurn();
  });

  $('#failBtn').addEventListener('click', function () {
    if (!OPEN || !$('#card3d').classList.contains('flipped')) return;
    var o = OPEN;
    OPEN = null;
    $('#cardOverlay').classList.add('hidden');
    if (o.type === 'fromyou' && o.target) {
      // النقاط تروح للكسبان من المنافسة — تحويل بسيط، من غير أي مضاعفة
      SFX.play('score');
      addPts(o.target, o.card.pts);
      toast('المنافسة راحت على ' + o.target.name + ': +' + o.card.pts);
    } else {
      SFX.play('fail');
      toast('ولا حاجة المرة دي — النقاط كله نظيف');
    }
    endTurn();
  });

  $('#skipCardBtn').addEventListener('click', function () {
    SFX.play('click');
    OPEN = null;
    $('#cardOverlay').classList.add('hidden');
    toast('عدّينا من غير نقاط');
    endTurn();
  });

  $('#cancelTarget').addEventListener('click', function () {
    $('#targetOverlay').classList.add('hidden');
    var pc = state.pendingCard;
    if (pc) {
      state.decks[pc.type].unshift(pc.card); // نرجع الكرت فوق من غير خسارة
      state.pendingCard = null;
    }
    showChoose(state.lastFaces || [G.FACES[0], G.FACES[3]]);
  });

  /* ---------- النقاط والدور ---------- */
  function addPts(p, n) {
    p.score += n;
    if (p.score >= G.WIN_SCORE && !state.pendingWin) state.pendingWin = p;
    renderRail();
    var i = state.players.indexOf(p);
    var chips = document.querySelectorAll('#rail .rail-chip');
    if (chips[i]) {
      chips[i].classList.add('bump');
      setTimeout(function () { chips[i].classList.remove('bump'); }, 700);
    }
  }

  function endTurn() {
    if (state.pendingWin) {
      var w = state.pendingWin;
      state.pendingWin = null;
      showWin(w);
      return;
    }
    if (state.chain > 0) {
      state.chain--;
      resetTurnUI();
      var note = $('#actionNote');
      note.classList.remove('hidden');
      note.textContent = 'سلسلة التلات دور — دور إضافي لنفس اللاعب';
      toast('دور إضافي لنفس اللاعب!');
      return;
    }
    state.turn = (state.turn + 1) % state.players.length;
    if (state.turn === 0) state.round++;
    resetTurnUI();
  }

  /* ---------- الفوز ---------- */
  function showWin(winner) {
    $('#winAvatar').src = avatarURL(winner.avatar);
    $('#winName').textContent = winner.name;
    $('#winScore').textContent = winner.score + ' نقطة — وصلت للهدف!';
    var st = $('#standings');
    st.innerHTML = '';
    state.players.slice().sort(function (a, b) { return b.score - a.score; }).forEach(function (p, i) {
      var li = el('li', i === 0 ? 'first' : '');
      li.innerHTML =
        '<span class="st-pos">' + (i + 1) + '</span>' +
        '<img src="' + avatarURL(p.avatar) + '" alt="">' +
        '<span class="st-name">' + esc(p.name) + '</span>' +
        '<span class="st-score">' + p.score + '</span>';
      st.appendChild(li);
    });
    $('#winOverlay').classList.remove('hidden');
    SFX.play('win');
    burstConfetti();
  }

  function burstConfetti() {
    var cv = $('#confetti');
    var ctx = cv.getContext('2d');
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = cv.width = Math.floor(innerWidth * dpr);
    var h = cv.height = Math.floor(innerHeight * dpr);
    var colors = ['#2dd4bf', '#ffd479', '#fb7185', '#8b5cf6', '#ffffff'];
    var parts = [];
    for (var i = 0; i < 160; i++) {
      parts.push({
        x: Math.random() * w,
        y: -20 * dpr - Math.random() * h * 0.25,
        w: (6 + Math.random() * 6) * dpr,
        h: (10 + Math.random() * 8) * dpr,
        vy: (2 + Math.random() * 3) * dpr,
        vx: (Math.random() - 0.5) * 2 * dpr,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.25,
        c: colors[rnd(colors.length)]
      });
    }
    var t0 = performance.now();
    function frame(now) {
      ctx.clearRect(0, 0, w, h);
      var done = true;
      parts.forEach(function (p) {
        p.y += p.vy; p.x += p.vx; p.rot += p.vr; p.vy += 0.03 * dpr;
        if (p.y < h + 30) done = false;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.c;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });
      if (!done && now - t0 < 6000) requestAnimationFrame(frame);
      else ctx.clearRect(0, 0, w, h);
    }
    requestAnimationFrame(frame);
  }

  $('#againBtn').addEventListener('click', function () {
    $('#winOverlay').classList.add('hidden');
    state.players.forEach(function (p) { p.score = 0; });
    SFX.play('click');
    startGame();
  });

  $('#newPlayersBtn').addEventListener('click', function () {
    $('#winOverlay').classList.add('hidden');
    SFX.play('click');
    showScreen('setup');
    renderLineup();
  });

  /* ---------- الصوت والخروج ---------- */
  function syncMuteIcons() {
    var m = SFX.isMuted();
    $('#icoSoundOn').classList.toggle('hidden', m);
    $('#icoSoundOff').classList.toggle('hidden', !m);
  }

  $('#muteBtn').addEventListener('click', function () {
    SFX.setMuted(!SFX.isMuted());
    saveJSON(LS_MUTE, SFX.isMuted());
    syncMuteIcons();
    if (!SFX.isMuted()) SFX.play('click');
  });

  $('#exitBtn').addEventListener('click', function () {
    SFX.play('click');
    showScreen('setup');
    renderLineup();
  });

  /* ---------- ربط الأزرار ---------- */
  $('#addBtn').addEventListener('click', addPlayer);
  $('#nameInput').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); addPlayer(); }
  });
  $('#startBtn').addEventListener('click', function () {
    if (state.players.length < 2) { toast('لازم لاعبين على الأقل'); return; }
    SFX.play('click');
    startGame();
  });
  $('#restoreLast').addEventListener('click', restoreLast);
  $('#clearSaved').addEventListener('click', function () {
    try { localStorage.removeItem(LS_PLAYERS); } catch (e) {}
    SFX.play('click');
    renderSavedChips();
    toast('اتمسحت الأسماء المحفوظة');
  });
  $('#rollBtn').addEventListener('click', onRoll);

  /* ---------- تشغيل ---------- */
  function init() {
    buildAvatarGrid();
    renderLineup();
    SFX.setMuted(!!loadJSON(LS_MUTE, false));
    syncMuteIcons();
    document.addEventListener('pointerdown', function once() {
      SFX.unlock();
      document.removeEventListener('pointerdown', once);
    }, { once: true });
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    }
  }
  init();
})();
