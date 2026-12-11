/* ===== هات آخرك — منطق اللعبة ===== */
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
  roundLabel: $('#roundLabel'), targetLabel: $('#targetLabel'), muteBtn: $('#muteBtn'), exitBtn: $('#exitBtn'), rail: $('#rail'),
  turnBanner: $('#turnBanner'), diceZone: $('#diceZone'), rollBtn: $('#rollBtn'), rollRow: document.querySelector('.roll-row'),
  actionNote: $('#actionNote'),
  cardOverlay: $('#cardOverlay'), skipCardBtn: $('#skipCardBtn'), skipStoredBtn: $('#skipStoredBtn'), card3d: $('#card3d'),
  cardType: $('#cardType'), cardPts: $('#cardPts'), cardArt: $('#cardArt'), cardText: $('#cardText'), assistAnswer: $('#assistAnswer'),
  cardTimer: $('#cardTimer'), timerDisplay: $('#timerDisplay'), timerToggle: $('#timerToggle'), timerReset: $('#timerReset'),
  flipBtn: $('#flipBtn'), doEffectBtn: $('#doEffectBtn'), useProxyBtn: $('#useProxyBtn'), cardAnswer: $('#cardAnswer'),
  okBtn: $('#okBtn'), failBtn: $('#failBtn'), askOkBtn: $('#askOkBtn'), askFailBtn: $('#askFailBtn'), continueBtn: $('#continueBtn'),
  targetOverlay: $('#targetOverlay'), targetTitle: $('#targetTitle'), targetGrid: $('#targetGrid'), cancelTarget: $('#cancelTarget'),
  penaltyOverlay: $('#penaltyOverlay'), penaltyInput: $('#penaltyInput'), penaltyConfirm: $('#penaltyConfirm'), penaltyCancel: $('#penaltyCancel'),
  winOverlay: $('#winOverlay'), confetti: $('#confetti'), winAvatar: $('#winAvatar'),
  winName: $('#winName'), winScore: $('#winScore'), standings: $('#standings'),
  againBtn: $('#againBtn'), newPlayersBtn: $('#newPlayersBtn'),
  toast: $('#toast'), icoSoundOn: $('#icoSoundOn'), icoSoundOff: $('#icoSoundOff')
};

/* ---------- الحالة ---------- */
const S = {
  lineup: [],
  roster: load(LS.roster, []),
  players: [],
  cur: 0, round: 1, extra: 0, gameId: null,
  rolled: null, queue: [], curCtx: null, cardOpen: false,
  pendingWrongAskRewards: [], nextChallengeOverride: null,
  pendingOngoingChallenges: [], pendingCommitmentId: null, reviewAtTurnEnd: false,
  phase: 'setup',
  selAvatar: 0, pendingPenaltyAction: null, rollToken: 0
};

/* خريطة وجه النرد -> الفئة بتاعته */
const FACE_DECK = {};
Object.keys(DECKS).forEach((k) => { FACE_DECK[k] = DECKS[k]; });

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

/* ---------- مؤقت الكروت ---------- */
let timerDuration = 30;
let timerRemaining = 30;
let timerDeadline = 0;
let timerInterval = null;
let timerRunning = false;
let lastTimerText = '';

function renderTimer() {
  const mins = Math.floor(timerRemaining / 60).toString().padStart(2, '0');
  const secs = (timerRemaining % 60).toString().padStart(2, '0');
  const timerText = mins + ':' + secs;
  if (timerText !== lastTimerText) { el.timerDisplay.textContent = timerText; lastTimerText = timerText; }
  el.cardTimer.classList.toggle('running', timerRunning);
  el.cardTimer.classList.toggle('urgent', timerRemaining > 0 && timerRemaining <= 10);
  el.cardTimer.classList.toggle('done', timerRemaining === 0);
  el.timerToggle.textContent = timerRunning ? 'إيقاف مؤقت' : (timerRemaining === 0 ? 'ابدأ من جديد' : 'ابدأ');
  document.querySelectorAll('.timer-preset').forEach((button) => {
    button.classList.toggle('active', Number(button.dataset.seconds) === timerDuration);
    button.disabled = timerRunning;
  });
}

function stopTimerInterval() {
  if (timerInterval) clearInterval(timerInterval);
  timerInterval = null;
  timerRunning = false;
}

function resetTimer() {
  stopTimerInterval();
  timerRemaining = timerDuration;
  renderTimer();
}

function setTimerDuration(seconds) {
  if (timerRunning) return;
  timerDuration = Math.max(1, Math.floor(Number(seconds) || 30));
  resetTimer();
}

function toggleTimer() {
  if (timerRunning) {
    timerRemaining = Math.max(0, Math.ceil((timerDeadline - Date.now()) / 1000));
    stopTimerInterval();
    renderTimer();
    return;
  }
  if (timerRemaining <= 0) timerRemaining = timerDuration;
  timerRunning = true;
  timerDeadline = Date.now() + timerRemaining * 1000;
  renderTimer();
  timerInterval = setInterval(() => {
    timerRemaining = Math.max(0, Math.ceil((timerDeadline - Date.now()) / 1000));
    renderTimer();
    if (timerRemaining === 0) {
      stopTimerInterval();
      renderTimer();
      SFX.ding();
      toast('الوقت خلص!', 'bad');
    }
  }, 1000);
}

el.timerToggle.addEventListener('click', toggleTimer);
el.timerReset.addEventListener('click', resetTimer);
document.querySelectorAll('.timer-preset').forEach((button) => {
  button.addEventListener('click', () => setTimerDuration(button.dataset.seconds));
});
renderTimer();

function getChallengeDurationMode(card) {
  const text = String(card && card.text || '').replace(/[أإآ]/g, 'ا');
  if (/(?:لحد|لغاية|حتى)\s*(?:دورك|الدور)\s*(?:(?:اللي|الذي)\s*)?(?:ال)?(?:جاي|قادم|تالي)|من\s+هنا\s+ل(?:حد)?\s*(?:دورك|الدور)\s*(?:(?:اللي|الذي)\s*)?(?:ال)?جاي/.test(text)) {
    return 'until-next-turn';
  }
  if (/(?:العب|تلعب)\s+(?:الدور\s+)?(?:ال)?(?:جاي|قادم|تالي)/.test(text)) {
    return 'next-turn-task';
  }
  return null;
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
  S.gameId = uid();
  S.players = S.lineup.map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, score: 0, lastGain: 0, lastGainGameId: null, skipTurns: 0, skipCards: 0, proxyCards: 0, halfNextAsk: false, answerAssist: false, wrongSelfAskReward: false, turnStarts: 0 }));
  save(LS.last, S.players.map((p) => ({ name: p.name, avatar: p.avatar })));
  S.cur = 0; S.round = 1; S.extra = 0;
  S.queue = []; S.curCtx = null; S.cardOpen = false; S.rolled = null;
  S.pendingWrongAskRewards = []; S.nextChallengeOverride = null;
  S.pendingOngoingChallenges = []; S.pendingCommitmentId = null; S.reviewAtTurnEnd = false;
  S.players[0].turnStarts = 1;
  S.phase = 'idle';
  resetBags();
  showScreen('game');
  Dice.build(el.diceZone);
  el.targetLabel.textContent = 'الهدف ' + WIN_TARGET;
  renderRail(); renderRound(); renderBanner();
  el.rollBtn.disabled = false;
  el.rollRow.classList.remove('hidden');
  toast('يلا بينا! أول واحد يوصل ' + WIN_TARGET + ' يكسب', 'good');
}

/* ---------- شاشة اللعب ---------- */
function renderRail() {
  const max = S.players.reduce((m, p) => Math.max(m, p.score), 0);
  el.rail.innerHTML = S.players.map((p) => {
    const hasOngoing = (S.pendingOngoingChallenges || []).some((item) => item.performerId === p.id);
    return '<div class="chip' + (S.players[S.cur] === p ? ' active' : '') + (hasOngoing ? ' has-ongoing' : '') + '">' +
      (max > 0 && p.score === max ? CROWN : '') +
      '<img src="' + p.avatar + '" alt="">' +
      '<div><div class="c-name">' + esc(p.name) + (hasOngoing ? '<small class="ongoing-mini">تحدي مستمر</small>' : '') + '</div>' +
      '<div class="c-score' + (p.score < 0 ? ' negative-score' : '') + '">' + p.score + '</div></div></div>';
  }).join('');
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
  const before = p.score;
  p.score = before + (Number(delta) || 0);
  const actual = p.score - before;
  if (actual > 0) { p.lastGain = actual; p.lastGainGameId = S.gameId; }
  renderRail();
  if (actual !== 0) floatChip(p, actual);
  if (actual > 0) SFX.ding(); else if (actual < 0) SFX.thud();
  return actual;
}

function transferPoints(from, to, amount) {
  const moved = GameRules.transferAmount(amount);
  if (moved <= 0) { toast('قيمة التحويل غير صالحة', 'bad'); return 0; }
  // الكارت يحدد قيمة التحويل، مش الرصيد الحالي؛ عادي رصيد المُحوِّل يبقى سالب.
  addScore(from, -moved);
  addScore(to, moved);
  return moved;
}

function renderRound() { el.roundLabel.textContent = 'الدور ' + S.round; }

function renderBanner() {
  const p = S.players[S.cur];
  const badges = [];
  if (S.extra > 0) badges.push('<span class="extra-badge">قدامك ' + S.extra + (S.extra === 1 ? ' دور إضافي' : ' أدوار إضافية') + '</span>');
  if (p.skipCards > 0) badges.push('<span class="extra-badge">كارت إلغاء ×' + p.skipCards + ' — متاح مع أي كارت</span>');
  if (p.proxyCards > 0) badges.push('<span class="extra-badge">تحويل تحدي ×' + p.proxyCards + ' — مع جاي منك</span>');
  if (p.halfNextAsk) badges.push('<span class="extra-badge">السؤال القادم بنص النقاط</span>');
  if (p.answerAssist) badges.push('<span class="extra-badge">مساعدة محفوظة — مع اسألني</span>');
  if (p.wrongSelfAskReward) badges.push('<span class="extra-badge">لو غلطت في السؤال القادم تاخد نقاطه</span>');
  const currentChallenges = (S.pendingOngoingChallenges || []).filter((item) => item.performerId === p.id);
  const untilCount = currentChallenges.filter((item) => item.durationMode !== 'next-turn-task').length;
  const nextTurnCount = currentChallenges.length - untilCount;
  if (untilCount) badges.push('<span class="extra-badge">تحدي مستمر ×' + untilCount + ' — المراجعة بعد دورك الجاي</span>');
  if (nextTurnCount) badges.push('<span class="extra-badge">عليك تنفيذ تحدي في دورك الجاي ×' + nextTurnCount + '</span>');
  const pendingRewardOwners = (S.pendingWrongAskRewards || []).map((id) => S.players.find((x) => x.id === id)).filter(Boolean);
  if (pendingRewardOwners.length) {
    badges.push('<span class="extra-badge">لو السؤال القادم غلط، النقاط لـ ' + pendingRewardOwners.map((owner) => esc(owner.name)).join(' و') + '</span>');
  }
  if (S.nextChallengeOverride) {
    const selected = S.players.find((x) => x.id === S.nextChallengeOverride.performerId);
    const owner = S.players.find((x) => x.id === S.nextChallengeOverride.rewardToId);
    if (selected && owner) badges.push('<span class="extra-badge">' + esc(selected.name) + ' هينفذ جاي منك والنقط لـ ' + esc(owner.name) + '</span>');
  }
  el.turnBanner.innerHTML = '<img src="' + p.avatar + '" alt=""> <span>دور يا <b>' + esc(p.name) + '</b></span>' + badges.join('');
}

/* ---------- الرمية ---------- */
function rollNow() {
  if (S.phase !== 'idle') return;
  S.phase = 'rolling';
  const token = ++S.rollToken;
  el.rollBtn.disabled = true;
  el.rollRow.classList.add('hidden');
  el.actionNote.classList.add('hidden');
  Dice.roll((face, deckKey) => {
    if (token !== S.rollToken || S.phase !== 'rolling') return;
    S.rolled = face;
    showFaceResult(face, deckKey);
  });
}
el.rollBtn.addEventListener('click', rollNow);
el.diceZone.addEventListener('click', rollNow);

/* فقاعة النتيجة فوق النرد، وبعدها نكمل التدفق تلقائي */
function showFaceResult(face, deckKey) {
  if (S.phase !== 'rolling') return;
  S.phase = 'face';
  el.actionNote.className = 'action-note k-' + deckKey;
  el.actionNote.innerHTML = 'طلعلك: <b>' + face.label + '</b> — ' + face.sub;
  el.actionNote.classList.remove('hidden');
  setTimeout(() => resolveFace(face.key), 300);
}

function resolveFace(key) {
  if (S.phase !== 'face') return;
  const deck = FACE_DECK[key];
  if (!deck) return;
  el.actionNote.classList.add('hidden');
  const me = S.players[S.cur];
  if (deck.key === 'ask') {
    enqueueCard(deck, { answerer: me });
  } else if (deck.key === 'luck') {
    enqueueCard(deck, { actor: me });
  } else if (deck.key === 'from') {
    if (S.nextChallengeOverride) {
      const chosen = S.players.find((p) => p.id === S.nextChallengeOverride.performerId);
      const rewardTo = S.players.find((p) => p.id === S.nextChallengeOverride.rewardToId);
      S.nextChallengeOverride = null;
      enqueueCard(deck, { performer: chosen || me, actor: me, rewardTo: rewardTo || me });
    } else {
      enqueueCard(deck, { performer: me, actor: me, rewardTo: me });
    }
  }
}

function pickTarget(title, exclude, cb, fromCard) {
  S.phase = 'target';
  el.targetTitle.textContent = title;
  el.targetGrid.innerHTML = S.players
    .filter((p) => !exclude || p !== exclude)
    .map((p) =>
      '<button class="target-btn" data-id="' + p.id + '">' +
      '<img src="' + p.avatar + '" alt=""><span>' + esc(p.name) + '</span>' +
      '<span style="margin-inline-start:auto;color:var(--gold);font-weight:900">' + p.score + ' نقطة</span></button>'
    ).join('');
  Array.from(el.targetGrid.querySelectorAll('.target-btn')).forEach((b) => {
    b.addEventListener('click', () => {
      if (S.phase !== 'target') return;
      el.targetOverlay.classList.add('hidden');
      const t = S.players.find((x) => x.id === b.dataset.id);
      if (t) cb(t);
    });
  });
  el.targetOverlay.classList.remove('hidden');
  el.cancelTarget.onclick = () => {
    el.targetOverlay.classList.add('hidden');
    if (fromCard && S.curCtx) {
      if (S.curCtx.deck && S.curCtx.deck.key === 'luck') S.curCtx.effectBusy = false;
      el.doEffectBtn.disabled = false;
      S.phase = 'card';
      el.cardOverlay.classList.remove('hidden');
    } else {
      resetStage();
    }
  };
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
  resetTimer();
  el.skipCardBtn.classList.remove('hidden');
  const deck = ctx.deck;
  const card = ctx.card;
  const current = S.players[S.cur];
  el.actionNote.classList.add('hidden');
  el.cardOverlay.className = 'overlay hidden deck-' + deck.key;
  el.card3d.classList.remove('flipped');
  el.cardType.textContent = deck.name;
  el.cardArt.innerHTML = '<span class="art-badge">' + (ICONS[deck.artIcon] || '') + '</span>';
  el.continueBtn.classList.add('hidden');
  el.assistAnswer.classList.add('hidden');
  el.skipStoredBtn.classList.toggle('hidden', !(current.skipCards > 0));
  el.skipStoredBtn.textContent = current.skipCards > 1 ? 'استخدم كارت إلغاء (' + current.skipCards + ')' : 'استخدم كارت الإلغاء المحفوظ';

  el.flipBtn.classList.add('hidden');
  el.doEffectBtn.classList.add('hidden');
  el.doEffectBtn.disabled = false;
  el.useProxyBtn.classList.add('hidden');
  el.okBtn.classList.add('hidden');
  el.failBtn.classList.add('hidden');
  el.askOkBtn.classList.add('hidden');
  el.askFailBtn.classList.add('hidden');
  el.card3d.classList.remove('flipped');

  if (deck.key === 'ask') {
    const points = Number.isFinite(card.pts) ? card.pts : null;
    ctx.halfPoints = !!ctx.answerer.halfNextAsk;
    ctx.answerAssist = !!ctx.answerer.answerAssist;
    ctx.usedAnswerAssist = false;
    const shownPoints = points === null ? null : (ctx.halfPoints ? Math.floor(points / 2) : points);
    const defaultPointsNote = card.defaultPts ? ' — قيمة افتراضية' : '';
    el.cardPts.textContent = points === null ? 'النقاط غير محددة بالمصدر' : '+' + shownPoints + ' نقطة' + (ctx.halfPoints ? ' (نصف القيمة)' : '') + defaultPointsNote;
    el.cardText.textContent = card.q;
    el.cardAnswer.textContent = 'الإجابة المسجلة في الكارت: ' + (card.a || 'الإجابة غير مذكورة في ملف الكروت.');
    el.flipBtn.textContent = 'اظهر الإجابة بعد ما اللاعب يجاوب';
    el.flipBtn.classList.remove('hidden');
    el.flipBtn.onclick = () => revealAskAnswer(false);
    el.assistAnswer.classList.toggle('hidden', !ctx.answerAssist);
    el.assistAnswer.textContent = 'استخدم المساعدة واكشف الإجابة الآن';
    el.assistAnswer.onclick = useAnswerAssist;
    el.askOkBtn.textContent = shownPoints === null
      ? 'إجابة اللاعب صح — النقاط غير محددة'
      : 'إجابة اللاعب صح — +' + shownPoints + ' لـ ' + ctx.answerer.name + (card.defaultPts ? ' (قيمة افتراضية)' : '');
    el.askFailBtn.textContent = 'إجابة اللاعب غلط';
    el.askOkBtn.onclick = () => resolveAsk(true);
    el.askFailBtn.onclick = () => resolveAsk(false);
  } else if (deck.key === 'luck') {
    el.cardPts.textContent = card.badge || 'تأثير خاص';
    el.cardText.textContent = card.text;
    el.doEffectBtn.classList.remove('hidden');
    const effectKey = card.effect && card.effect.k;
    el.doEffectBtn.textContent = effectKey === 'skip_card' ? 'احتفظ بكارت الإلغاء' : (effectKey === 'store_proxy' ? 'احتفظ بكارت تحويل التحدي' : 'نفّذ التأثير');
    el.doEffectBtn.onclick = doLuckEffect;
  } else {
    const pts = Number.isFinite(card.pts) ? card.pts : null;
    const durationMode = getChallengeDurationMode(card);
    const ongoing = !!durationMode;
    ctx.durationMode = durationMode;
    ctx.untilNextTurn = ongoing;
    const defaultPointsNote = card.defaultPts ? ' (قيمة افتراضية)' : '';
    el.cardPts.textContent = ongoing
      ? (durationMode === 'next-turn-task'
          ? (pts === null ? 'تحدي في دورك الجاي' : '+' + pts + ' نقطة بعد دورك الجاي' + defaultPointsNote)
          : (pts === null ? 'تحدي مستمر لحد دورك الجاي' : '+' + pts + ' نقطة بعد التحدي — لحد دورك الجاي' + defaultPointsNote))
      : (pts === null ? 'النقاط غير محددة بالمصدر' : '+' + pts + ' للمنفّذ' + defaultPointsNote + (card.failPenalty ? ' | الرفض: -' + card.failPenalty : ''));
    el.cardText.textContent = card.text + (ctx.performer !== current ? '\n\nالمنفّذ: ' + ctx.performer.name + ' — النقاط لـ ' + (ctx.rewardTo || ctx.performer).name : '');
    el.cardAnswer.textContent = 'المنفّذ: ' + ctx.performer.name + '. اللي رمى النرد هو المنفّذ، إلا لو فيه تأثير «ابن المحظوظة» بيغيّر ده. الجروب يحكم إذا التحدي اتنفّذ.';
    if (current.proxyCards > 0 && ctx.performer === current && !S.nextChallengeOverride) {
      el.useProxyBtn.classList.remove('hidden');
      el.useProxyBtn.textContent = current.proxyCards > 1 ? 'استخدم كارت تحويل التحدي (' + current.proxyCards + ')' : 'استخدم كارت تحويل التحدي المحفوظ';
      el.useProxyBtn.onclick = useStoredProxy;
    }
    el.flipBtn.classList.add('hidden');
    if (ongoing) {
      el.okBtn.textContent = durationMode === 'next-turn-task' ? 'تمام — نفّذ التحدي في دورك الجاي' : 'تمام — ابدأ التحدي لحد دورك الجاي';
      el.failBtn.classList.add('hidden');
      el.okBtn.classList.remove('hidden');
      el.okBtn.onclick = acceptOngoingChallenge;
    } else {
      el.okBtn.textContent = pts === null ? 'وفّى التحدي' : 'وفّى! ' + (ctx.rewardTo || ctx.performer).name + ' ياخد +' + pts;
      el.failBtn.textContent = card.failPenalty ? 'رفض — يخسر ' + card.failPenalty : 'ماوفّاش — 0 نقطة';
      el.okBtn.classList.remove('hidden');
      el.failBtn.classList.remove('hidden');
      el.okBtn.onclick = () => resolveFrom(true);
      el.failBtn.onclick = () => resolveFrom(false);
    }
  }
  el.cardOverlay.classList.remove('hidden');
}

function acceptOngoingChallenge() {
  const ctx = S.curCtx;
  if (!ctx || !ctx.untilNextTurn || !ctx.performer || ctx.ongoingAccepted) return;
  ctx.ongoingAccepted = true;
  const performer = ctx.performer;
  const rewardTo = ctx.rewardTo || performer;
  S.pendingOngoingChallenges.push({
    id: uid(),
    performerId: performer.id,
    rewardToId: rewardTo.id,
    cardId: ctx.card.id,
    text: ctx.card.text,
    pts: Number.isFinite(ctx.card.pts) ? ctx.card.pts : null,
    defaultPts: !!ctx.card.defaultPts,
    failPenalty: Number(ctx.card.failPenalty) || 0,
    durationMode: ctx.durationMode || 'until-next-turn',
    dueAtTurnStart: GameRules.ongoingReviewTurnStart(performer.turnStarts)
  });
  closeCardOverlay();
  renderBanner();
  toast(ctx.durationMode === 'next-turn-task' ? 'التحدي اتسجل — هنراجعه بعد ما تخلص دورك الجاي' : 'التحدي مستمر — هنراجع التزامك بعد ما تخلص دورك الجاي', 'good');
  nextInQueue();
}

function showDueOngoingChallenge(atTurnEnd = false) {
  const current = S.players[S.cur];
  if (!current || S.phase === 'over') return false;
  const pending = S.pendingOngoingChallenges.find((item) =>
    item.performerId === current.id && GameRules.isOngoingReviewDue(current.turnStarts, item.dueAtTurnStart, atTurnEnd)
  );
  if (!pending) return false;

  S.phase = 'commitment-review';
  S.reviewAtTurnEnd = !!atTurnEnd;
  S.cardOpen = true;
  S.pendingCommitmentId = pending.id;
  S.curCtx = { pendingCommitment: pending };
  resetTimer();
  el.cardOverlay.className = 'overlay deck-from';
  el.card3d.classList.remove('flipped');
  el.cardType.textContent = 'مراجعة التحدي';
  el.cardPts.textContent = pending.pts === null ? 'من غير نقاط محددة' : '+' + pending.pts + ' نقطة عند الالتزام' + (pending.defaultPts ? ' (قيمة افتراضية)' : '');
  el.cardArt.innerHTML = '<span class="art-badge">' + (ICONS.arrow || '') + '</span>';
  el.cardText.textContent = pending.durationMode === 'next-turn-task'
    ? pending.text + '\n\nخلص دورك المخصص للتحدي. قدرت تنفذه؟'
    : pending.text + '\n\nخلص دورك الجاي. قدرت تلتزم بالتحدي طول الفترة دي؟';
  el.cardAnswer.textContent = 'اختار «تمام» لو التزمت بالتحدي، أو «لا» لو ماقدرتش.';
  el.flipBtn.classList.add('hidden');
  el.assistAnswer.classList.add('hidden');
  el.doEffectBtn.classList.add('hidden');
  el.doEffectBtn.disabled = false;
  el.useProxyBtn.classList.add('hidden');
  el.continueBtn.classList.add('hidden');
  el.askOkBtn.classList.add('hidden');
  el.askFailBtn.classList.add('hidden');
  el.skipCardBtn.classList.add('hidden');
  el.skipStoredBtn.classList.add('hidden');
  el.okBtn.textContent = 'تمام — التزمت';
  el.failBtn.textContent = 'لا — ماقدرتش';
  el.okBtn.classList.remove('hidden');
  el.failBtn.classList.remove('hidden');
  el.okBtn.onclick = () => resolveOngoingChallenge(true);
  el.failBtn.onclick = () => resolveOngoingChallenge(false);
  el.cardOverlay.classList.remove('hidden');
  el.rollBtn.disabled = true;
  el.rollRow.classList.add('hidden');
  return true;
}

function resolveOngoingChallenge(success) {
  const pending = S.pendingOngoingChallenges.find((item) => item.id === S.pendingCommitmentId);
  if (!pending) return;
  const reviewAtTurnEnd = S.reviewAtTurnEnd;
  S.reviewAtTurnEnd = false;
  S.pendingOngoingChallenges = S.pendingOngoingChallenges.filter((item) => item.id !== pending.id);
  renderRail();
  const performer = S.players.find((p) => p.id === pending.performerId);
  const rewardTo = S.players.find((p) => p.id === pending.rewardToId) || performer;
  closeCardOverlay();
  S.pendingCommitmentId = null;
  S.phase = 'idle';

  if (success) {
    if (rewardTo && pending.pts > 0) addScore(rewardTo, pending.pts);
    toast(pending.pts > 0 ? 'تمام! التزمت بالتحدي — +' + pending.pts + ' لـ ' + (rewardTo ? rewardTo.name : 'اللاعب') : 'تمام! اتأكدنا إنك التزمت بالتحدي', 'good');
  } else {
    if (performer && pending.failPenalty > 0) addScore(performer, -pending.failPenalty);
    toast(pending.failPenalty > 0 ? 'لا — ما التزمتش وخسرت ' + pending.failPenalty + ' نقطة' : 'لا — ماقدرتش تلتزم. مفيش خصم محدد للكارت.', 'bad');
  }

  if (reviewAtTurnEnd) {
    // المراجعة تمت بعد إكمال الدور؛ استكمل إنهاءه بعد مراجعة كل الكروت المستحقة.
    finishTurn();
    return;
  }

  const winners = S.players.filter((p) => p.score >= WIN_TARGET).sort((a, b) => b.score - a.score);
  if (winners.length) { showWin(winners[0]); return; }
  renderBanner();
  if (!showDueOngoingChallenge(false)) {
    el.rollBtn.disabled = false;
    el.rollRow.classList.remove('hidden');
  }
}

function closeCardOverlay() {
  stopTimerInterval();
  renderTimer();
  el.cardOverlay.classList.add('hidden');
  S.cardOpen = false;
}

function revealAskAnswer(fromAssist) {
  const ctx = S.curCtx;
  if (!ctx || ctx.deck.key !== 'ask' || S.phase !== 'card') return;
  el.card3d.classList.add('flipped');
  el.flipBtn.classList.add('hidden');
  el.assistAnswer.classList.add('hidden');
  el.askOkBtn.classList.remove('hidden');
  el.askFailBtn.classList.remove('hidden');
  el.continueBtn.classList.add('hidden');
  if (fromAssist) toast('استخدمت المساعدة واتكشفت الإجابة', 'good');
}

function useAnswerAssist() {
  const ctx = S.curCtx;
  if (!ctx || ctx.deck.key !== 'ask' || !ctx.answerer.answerAssist || ctx.usedAnswerAssist) return;
  ctx.usedAnswerAssist = true;
  revealAskAnswer(true);
}

function resolveAsk(ok) {
  const ctx = S.curCtx;
  if (!ctx || ctx.resolved) return;
  ctx.resolved = true;
  const card = ctx.card;
  const points = Number.isFinite(card.pts) ? card.pts : 0;
  const answerer = ctx.answerer;
  const globalRewardOwners = (S.pendingWrongAskRewards || []).map((id) => S.players.find((p) => p.id === id)).filter(Boolean);
  const selfWrongReward = !!answerer.wrongSelfAskReward;
  const earned = ctx.halfPoints ? Math.floor(points / 2) : points;

  answerer.halfNextAsk = false;
  if (ctx.usedAnswerAssist) answerer.answerAssist = false;
  answerer.wrongSelfAskReward = false;
  S.pendingWrongAskRewards = [];

  if (ok) {
    if (earned > 0) addScore(answerer, earned);
    toast(earned ? 'إجابة صح! +' + earned + ' لـ ' + answerer.name : 'إجابة صح — الكارت مفيهوش نقاط رقمية', 'good');
  } else {
    const awards = [];
    globalRewardOwners.forEach((owner) => {
      if (points > 0) {
        addScore(owner, points);
        awards.push(owner.name + ' +' + points);
      }
    });
    if (selfWrongReward && points > 0) {
      addScore(answerer, points);
      awards.push(answerer.name + ' +' + points);
    }
    toast(awards.length ? 'إجابة غلط — تأثير ابن المحظوظة: ' + awards.join('، ') : 'إجابة غلط — الإجابة المسجلة فوق، ومفيش نقاط للسؤال ده', 'bad');
  }

  stopTimerInterval();
  renderTimer();
  el.askOkBtn.classList.add('hidden');
  el.askFailBtn.classList.add('hidden');
  el.continueBtn.classList.remove('hidden');
  el.continueBtn.onclick = () => { closeCardOverlay(); nextInQueue(); };
  renderBanner();
}

function resolveFrom(ok) {
  const ctx = S.curCtx;
  if (!ctx || ctx.resolved) return;
  ctx.resolved = true;
  const card = ctx.card;
  if (ok) {
    let earned = Number.isFinite(card.pts) ? card.pts : 0;
    if (card.bonusMultiplier > 1 && confirm('هل حقق اللاعب الشرط الإضافي المكتوب على الكارت؟')) earned *= card.bonusMultiplier;
    const rewardTo = ctx.rewardTo || ctx.performer;
    if (earned > 0) addScore(rewardTo, earned);
    toast(earned ? 'التحدي اتنفّذ! +' + earned + ' لـ ' + rewardTo.name : 'التحدي اتنفّذ — الكارت مفيهوش نقاط رقمية', 'good');
  } else if (card.failPenalty > 0) {
    addScore(ctx.performer, -card.failPenalty);
    toast('التحدي ماتفّذش — ' + ctx.performer.name + ' خسر ' + card.failPenalty + ' نقطة', 'bad');
  } else {
    toast('التحدي ماتفّذش — من غير نقاط', 'bad');
  }
  closeCardOverlay();
  nextInQueue();
}

function doLuckEffect() {
  const ctx = S.curCtx;
  if (!ctx || ctx.effectBusy || ctx.effectApplied) return;
  ctx.effectBusy = true;
  const e = ctx.card.effect || { k: 'manual_review' };
  const me = ctx.actor || S.players[S.cur];
  const finishEffect = (message, cls) => {
    ctx.effectApplied = true;
    ctx.effectBusy = false;
    el.doEffectBtn.disabled = false;
    renderBanner();
    closeCardOverlay();
    if (message) toast(message, cls || 'good');
    nextInQueue();
  };
  const selectPlayer = (title, cb) => {
    el.doEffectBtn.disabled = true;
    stopTimerInterval();
    renderTimer();
    el.cardOverlay.classList.add('hidden');
    pickTarget(title, me, (target) => { cb(target); }, true);
  };

  if (e.k === 'points') {
    if (e.v > 0) addScore(me, e.v);
    finishEffect(e.v > 0 ? '+' + e.v + ' نقطة لـ ' + me.name : 'الكارت من غير نقاط');
  } else if (e.k === 'extra') {
    S.extra += e.v;
    renderBanner();
    finishEffect(e.v >= 2 ? 'هتلعب 3 أدوار متتالية!' : 'دور إضافي ليك!');
  } else if (e.k === 'skip_self') {
    me.skipTurns += e.v || 1;
    finishEffect('هتفوّت دورك الجاي. التأثير اتسجل.');
  } else if (e.k === 'skip_choice') {
    selectPlayer('مين هيفوّت دوره الجاي؟', (target) => {
      target.skipTurns += e.v || 1;
      finishEffect(target.name + ' هيفوّت دوره الجاي');
    });
  } else if (e.k === 'transfer_self_next') {
    const target = S.players[(S.cur + 1) % S.players.length];
    const moved = transferPoints(me, target, e.v);
    finishEffect('حوّلنا ' + moved + ' نقطة لـ ' + target.name);
  } else if (e.k === 'transfer_self_choice') {
    selectPlayer('هتدي النقاط لمين؟', (target) => {
      const moved = transferPoints(me, target, e.v);
      finishEffect('حوّلت ' + moved + ' نقطة لـ ' + target.name);
    });
  } else if (e.k === 'deduct_choice') {
    selectPlayer('مين هيخسر ' + e.v + ' نقطة؟', (target) => {
      addScore(target, -e.v);
      finishEffect(target.name + ' خسر ' + e.v + ' نقطة');
    });
  } else if (e.k === 'give_choice') {
    selectPlayer('مين هتديله ' + e.v + ' نقطة؟', (target) => {
      addScore(target, e.v);
      finishEffect(target.name + ' أخد +' + e.v + ' نقطة');
    });
  } else if (e.k === 'steal_choice' || e.k === 'steal_choice_extra') {
    selectPlayer('هتاخد النقاط من مين؟', (target) => {
      const moved = transferPoints(target, me, e.v);
      if (e.k === 'steal_choice_extra') S.extra += 1;
      finishEffect('خدت ' + moved + ' نقطة من ' + target.name + (e.k === 'steal_choice_extra' ? ' ومعاها دور إضافي' : ''));
    });
  } else if (e.k === 'half_score') {
    const loss = GameRules.halfScorePenalty(me.score);
    if (loss > 0) addScore(me, -loss);
    finishEffect(loss ? 'اتخصم نص رصيدك الموجب: ' + loss + ' نقطة' : 'رصيدك مش موجب، فمفيش نقاط تتخصم', loss ? 'bad' : '');
  } else if (e.k === 'lose_last_gain') {
    const loss = GameRules.lastGainInGame(me, S.gameId);
    me.lastGain = 0;
    me.lastGainGameId = null;
    if (loss > 0) addScore(me, -loss);
    finishEffect(loss ? 'خسرت آخر مكسب في الجيم الحالي: ' + loss + ' نقطة' : 'مفيش مكسب سابق في الجيم الحالي يتخصم', 'bad');
  } else if (e.k === 'deduct_self') {
    addScore(me, -e.v);
    finishEffect('اتخصم منك ' + e.v + ' نقاط', 'bad');
  } else if (e.k === 'half_next_ask') {
    me.halfNextAsk = true;
    renderBanner();
    finishEffect('السؤال اللي هتجاوبه في دورك الجاي بنص النقاط');
  } else if (e.k === 'wrong_ask_reward') {
    S.pendingWrongAskRewards = Array.from(new Set([...(S.pendingWrongAskRewards || []), me.id]));
    finishEffect('لو إجابة السؤال الجاي طلعت غلط، أنت هتاخد نقاطه');
  } else if (e.k === 'wrong_self_ask_reward') {
    me.wrongSelfAskReward = true;
    finishEffect('لو أنت جاوبت السؤال الجاي غلط، هتاخد نقاطه برضه');
  } else if (e.k === 'answer_assist') {
    me.answerAssist = true;
    renderBanner();
    finishEffect('في السؤال الجاي هتظهر لك الإجابة بالمساعدة');
  } else if (e.k === 'skip_card') {
    me.skipCards += 1;
    finishEffect('احتفظنا لك بكارت إلغاء — هيظهر لك زر استخدامه مع أي كارت قادم');
  } else if (e.k === 'store_proxy') {
    me.proxyCards += 1;
    finishEffect('احتفظنا لك بكارت تحويل التحدي — هيظهر زر استخدامه مع كارت جاي منك');
  } else if (e.k === 'next_challenge_proxy') {
    selectPlayer('اختار لاعب ينفذ التحدي الجاي بدالك', (target) => {
      S.nextChallengeOverride = { performerId: target.id, rewardToId: me.id };
      finishEffect(target.name + ' هينفذ التحدي الجاي، والنقاط ليك');
    });
  } else if (e.k === 'manual_penalty') {
    openManualPenalty(me, finishEffect);
  } else {
    finishEffect('التأثير ده محتاج مراجعة من تسجيل الحلقة؛ ما نفذناش نتيجة من عندنا.', 'bad');
  }
}

function openManualPenalty(player, finishEffect) {
  S.pendingPenaltyAction = (amount) => {
    addScore(player, -amount);
    finishEffect('اتخصم ' + amount + ' نقطة حسب اتفاق الجروب', 'bad');
  };
  el.penaltyInput.value = '';
  el.penaltyOverlay.classList.remove('hidden');
  window.setTimeout(() => el.penaltyInput.focus(), 80);
}

el.penaltyConfirm.addEventListener('click', () => {
  const amount = Math.floor(Number(el.penaltyInput.value));
  if (!Number.isFinite(amount) || amount < 1 || amount > 1000) {
    toast('اكتب خصم من 1 لـ 1000 نقطة', 'bad');
    el.penaltyInput.focus();
    return;
  }
  const applyPenalty = S.pendingPenaltyAction;
  S.pendingPenaltyAction = null;
  el.penaltyOverlay.classList.add('hidden');
  if (applyPenalty) applyPenalty(amount);
});

el.penaltyCancel.addEventListener('click', () => {
  S.pendingPenaltyAction = null;
  if (S.curCtx && S.curCtx.deck && S.curCtx.deck.key === 'luck') S.curCtx.effectBusy = false;
  el.doEffectBtn.disabled = false;
  el.penaltyOverlay.classList.add('hidden');
});
el.penaltyInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') el.penaltyConfirm.click();
});

function useStoredSkipCard() {
  const me = S.players[S.cur];
  if (!me || me.skipCards < 1 || S.phase !== 'card') return;
  me.skipCards -= 1;
  closeCardOverlay();
  toast('استخدمت كارت الإلغاء واتلغى الكارت الحالي', 'good');
  renderBanner();
  nextInQueue();
}

function useStoredProxy() {
  const me = S.players[S.cur];
  const ctx = S.curCtx;
  if (!me || !ctx || ctx.deck.key !== 'from' || me.proxyCards < 1 || ctx.performer !== me || S.phase !== 'card') return;
  stopTimerInterval();
  renderTimer();
  el.cardOverlay.classList.add('hidden');
  pickTarget('اختار لاعب ينفّذ التحدي بدل منك', me, (target) => {
    me.proxyCards--;
    ctx.performer = target;
    ctx.rewardTo = me;
    S.phase = 'card';
    el.cardOverlay.classList.remove('hidden');
    el.cardText.textContent = ctx.card.text + '\n\nالمنفّذ: ' + target.name + ' — النقاط ليك يا ' + me.name;
    const pts = Number.isFinite(ctx.card.pts) ? ctx.card.pts : null;
    el.cardPts.textContent = ctx.durationMode
      ? (pts === null ? 'تحدي مستمر حتى المراجعة' : '+' + pts + ' لـ ' + me.name + ' بعد انتهاء التحدي' + (ctx.card.defaultPts ? ' (قيمة افتراضية)' : ''))
      : (pts === null ? 'النقاط غير محددة بالمصدر' : '+' + pts + ' لـ ' + me.name + (ctx.card.defaultPts ? ' (قيمة افتراضية)' : ''));
    el.useProxyBtn.classList.add('hidden');
    renderBanner();
    toast(target.name + ' هينفّذ التحدي، والنقاط ليك', 'good');
  }, true);
}

function nextInQueue() {
  S.cardOpen = false;
  if (S.queue.length) processQueue();
  else finishTurn();
}

function skipCard() {
  closeCardOverlay();
  S.cardOpen = false;
  S.queue = [];
  toast('عدّينا من غير حاجة', '');
  finishTurn();
}

/* ---------- نهاية الدور / الفوز ---------- */
function finishTurn() {
  // الكروت الممتدة تُراجع بعد اكتمال الدور التالي، وقبل إعلان الفوز أو نقل الدور.
  if (showDueOngoingChallenge(true)) return;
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
    // استمر في تخطي الأدوار المسجلة كلها، حتى لو اللاعب عليه أكثر من تخطي.
    const maxChecks = S.players.reduce((sum, player) => sum + Math.max(0, player.skipTurns), 0) + S.players.length;
    for (let checked = 0; checked < maxChecks; checked++) {
      S.cur = (S.cur + 1) % S.players.length;
      if (S.cur === 0) { S.round++; renderRound(); }
      const next = S.players[S.cur];
      if (next.skipTurns > 0) {
        next.skipTurns--;
        toast(next.name + ' فوّت دوره بتأثير ابن المحظوظة', 'bad');
        continue;
      }
      break;
    }
    renderBanner();
  }
  resetStage();
}

function resetStage() {
  S.rolled = null;
  if (S.phase !== 'over') S.phase = 'idle';
  const current = S.players[S.cur];
  if (current) current.turnStarts = (Number(current.turnStarts) || 0) + 1;
  el.actionNote.classList.add('hidden');
  el.rollBtn.disabled = false;
  el.rollRow.classList.remove('hidden');
  renderRail();
  renderBanner();
  showDueOngoingChallenge();
}

function showWin(winner) {
  S.phase = 'over';
  el.winAvatar.src = winner.avatar;
  el.winName.textContent = winner.name;
  el.winScore.textContent = winner.score + ' نقطة — أول واحد يوصل ' + WIN_TARGET;
  el.standings.innerHTML = S.players.slice().sort((a, b) => b.score - a.score).map((p, i) =>
    '<li><span class="rank">' + (i + 1) + '.</span><img src="' + p.avatar + '" alt="">' +
    '<span>' + esc(p.name) + '</span><span class="st-score' + (p.score < 0 ? ' negative-score' : '') + '">' + p.score + '</span></li>'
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
  const colors = ['#FFC53D', '#4E9CEF', '#FF6B81', '#9B6BF2', '#58B95C', '#FFF8E9'];
  const parts = [];
  const mobile = window.matchMedia && window.matchMedia('(max-width: 600px)').matches;
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const particleCount = reducedMotion ? 0 : (mobile ? 72 : 150);
  for (let i = 0; i < particleCount; i++) {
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
  S.rollToken++;
  Dice.cancel();
  S.phase = 'setup';
  S.pendingPenaltyAction = null;
  el.penaltyOverlay.classList.add('hidden');
  S.queue = []; S.cardOpen = false; S.curCtx = null;
  S.pendingWrongAskRewards = []; S.nextChallengeOverride = null;
  S.pendingOngoingChallenges = []; S.pendingCommitmentId = null; S.reviewAtTurnEnd = false;
  closeCardOverlay();
  el.cardOverlay.classList.add('hidden');
  el.targetOverlay.classList.add('hidden');
  el.winOverlay.classList.add('hidden');
  stopConfetti();
  showScreen('setup');
  syncSetupUI();
});
el.skipCardBtn.addEventListener('click', skipCard);
el.skipStoredBtn.addEventListener('click', useStoredSkipCard);

el.againBtn.addEventListener('click', () => {
  el.winOverlay.classList.add('hidden');
  stopConfetti();
  S.gameId = uid();
  S.players.forEach((p) => { p.score = 0; p.lastGain = 0; p.lastGainGameId = null; p.skipTurns = 0; p.skipCards = 0; p.proxyCards = 0; p.halfNextAsk = false; p.answerAssist = false; p.wrongSelfAskReward = false; p.turnStarts = 0; });
  S.players[0].turnStarts = 1;
  S.pendingOngoingChallenges = []; S.pendingCommitmentId = null; S.reviewAtTurnEnd = false;
  S.cur = 0; S.round = 1; S.extra = 0;
  S.queue = []; S.curCtx = null; S.cardOpen = false; S.rolled = null;
  S.pendingWrongAskRewards = []; S.nextChallengeOverride = null;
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
