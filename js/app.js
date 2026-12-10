/* ===== حط إحراك — منطق اللعبة ===== */
(() => {
'use strict';

/* ---------- أدوات مساعدة ---------- */
const $ = (s) => document.querySelector(s);
const LS = { roster: 'hat_ahrak_roster', last: 'hat_ahrak_last' };

const load = (k, def) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? def : v; } catch (e) { return def; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const uid = () => Math.random().toString(36).slice(2, 9);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const CROWN = '<svg class="crown" viewBox="0 0 64 40" fill="none"><path d="M4 36 8 10l12 12L32 4l12 18L56 10l4 26z" fill="#ffd479" stroke="#f2b95c" stroke-width="2" stroke-linejoin="round"/></svg>';

/* ---------- عناصر الواجهة ---------- */
const el = {
  lineup: $('#lineup'), lineupEmpty: $('#lineupEmpty'), avatarGrid: $('#avatarGrid'),
  nameInput: $('#nameInput'), addBtn: $('#addBtn'), savedRow: $('#savedRow'),
  savedChips: $('#savedChips'), clearSaved: $('#clearSaved'), restoreLast: $('#restoreLast'), startBtn: $('#startBtn'),
  roundLabel: $('#roundLabel'), muteBtn: $('#muteBtn'), exitBtn: $('#exitBtn'), rail: $('#rail'),
  turnBanner: $('#turnBanner'), diceZone: $('#diceZone'), rollBtn: $('#rollBtn'), rollRow: document.querySelector('.roll-row'),
  chooseZone: $('#chooseZone'), actionNote: $('#actionNote'),
  cardOverlay: $('#cardOverlay'), skipCardBtn: $('#skipCardBtn'), card3d: $('#card3d'),
  cardType: $('#cardType'), cardPts: $('#cardPts'), cardArt: $('#cardArt'), cardText: $('#cardText'),
  flipBtn: $('#flipBtn'), doEffectBtn: $('#doEffectBtn'), cardAnswer: $('#cardAnswer'),
  okBtn: $('#okBtn'), failBtn: $('#failBtn'),
  targetOverlay: $('#targetOverlay'), targetTitle: $('#targetTitle'), targetGrid: $('#targetGrid'), cancelTarget: $('#cancelTarget'),
  winOverlay: $('#winOverlay'), confetti: $('#confetti'), winAvatar: $('#winAvatar'),
  winName: $('#winName'), winScore: $('#winScore'), standings: $('#standings'),
  againBtn: $('#againBtn'), newPlayersBtn: $('#newPlayersBtn'),
  toast: $('#toast'), icoSoundOn: $('#icoSoundOn'), icoSoundOff: $('#icoSoundOff')
};

/* ---------- الحالة ---------- */
const S = {
  lineup: [],                              /* تشكيلة الجيم الحالي */
  roster: load(LS.roster, []),             /* أسماء محفوظة على الجهاز */
  players: [],                             /* لاعبين الجيم: score لكل واحد */
  cur: 0, round: 1, extra: 0,              /* extra = أدور إضافية للاعب الحالي */
  rolled: null, queue: [], curCtx: null, cardOpen: false,
  phase: 'setup',
  selAvatar: 0
};

/* خريطة وجه النرد -> الفئة بتاعته */
const FACE_DECK = {};
Object.keys(DECKS).forEach((k) => {
  FACE_DECK[DECKS[k].faceA.key] = DECKS[k];
  FACE_DECK[DECKS[k].faceB.key] = DECKS[k];
});

/* أكياس السحب — كروت من غير تكرار لحد ما الخزانة تخلص */
const bags = {};
function drawCard(deck) {
  if (!bags[deck.key] || !bags[deck.key].length) bags[deck.key] = shuffle(deck.cards.slice());
  return bags[deck.key].pop() || null;
}
function resetBags() { Object.keys(bags).forEach((k) => delete bags[k]); }

/* ---------- توست ---------- */
let toastTimer = null;
function toast(msg, cls) {
  el.toast.textContent = msg;
  el.toast.className = 'toast' + (cls ? ' ' + cls : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.add('hidden'), 2600);
}

/* ---------- الشاشات ---------- */
function showScreen(n) {
  $('#screen-setup').classList.toggle('active', n === 'setup');
  $('#screen-game').classList.toggle('active', n === 'game');
  if (n === 'setup') S.phase = 'setup';
}

/* ---------- شاشة التجهيز ---------- */
function renderAvatarGrid() {
  el.avatarGrid.innerHTML = AVATARS.map((src, i) =>
    '<img src="' + src + '" alt="صورة شخصية ' + (i + 1) + '" data-i="' + i + '"' + (i === S.selAvatar ? ' class="sel"' : '') + ' loading="lazy">'
  ).join('');
  Array.from(el.avatarGrid.querySelectorAll('img')).forEach((img) => {
    img.addEventListener('click', () => {
      S.selAvatar = Number(img.dataset.i);
      Array.from(el.avatarGrid.querySelectorAll('img')).forEach((x) => x.classList.toggle('sel', Number(x.dataset.i) === S.selAvatar));
    });
  });
}

function renderLineup() {
  el.lineup.innerHTML = S.lineup.map((p) =>
    '<div class="player-row"><img src="' + p.avatar + '" alt="">' +
    '<span class="p-name">' + esc(p.name) + '</span>' +
    '<button class="remove-btn" data-id="' + p.id + '" title="شيل اللاعب">&#10005;</button></div>'
  ).join('');
  Array.from(el.lineup.querySelectorAll('.remove-btn')).forEach((b) => {
    b.addEventListener('click', () => {
      S.lineup = S.lineup.filter((p) => p.id !== b.dataset.id);
      renderLineup(); renderSavedChips(); syncSetupUI();
    });
  });
  el.lineupEmpty.classList.toggle('hidden', S.lineup.length > 0);
}

function renderSavedChips() {
  const rest = S.roster.filter((r) => !S.lineup.some((p) => p.name === r.name));
  el.savedRow.classList.toggle('hidden', rest.length === 0);
  el.savedChips.innerHTML = rest.map((r) =>
    '<button class="saved-chip" data-name="' + esc(r.name) + '">' +
    '<img src="' + r.avatar + '" alt="">' + esc(r.name) + '</button>'
  ).join('');
  Array.from(el.savedChips.querySelectorAll('.saved-chip')).forEach((c) => {
    c.addEventListener('click', () => {
      const r = S.roster.find((x) => x.name === c.dataset.name);
      if (r) addPlayer(r.name, r.avatar);
    });
  });
}

function addPlayer(name, avatar) {
  name = String(name || '').trim().slice(0, 14);
  if (!name) { toast('اكتب اسم اللاعب الأول', 'bad'); return; }
  if (S.lineup.length >= MAX_PLAYERS) { toast('أقصى عدد ' + MAX_PLAYERS + ' لاعبين', 'bad'); return; }
  if (S.lineup.some((p) => p.name === name)) { toast('الاسم ده متضاف بالفعل', 'bad'); return; }
  const p = { id: uid(), name: name, avatar: avatar || AVATARS[S.selAvatar] };
  S.lineup.push(p);
  /* حفظ الاسم على الجهاز — أول ما يتضاف بيتسجل */
  if (!S.roster.some((r) => r.name === name)) {
    S.roster.push({ name: name, avatar: p.avatar });
    save(LS.roster, S.roster);
  }
  el.nameInput.value = '';
  renderLineup(); renderSavedChips(); syncSetupUI();
}

function syncSetupUI() {
  el.startBtn.disabled = S.lineup.length < 2;
  const last = load(LS.last, null);
  el.restoreLast.classList.toggle('hidden', !(last && last.length >= 2 && S.lineup.length === 0));
}

function startGame() {
  if (S.lineup.length < 2) return;
  S.players = S.lineup.map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, score: 0 }));
  save(LS.last, S.players.map((p) => ({ name: p.name, avatar: p.avatar })));
  S.cur = 0; S.round = 1; S.extra = 0;
  S.queue = []; S.curCtx = null; S.cardOpen = false; S.rolled = null;
  resetBags();
  showScreen('game');
  Dice.build(el.diceZone);
  renderRail(); renderRound(); renderBanner();
  el.rollBtn.disabled = false;
  el.rollRow.classList.remove('hidden');
  toast('يلا بينا! أول واحد يوصل ' + WIN_TARGET + ' يكسب', 'good');
}

/* ---------- شاشة اللعب ---------- */
function renderRail() {
  const max = S.players.reduce((m, p) => Math.max(m, p.score), 0);
  el.rail.innerHTML = S.players.map((p) =>
    '<div class="chip' + (S.players[S.cur] === p ? ' active' : '') + '">' +
    (max > 0 && p.score === max ? CROWN : '') +
    '<img src="' + p.avatar + '" alt="">' +
    '<div><div class="c-name">' + esc(p.name) + '</div>' +
    '<div class="c-score">' + p.score + '</div></div></div>'
  ).join('');
}

function floatChip(p, delta) {
  const chip = el.rail.children[S.players.indexOf(p)];
  if (!chip) return;
  const sc = chip.querySelector('.c-score');
  if (sc) { sc.classList.remove('bump'); void sc.offsetWidth; sc.classList.add('bump'); }
  const f = document.createElement('span');
  f.className = 'fchip' + (delta < 0 ? ' neg' : '');
  f.textContent = (delta > 0 ? '+' : '') + delta;
  chip.appendChild(f);
  setTimeout(() => f.remove(), 1000);
}

function addScore(p, delta) {
  p.score = Math.max(0, p.score + delta);
  renderRail();
  floatChip(p, delta);
  if (delta > 0) SFX.ding(); else if (delta < 0) SFX.thud();
}

function renderRound() { el.roundLabel.textContent = 'الدور ' + S.round; }

function renderBanner() {
  const p = S.players[S.cur];
  let badge = '';
  if (S.extra > 0) {
    badge = '<span class="extra-badge">هتكمّل ' + S.extra + (S.extra === 1 ? ' دور تاني بعد ده' : ' أدور تانية بعد ده') + '</span>';
  }
  el.turnBanner.innerHTML = '<img src="' + p.avatar + '" alt=""> <span>دور يا <b>' + esc(p.name) + '</b></span>' + badge;
}

/* ---------- الرمية والاختيار ---------- */
el.rollBtn.addEventListener('click', () => {
  if (S.phase !== 'idle') return;
  S.phase = 'rolling';
  el.rollBtn.disabled = true;
  el.rollRow.classList.add('hidden');
  el.chooseZone.classList.add('hidden');
  Dice.roll((faces) => {
    S.rolled = faces;
    S.phase = 'choose';
    renderChoose(faces);
  });
});

function renderChoose(faces) {
  if (!faces) return;
  el.chooseZone.innerHTML =
    '<div class="choose-hint">طلعت لك 3 فرص — اختار واحدة:</div>' +
    '<div class="choose-btns">' + faces.map((f) => {
      const deck = FACE_DECK[f.key];
      return '<button class="choose-btn k-' + deck.key + '" data-key="' + f.key + '">' +
        '<span class="cb-icon">' + (ICONS[f.icon] || '') + '</span>' +
        '<span><span class="cb-label">' + f.label + '</span><br><span class="cb-sub">' + f.sub + '</span></span>' +
        '</button>';
    }).join('') + '</div>';
  el.chooseZone.classList.remove('hidden');
  Array.from(el.chooseZone.querySelectorAll('.choose-btn')).forEach((b) => {
    b.addEventListener('click', () => resolveFace(b.dataset.key));
  });
}

function resolveFace(key) {
  if (S.phase !== 'choose') return;
  const deck = FACE_DECK[key];
  if (!deck) return;
  el.chooseZone.classList.add('hidden');
  el.chooseZone.innerHTML = '';
  const me = S.players[S.cur];
  if (key === 'ask_me') {
    enqueueCard(deck, { answerer: me });
  } else if (key === 'ask_other') {
    pickTarget('مين اللي هيجاوب؟', me, (t) => enqueueCard(deck, { answerer: t }), false);
  } else if (key === 'luck_me') {
    enqueueCard(deck, { actor: me });
  } else if (key === 'luck_all') {
    giftAll();
  } else if (key === 'from_target') {
    pickTarget('التحدي على مين؟', me, (t) => enqueueCard(deck, { performer: t, actor: me }), false);
  } else if (key === 'from_self') {
    enqueueCard(deck, { performer: me, actor: me });
  }
}

function pickTarget(title, exclude, cb, fromCard) {
  S.phase = 'target';
  el.targetTitle.textContent = title;
  el.targetGrid.innerHTML = S.players
    .filter((p) => p !== exclude)
    .map((p) =>
      '<button class="target-btn" data-id="' + p.id + '">' +
      '<img src="' + p.avatar + '" alt=""><span>' + esc(p.name) + '</span>' +
      '<span style="margin-inline-start:auto;color:var(--gold);font-weight:900">' + p.score + ' نقطة</span></button>'
    ).join('');
  Array.from(el.targetGrid.querySelectorAll('.target-btn')).forEach((b) => {
    b.addEventListener('click', () => {
      el.targetOverlay.classList.add('hidden');
      const t = S.players.find((x) => x.id === b.dataset.id);
      if (t) cb(t);
    });
  });
  el.targetOverlay.classList.remove('hidden');
  el.cancelTarget.onclick = () => {
    el.targetOverlay.classList.add('hidden');
    if (fromCard && S.curCtx) {
      S.phase = 'card';
      el.cardOverlay.classList.remove('hidden');
    } else if (S.rolled) {
      S.phase = 'choose';
      renderChoose(S.rolled);
    } else {
      resetStage();
    }
  };
}

function giftAll() {
  S.players.forEach((p) => addScore(p, GROUP_GIFT));
  toast('حظ للجروب: كل واحد + ' + GROUP_GIFT + ' نقاط', 'good');
  finishTurn();
}

/* ---------- الكروت ---------- */
function enqueueCard(deck, ctx) {
  const card = drawCard(deck);
  if (!card) {
    toast('خلصت كروت ' + deck.name + ' — عدّي', 'bad');
    finishTurn();
    return;
  }
  ctx.deck = deck;
  ctx.card = card;
  S.queue.push(ctx);
  if (S.phase !== 'card') processQueue();
}

function processQueue() {
  if (S.phase === 'over') return;
  if (!S.queue.length) { finishTurn(); return; }
  showCard(S.queue.shift());
}

function showCard(ctx) {
  S.phase = 'card';
  S.curCtx = ctx;
  S.cardOpen = true;
  const deck = ctx.deck;
  const card = ctx.card;
  el.cardOverlay.className = 'overlay hidden deck-' + deck.key;
  el.card3d.classList.remove('flipped');
  el.cardType.textContent = deck.name;
  el.cardArt.innerHTML = ICONS[deck.artIcon] || '';

  if (deck.key === 'ask') {
    el.cardPts.textContent = '+' + card.pts + ' نقطة';
    el.cardText.textContent = card.q;
    el.cardAnswer.textContent = card.a;
    el.flipBtn.classList.remove('hidden');
    el.flipBtn.textContent = 'شوف ضهر الكرت';
    el.doEffectBtn.classList.add('hidden');
    el.okBtn.textContent = 'جاوب صح — ' + ctx.answerer.name + ' ياخد +' + card.pts;
    el.okBtn.classList.remove('hidden');
    el.failBtn.classList.add('hidden');
    el.flipBtn.onclick = () => { SFX.flip(); el.card3d.classList.add('flipped'); };
    el.okBtn.onclick = () => resolveAsk(true);
    el.failBtn.onclick = () => resolveAsk(false);
  } else if (deck.key === 'luck') {
    el.cardPts.textContent = card.badge || '';
    el.cardText.textContent = card.text;
    el.flipBtn.classList.add('hidden');
    el.doEffectBtn.classList.remove('hidden');
    el.doEffectBtn.textContent = card.effect && card.effect.k === 'points' ? 'خد الكارت' : 'نفّذ';
    el.okBtn.classList.add('hidden');
    el.failBtn.classList.add('hidden');
    el.doEffectBtn.onclick = doLuckEffect;
  } else {
    el.cardPts.textContent = '+' + card.pts + ' للمنفّذ' + (card.failTo ? ' | فشل: +' + card.failTo + ' للفارس' : '');
    el.cardText.textContent = card.text;
    el.flipBtn.classList.remove('hidden');
    el.flipBtn.textContent = 'التحدّي بدأ — اقلب الكرت';
    el.doEffectBtn.classList.add('hidden');
    el.cardAnswer.textContent = 'المفروض ' + ctx.performer.name + ' يوفّى التحدي — الجروب يحكم بالزرين.' +
      (card.failTo ? ' لو ماوفّيش: الفارس ' + ctx.actor.name + ' ياخد +' + card.failTo + '.' : '');
    el.okBtn.textContent = 'وفّى! ' + ctx.performer.name + ' ياخد +' + card.pts;
    el.failBtn.textContent = card.failTo ? 'ماوفّيش — الفارس ياخد +' + card.failTo : 'ماوفّيش (0)';
    el.okBtn.classList.remove('hidden');
    el.failBtn.classList.remove('hidden');
    el.flipBtn.onclick = () => { SFX.flip(); el.card3d.classList.add('flipped'); };
    el.okBtn.onclick = () => resolveFrom(true);
    el.failBtn.onclick = () => resolveFrom(false);
  }
  el.cardOverlay.classList.remove('hidden');
}

function resolveAsk(ok) {
  const ctx = S.curCtx;
  el.cardOverlay.classList.add('hidden');
  S.cardOpen = false;
  if (ok) {
    addScore(ctx.answerer, ctx.card.pts);
    toast('جاوب صح! +' + ctx.card.pts + ' لـ ' + ctx.answerer.name, 'good');
  } else {
    toast('غلطة — صفر نقاط', 'bad');
  }
  nextInQueue();
}

function resolveFrom(ok) {
  const ctx = S.curCtx;
  el.cardOverlay.classList.add('hidden');
  S.cardOpen = false;
  if (ok) {
    addScore(ctx.performer, ctx.card.pts);
    toast('وفّى! +' + ctx.card.pts + ' لـ ' + ctx.performer.name, 'good');
  } else if (ctx.card.failTo) {
    addScore(ctx.actor, ctx.card.failTo);
    toast('ماوفّيش — الفارس ' + ctx.actor.name + ' ياخد +' + ctx.card.failTo, 'bad');
  } else {
    toast('ماوفّيش — صفر', 'bad');
  }
  nextInQueue();
}

function doLuckEffect() {
  const ctx = S.curCtx;
  const e = ctx.card.effect;
  const me = ctx.actor || S.players[S.cur];
  if (e.k === 'points') {
    el.cardOverlay.classList.add('hidden');
    S.cardOpen = false;
    if (e.v > 0) { addScore(me, e.v); toast('+' + e.v + ' نقاط لـ ' + me.name, 'good'); }
    else toast('حظ رمادي — صفر', 'bad');
    nextInQueue();
  } else if (e.k === 'extra') {
    el.cardOverlay.classList.add('hidden');
    S.cardOpen = false;
    S.extra += e.v;
    toast(e.v === 2 ? 'ثلاثة أدور ورا بعض!' : 'دور إضافي!', 'good');
    renderBanner();
    nextInQueue();
  } else if (e.k === 'steal') {
    el.cardOverlay.classList.add('hidden');
    pickTarget('هتشيل النقاط من مين؟', me, (t) => {
      addScore(me, e.v);
      addScore(t, -e.v);
      toast('سحبت ' + e.v + ' نقاط من ' + t.name, 'good');
      nextInQueue();
    }, true);
  } else if (e.k === 'give') {
    el.cardOverlay.classList.add('hidden');
    pickTarget('مين اللي هتأديله النقاط؟', me, (t) => {
      addScore(t, e.v);
      toast('أديت ' + e.v + ' نقاط لـ ' + t.name, 'good');
      nextInQueue();
    }, true);
  }
}

function nextInQueue() {
  S.cardOpen = false;
  if (S.queue.length) processQueue();
  else finishTurn();
}

function skipCard() {
  el.cardOverlay.classList.add('hidden');
  S.cardOpen = false;
  S.queue = [];
  toast('عدّينا من غير حاجة', '');
  finishTurn();
}

/* ---------- نهاية الدور / الفوز ---------- */
function finishTurn() {
  const reached = S.players.filter((p) => p.score >= WIN_TARGET);
  if (reached.length) {
    reached.sort((a, b) => b.score - a.score);
    showWin(reached[0]);
    return;
  }
  if (S.extra > 0) {
    S.extra--;
    renderBanner();
    toast('دور إضافي لـ ' + S.players[S.cur].name, 'good');
  } else {
    S.cur = (S.cur + 1) % S.players.length;
    if (S.cur === 0) { S.round++; renderRound(); }
    renderBanner();
  }
  resetStage();
}

function resetStage() {
  S.rolled = null;
  if (S.phase !== 'over') S.phase = 'idle';
  el.chooseZone.classList.add('hidden');
  el.chooseZone.innerHTML = '';
  el.actionNote.classList.add('hidden');
  el.rollBtn.disabled = false;
  el.rollRow.classList.remove('hidden');
  renderRail();
}

function showWin(winner) {
  S.phase = 'over';
  el.winAvatar.src = winner.avatar;
  el.winName.textContent = winner.name;
  el.winScore.textContent = winner.score + ' نقطة — أول واحد يوصل ' + WIN_TARGET;
  el.standings.innerHTML = S.players.slice().sort((a, b) => b.score - a.score).map((p, i) =>
    '<li><span class="rank">' + (i + 1) + '.</span><img src="' + p.avatar + '" alt="">' +
    '<span>' + esc(p.name) + '</span><span class="st-score">' + p.score + '</span></li>'
  ).join('');
  el.winOverlay.classList.remove('hidden');
  SFX.win();
  startConfetti();
}

/* ---------- كونفيتي ---------- */
let confettiRAF = 0;
let confettiDeadline = 0;
function startConfetti() {
  const cv = el.confetti;
  const cx = cv.getContext('2d');
  cv.width = window.innerWidth;
  cv.height = window.innerHeight;
  const colors = ['#f2b95c', '#2dd4bf', '#fb7185', '#7c5cff', '#ffd479', '#ffffff'];
  const parts = [];
  for (let i = 0; i < 170; i++) {
    parts.push({
      x: Math.random() * cv.width,
      y: -30 - Math.random() * cv.height * 0.6,
      w: 5 + Math.random() * 8,
      h: 8 + Math.random() * 10,
      vy: 2.2 + Math.random() * 3,
      vx: -1.6 + Math.random() * 3.2,
      rot: Math.random() * Math.PI,
      vr: -0.14 + Math.random() * 0.28,
      c: colors[i % colors.length]
    });
  }
  confettiDeadline = performance.now() + 4500;
  cancelAnimationFrame(confettiRAF);
  const loop = (t) => {
    cx.clearRect(0, 0, cv.width, cv.height);
    for (const p of parts) {
      p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      if (p.y > cv.height + 40 && t < confettiDeadline) { p.y = -30; p.x = Math.random() * cv.width; }
      cx.save();
      cx.translate(p.x, p.y);
      cx.rotate(p.rot);
      cx.fillStyle = p.c;
      cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      cx.restore();
    }
    if (t < confettiDeadline) confettiRAF = requestAnimationFrame(loop);
  };
  confettiRAF = requestAnimationFrame(loop);
}
function stopConfetti() {
  cancelAnimationFrame(confettiRAF);
  const cx = el.confetti.getContext('2d');
  if (cx) cx.clearRect(0, 0, el.confetti.width, el.confetti.height);
}

/* ---------- أزرار عامة ---------- */
el.addBtn.addEventListener('click', () => addPlayer(el.nameInput.value, AVATARS[S.selAvatar]));
el.nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') addPlayer(el.nameInput.value, AVATARS[S.selAvatar]); });
el.clearSaved.addEventListener('click', () => {
  if (!confirm('متأكد إنك عايز تمسح كل الأسماء المحفوظة؟')) return;
  S.roster = [];
  save(LS.roster, []);
  renderSavedChips();
  toast('تم مسح الأسماء المحفوظة', '');
});
el.restoreLast.addEventListener('click', () => {
  const last = load(LS.last, []);
  if (!last.length) return;
  last.forEach((r) => addPlayer(r.name, r.avatar));
  toast('رجّعنا آخر تشكيلة', 'good');
});
el.startBtn.addEventListener('click', startGame);

function updateMuteIcon() {
  const m = SFX.isMuted();
  el.icoSoundOn.classList.toggle('hidden', m);
  el.icoSoundOff.classList.toggle('hidden', !m);
}
el.muteBtn.addEventListener('click', () => {
  SFX.setMuted(!SFX.isMuted());
  updateMuteIcon();
  toast(SFX.isMuted() ? 'الصوت مقفول' : 'الصوت شغال', '');
});
el.exitBtn.addEventListener('click', () => {
  if (S.phase !== 'setup' && !confirm('هتقفل الجيم وترجع لشاشة اللاعبين؟')) return;
  S.queue = []; S.cardOpen = false; S.curCtx = null;
  el.cardOverlay.classList.add('hidden');
  el.targetOverlay.classList.add('hidden');
  el.winOverlay.classList.add('hidden');
  stopConfetti();
  showScreen('setup');
  syncSetupUI();
});
el.skipCardBtn.addEventListener('click', skipCard);

el.againBtn.addEventListener('click', () => {
  el.winOverlay.classList.add('hidden');
  stopConfetti();
  S.players.forEach((p) => { p.score = 0; });
  S.cur = 0; S.round = 1; S.extra = 0;
  S.queue = []; S.curCtx = null; S.cardOpen = false; S.rolled = null;
  resetBags();
  Dice.build(el.diceZone);
  renderRail(); renderRound(); renderBanner();
  el.rollBtn.disabled = false;
  el.rollRow.classList.remove('hidden');
  S.phase = 'idle';
  toast('جيم جديد — نفس اللاعبين', 'good');
});
el.newPlayersBtn.addEventListener('click', () => {
  el.winOverlay.classList.add('hidden');
  stopConfetti();
  showScreen('setup');
  syncSetupUI();
});

/* ---------- أوفلاين ---------- */
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(function () {}); });
}

/* ---------- ابدأ ---------- */
renderAvatarGrid();
renderLineup();
renderSavedChips();
syncSetupUI();
updateMuteIcon();
})();
