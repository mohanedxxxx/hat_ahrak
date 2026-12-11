/* حط إحراك — منطق اللعبة الكامل
   القواعد: نرد واحد بيقف على وجهين واللاعب يختار واحد — الأوضاع تلاتة بس
   (اسألني / هات اخرك / ابن المحظوظة) وكل الكروت للي لعب النرد.
   الأسئلة مفيهاش إجابة غلط، النقاط من غير أي مضاعفات، والفوز أول 100. */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var G = window.GAME, SFX = window.SFX, Dice = window.Dice;

  var LS_PLAYERS = 'hatAhrak.savedPlayers.v1';
  var LS_LAST = 'hatAhrak.lastLineup.v1';
  var LS_MUTE = 'hatAhrak.muted.v1';
  var MAX_PLAYERS = 8;
  var TYPES = ['ask', 'you', 'lucky'];

  var state = {
    players: [],      // {name, avatar, score, lastGain, helpNext, rerollNext}
    turn: 0,
    round: 1,
    decks: null,      // مكتبات مسحوبة من غير إرجاع — بتتقلب لما تخلص
    lastDrawn: {},    // آخر كرت اتسحب من كل مكتبة (عشان مبيجيش فوقه على طول)
    extraTurns: 0,    // أدوار إضافية لنفس اللاعب (ابن المحظوظة)
    skip: {},         // لاعبين مستنيين (تخطي الدور الجاي)
    pendingWin: null,
    busy: false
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
    state.decks = { ask: [], you: [], lucky: [] };
    TYPES.forEach(function (t) { refill(t); });
    state.round = 1;
    state.extraTurns = 0;
    state.skip = {};
    state.pendingWin = null;
    state.lastDrawn = {};
    state.turn = rnd(state.players.length);
    state.players.forEach(function (p) {
      p.score = 0; p.lastGain = 0;
      p.helpNext = false; p.rerollNext = false;
    });
    saveJSON(LS_LAST, state.players.map(function (p) { return { name: p.name, avatar: p.avatar }; }));
    showScreen('game');
    Dice.build($('#diceZone'));
    resetTurnUI();
    toast('يلا نبدأ — ' + current().name + ' يرمي الأول');
  }

  // خوارزمية السحب من غير إرجاع: لما المكتبة تخلص بتتقلب، وآخر كرت اتسحب مبيجيش فوقه على طول
  function refill(type) {
    var d = shuffle(G.DECKS[type].slice());
    var last = state.lastDrawn[type];
    if (last && d.length > 1) {
      var i = d.findIndex(function (c) { return c.text === last.text && (c.pts || null) === (last.pts || null); });
      if (i >= 0) { d.splice(i, 1); d.unshift(last); }
    }
    state.decks[type] = d;
  }

  function drawCard(type) {
    var d = state.decks[type];
    if (!d.length) refill(type);
    var card = state.decks[type].pop();
    state.lastDrawn[type] = card;

    // تأثيرات معلّقة على السحب: الاستعانة بالإجابة + إلغاء الكرت
    var me = current();
    var ctx = {};
    if (me.helpNext && type === 'ask') { ctx.help = true; me.helpNext = false; }
    if (me.rerollNext) { ctx.reroll = true; me.rerollNext = false; }
    openCard(type, card, ctx);
  }

  /* ---------- الرندر ---------- */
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
    var chainNote = state.extraTurns > 0
      ? '<span class="tb-chain">حظ: فاضل ' + state.extraTurns + ' دور إضافي</span>'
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
    Dice.roll(face).then(function () {
      SFX.play('land');
      state.busy = false;
      // الوجه التاني اختيار من نوع مختلف — فاللاعب دايمًا بينت بين وضعيتين مختلفتين
      var others = G.FACES.filter(function (f) { return f.type !== face.type; });
      showChoose([face, pick(others)]);
    });
  }

  function showChoose(faces) {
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
    note.textContent = 'كل الكروت ليك — مين فيهم نزّل الكرت؟';
    note.classList.remove('hidden');
    z.querySelectorAll('.choose-chip').forEach(function (b) {
      b.addEventListener('click', function () {
        SFX.play('click');
        drawCard(faces[+b.dataset.i].type);
      });
    });
  }

  /* ---------- الكروت ---------- */
  // وصف تأثيرات ابن المحظوظة بالعربي (بيظهر على ضهر الكرت)
  var FX_TXT = {
    selfPts:    function (fx) { return 'خد ' + fx.n + ' نقطة على طول'; },
    giveNext:   function (fx) { return 'تدّي ' + fx.n + ' نقط من بتوعك للاعب اللي بعدك'; },
    giveTo:     function (fx) { return 'تدّي ' + fx.n + ' نقط من بتوعك للاعب اللي هتختاره'; },
    giveBank:   function (fx) { return 'بتمنح ' + fx.n + ' نقطة للاعب اللي هتختاره'; },
    otherLose:  function (fx) { return 'اللاعب اللي هتختاره بيخسر ' + fx.n + ' نقط'; },
    takeFrom:   function (fx) { return 'بتاخد ' + fx.n + ' نقطة من اللاعب اللي هتختاره'; },
    extraTurn:  function () { return 'دور إضافي — ارمي تاني فورًا'; },
    extraTurns: function (fx) { return 'بتلعب ' + ((fx.n || 0) + 1) + ' أدوار ورا بعض'; },
    skipNext:   function () { return 'الدور الجاي عليك مش هتيلعب'; },
    otherSkip:  function () { return 'اللاعب اللي هتختاره مش هيلعب الدور الجاي'; },
    loseLast:   function () { return 'بتخسر آخر مكسب كسبته'; },
    helpNext:   function () { return 'في أول سؤال جاي لك مسموح تشيل إجابة من أي حد'; },
    rerollNext: function () { return 'معاك حق تلغي أول كرت جاي لك وتعمل النرد تاني'; }
  };
  var FX_NEEDS_TARGET = { giveTo: 1, giveBank: 1, otherLose: 1, takeFrom: 1, otherSkip: 1 };

  function openCard(type, card, ctx) {
    OPEN = { type: type, card: card, ctx: ctx || {} };
    var T = G.TYPES[type];
    var c3 = $('#card3d');
    c3.className = 'card3d ' + T.cls; // بيشيل flipped كمان
    $('#cardType').textContent = T.name;
    // كروت الحظ من غير نقاط = تأثير بس، مش تحكيم — التقسيم حسب النوع
    $('#cardPts').textContent = card.pts == null
      ? (type === 'lucky' ? 'حظ خالص' : 'تحكيم القوم')
      : (card.pts > 0 ? '+' + card.pts : String(card.pts));
    $('#cardArt').textContent = T.glyph;
    $('#cardText').textContent = card.text;

    // ضهر الكرت: النتيجة أو وصف التأثير
    var answer = '';
    var flipText = 'شوف ضهر الكرت';

    if (type === 'ask') {
      answer = card.pts != null ? 'جاوب بصوت عالي — وخد +' + card.pts : 'جاوب بصوت عالي — والقوم يحكموا لك';
      if (OPEN.ctx.help) answer += ' — ومسموح تشيل إجابة من أي حد في القوم';
    } else if (type === 'you') {
      answer = card.pts != null ? 'نفّذها — وخد +' + card.pts : 'نفّذها — والقوم يحكموا لك';
      flipText = 'قلب الكرت للنتيجة';
    } else {
      answer = card.fx.map(function (fx) { return FX_TXT[fx.k](fx); }).join(' • ');
      flipText = 'اكشف الحظ';
    }
    $('#cardAnswer').textContent = answer;

    // تنظيف أزرار تحكيم القوم من كارت سابق
    var oldJ = document.getElementById('judgePts');
    if (oldJ) oldJ.remove();

    var ok = $('#okBtn'), fail = $('#failBtn'), reroll = $('#rerollBtn');
    reroll.classList.toggle('hidden', !OPEN.ctx.reroll);

    if (type === 'lucky') {
      var needsTarget = card.fx.some(function (fx) { return FX_NEEDS_TARGET[fx.k]; });
      ok.textContent = needsTarget ? 'اختار اللاعب' : 'تم — ينفّذ';
      ok.dataset.mode = needsTarget ? 'target' : 'auto';
      ok.classList.remove('hidden');
      fail.classList.add('hidden');
    } else if (card.pts != null) {
      ok.textContent = (type === 'ask' ? 'جاوبتها — خد +' : 'عملتها — خد +') + card.pts;
      ok.dataset.mode = 'award';
      ok.classList.remove('hidden');
      // الأسئلة مفيهاش إجابة غلط — زرار «معرفتش» للتحدي بس ومن غير أي عقوبة
      if (type === 'you') { fail.textContent = 'معرفتش'; fail.classList.remove('hidden'); }
      else { fail.classList.add('hidden'); }
    } else {
      // كروت اسألني/هات اخرك من غير قيمة نقاط: القوم يحكموا 5/10/15 — بنفس ستايل الأزرار القديم
      ok.classList.add('hidden');
      ok.dataset.mode = '';
      fail.classList.add('hidden');
      buildJudgeRow();
    }

    var flip = $('#flipBtn');
    flip.textContent = flipText;
    flip.classList.remove('hidden');
    $('#cardOverlay').classList.remove('hidden');
  }

  function buildJudgeRow() {
    var foot = document.querySelector('#card3d .card-back .card-foot');
    if (!foot) return;
    var wrap = el('div', '');
    wrap.id = 'judgePts';
    wrap.style.cssText = 'display:flex;gap:8px';
    [5, 10, 15].forEach(function (n) {
      var b = el('button', 'btn light tiny');
      b.type = 'button';
      b.style.flex = '1';
      b.textContent = '+' + n;
      b.title = 'القوم يحكموا: +' + n + ' نقاط';
      b.addEventListener('click', function () {
        if (!OPEN || !$('#card3d').classList.contains('flipped')) return;
        closeCard();
        SFX.play('score');
        var receiver = current();
        award(receiver, n);
        toast('القوم حكموا: +' + n + ' لـ ' + receiver.name);
        endTurn();
      });
      wrap.appendChild(b);
    });
    foot.insertBefore(wrap, $('#okBtn'));
  }

  $('#flipBtn').addEventListener('click', function () {
    SFX.play('flip');
    $('#card3d').classList.add('flipped');
  });

  // اختيار لاعب للتأثيرات اللي محتاجة هدف — بنفس نافذة الاختيار القديمة
  function openTarget(title, cb) {
    var ov = $('#targetOverlay');
    $('#targetTitle').textContent = title;
    var g = $('#targetGrid');
    g.innerHTML = '';
    state.players.forEach(function (p, i) {
      if (i === state.turn && OPEN && OPEN.type === 'lucky') return; // ابن المحظوظة مبيختارش نفسه
      var b = el('button', 'target-btn');
      b.type = 'button';
      b.innerHTML = '<img src="' + avatarURL(p.avatar) + '" alt=""><span>' + esc(p.name) + '</span>';
      b.addEventListener('click', function () {
        SFX.play('click');
        ov.classList.add('hidden');
        cb(p, i);
      });
      g.appendChild(b);
    });
    ov.classList.remove('hidden');
  }

  $('#cancelTarget').addEventListener('click', function () {
    SFX.play('click');
    $('#targetOverlay').classList.add('hidden'); // رجوع للكرت المفتوح
  });

  // تنفيذ سلسلة تأثيرات ابن المحظوظة بالترتيب
  function runFx(fxList, target, targetIdx, done) {
    var me = current();
    var i = 0;
    (function step() {
      if (i >= fxList.length) { done(); return; }
      var fx = fxList[i++];
      switch (fx.k) {
        case 'selfPts': award(me, fx.n); break;
        case 'giveNext': award(me, -fx.n); award(state.players[(state.turn + 1) % state.players.length], fx.n); break;
        case 'giveTo': award(me, -fx.n); award(target, fx.n); break;
        case 'giveBank': award(target, fx.n); break;
        case 'otherLose': award(target, -fx.n); break;
        case 'takeFrom': award(target, -fx.n); award(me, fx.n); break;
        case 'skipNext': state.skip[state.turn] = true; break;
        case 'otherSkip': if (targetIdx != null) state.skip[targetIdx] = true; break;
        case 'extraTurn': state.extraTurns++; break;
        case 'extraTurns': state.extraTurns += (fx.n || 0); break;
        case 'loseLast':
          var loss = me.lastGain || 5;
          me.lastGain = 0;
          award(me, -loss);
          toast('خسرت آخر مكسب: -' + loss);
          break;
        case 'helpNext': me.helpNext = true; break;
        case 'rerollNext': me.rerollNext = true; break;
      }
      setTimeout(step, 60);
    })();
  }

  function closeCard() {
    OPEN = null;
    $('#cardOverlay').classList.add('hidden');
  }

  $('#okBtn').addEventListener('click', function () {
    if (!OPEN || !$('#card3d').classList.contains('flipped')) return;
    var mode = $('#okBtn').dataset.mode;
    if (!mode) return;
    var o = OPEN;
    if (mode === 'award') {
      closeCard();
      SFX.play('score');
      var receiver = current();
      award(receiver, o.card.pts);
      toast('+' + o.card.pts + ' لـ ' + receiver.name);
      endTurn();
    } else if (mode === 'target') {
      openTarget('اختار اللاعب — ' + G.TYPES[o.type].name, function (t, ti) {
        closeCard();
        SFX.play('score');
        runFx(o.card.fx, t, ti, endTurn);
      });
    } else if (mode === 'auto') {
      closeCard();
      SFX.play('score');
      runFx(o.card.fx, null, null, endTurn);
    }
  });

  $('#rerollBtn').addEventListener('click', function () {
    if (!OPEN) return;
    var type = OPEN.type;
    var card = OPEN.card;
    closeCard();
    SFX.play('deal');
    state.decks[type].unshift(card); // الكرت بيرجع فوق من غير خسارة
    toast('ألغيت الكرت — ارمي النرد تاني');
    resetTurnUI();
  });

  $('#failBtn').addEventListener('click', function () {
    if (!OPEN || !$('#card3d').classList.contains('flipped')) return;
    closeCard();
    SFX.play('fail');
    toast('ولا حاجة المرة دي — من غير نقاط ومن غير عقوبة');
    endTurn();
  });

  $('#skipCardBtn').addEventListener('click', function () {
    SFX.play('click');
    closeCard();
    toast('عدّينا من غير نقاط');
    endTurn();
  });

  /* ---------- النقاط والدور ---------- */
  function award(p, n) {
    p.score = Math.max(0, p.score + n); // السكور مش بيقعد في السالب
    if (n > 0) p.lastGain = n;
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
    if (state.extraTurns > 0) {
      state.extraTurns--;
      resetTurnUI();
      var note = $('#actionNote');
      note.classList.remove('hidden');
      note.textContent = 'حظ حلو — دور إضافي لنفس اللاعب';
      toast('دور إضافي لـ ' + current().name + '!');
      return;
    }
    advance();
  }

  function advance() {
    var n = state.players.length;
    var i = state.turn;
    for (var guard = 0; guard <= n; guard++) {
      i = (i + 1) % n;
      if (i === 0) state.round++;
      if (state.skip[i]) {
        delete state.skip[i];
        toast(state.players[i].name + ' مستريح الدور ده');
        continue;
      }
      break;
    }
    state.turn = i;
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
