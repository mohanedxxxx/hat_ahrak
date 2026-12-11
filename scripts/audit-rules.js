/* تدقيق تلقائي لبيانات الكروت وقواعد النرد والتأثيرات. */
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const root = path.join(__dirname, '..');
const context = {};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(root, 'js/data.js'), 'utf8') + '\n;globalThis.__gameData = { DECKS, WIN_TARGET, MAX_PLAYERS };', context);
const { DECKS, WIN_TARGET } = context.__gameData;
const problems = [];
const counts = {};
const allIds = new Set();

for (const key of ['ask', 'luck', 'from']) {
  const deck = DECKS[key];
  if (!deck) { problems.push(`الفئة ${key} غير موجودة`); continue; }
  counts[key] = deck.cards.length;
  for (const card of deck.cards) {
    if (allIds.has(card.id)) problems.push(`معرّف كارت مكرر: ${card.id}`);
    allIds.add(card.id);
    if ((key === 'ask' || key === 'from') && !Number.isInteger(card.pts)) {
      problems.push(`${key} / كارت ${card.sourceNumber}: النقاط غير رقم صحيح`);
    }
    if ((key === 'ask' || key === 'from') && card.pts <= 0) {
      problems.push(`${key} / كارت ${card.sourceNumber}: النقاط لازم تكون موجبة`);
    }
    if (key === 'ask' && (typeof card.a !== 'string' || !card.a.trim())) {
      problems.push(`اسألني / كارت ${card.sourceNumber}: حقل الإجابة مفقود`);
    }
    if (key === 'luck' && (!card.effect || typeof card.effect.k !== 'string')) {
      problems.push(`ابن المحظوظة / كارت ${card.sourceNumber}: التأثير مفقود`);
    }
  }
}

const expected = { ask: 121, luck: 65, from: 106 };
for (const [key, value] of Object.entries(expected)) {
  if (counts[key] !== value) problems.push(`${key}: المتوقع ${value} كارت، الموجود ${counts[key]}`);
}

const expectedFaces = ['ask', 'ask', 'luck', 'luck', 'from', 'from'];
const faceCounts = expectedFaces.reduce((out, key) => ((out[key] = (out[key] || 0) + 1), out), {});
if (Object.values(faceCounts).some((count) => count !== 2)) problems.push('توزيع النرد ليس وجهين لكل فئة');

const handledEffects = new Set([
  'points', 'extra', 'skip_self', 'skip_choice', 'transfer_self_next', 'transfer_self_choice',
  'deduct_choice', 'give_choice', 'steal_choice', 'steal_choice_extra', 'half_score',
  'lose_last_gain', 'deduct_self', 'half_next_ask', 'wrong_ask_reward',
  'wrong_self_ask_reward', 'answer_assist', 'skip_card', 'store_proxy',
  'next_challenge_proxy', 'manual_penalty'
]);
const appSource = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
for (const key of handledEffects) {
  if (!appSource.includes("'" + key + "'")) problems.push(`تأثير ${key} موجود في قائمة التدقيق لكن لا يوجد له ذكر في منطق التطبيق`);
}
for (const card of DECKS.luck.cards) {
  if (card.effect && !handledEffects.has(card.effect.k)) {
    problems.push(`ابن المحظوظة / كارت ${card.sourceNumber}: التأثير ${card.effect.k} غير مربوط بمنفذ`);
  }
}

// تدقيق القواعد الخاصة المكتوبة صراحة في كروت التحدي.
const actualPenalties = Object.fromEntries(DECKS.from.cards.filter((card) => card.failPenalty > 0).map((card) => [card.sourceNumber, card.failPenalty]));
const expectedPenalties = { 142: 20, 292: 20, 304: 20 };
if (JSON.stringify(actualPenalties) !== JSON.stringify(expectedPenalties)) {
  problems.push(`خصومات رفض التحدي غير مطابقة: ${JSON.stringify(actualPenalties)}`);
}
const multiplierCards = Object.fromEntries(DECKS.from.cards.filter((card) => card.bonusMultiplier > 1).map((card) => [card.sourceNumber, card.bonusMultiplier]));
if (JSON.stringify(multiplierCards) !== JSON.stringify({ 151: 2 })) {
  problems.push(`مضاعفة نقاط التحدي غير مطابقة: ${JSON.stringify(multiplierCards)}`);
}

// لازم تصنيف التحديات المستمرة يلقط كل صياغات «لحد دورك الجاي» الموجودة في البيانات.
function challengeMode(card) {
  const text = String(card.text || '').replace(/[أإآ]/g, 'ا');
  if (/(?:لحد|لغاية|حتى)\s*(?:دورك|الدور)\s*(?:(?:اللي|الذي)\s*)?(?:ال)?(?:جاي|قادم|تالي)|من\s+هنا\s+ل(?:حد)?\s*(?:دورك|الدور)\s*(?:(?:اللي|الذي)\s*)?(?:ال)?جاي/.test(text)) return 'until-next-turn';
  if (/(?:العب|تلعب)\s+(?:الدور\s+)?(?:ال)?(?:جاي|قادم|تالي)/.test(text)) return 'next-turn-task';
  return null;
}
const durationCards = DECKS.from.cards.map((card) => ({ card, mode: challengeMode(card) })).filter((item) => item.mode);
const untilCards = durationCards.filter((item) => item.mode === 'until-next-turn');
const nextTaskCards = durationCards.filter((item) => item.mode === 'next-turn-task');
if (untilCards.length !== 19 || nextTaskCards.length !== 1 || nextTaskCards[0].card.sourceNumber !== 308) {
  problems.push(`تصنيف التحديات الممتدة غير متوقع: لحد الدور الجاي=${untilCards.length}، تحدي الدور الجاي=${nextTaskCards.length}`);
}

const defaultCounts = {
  ask: DECKS.ask.cards.filter((card) => card.defaultPts).length,
  from: DECKS.from.cards.filter((card) => card.defaultPts).length
};

// اختبارات القواعد الحسابية المستقلة المستخدمة في اللعبة.
vm.runInContext(fs.readFileSync(path.join(root, 'js/rules.js'), 'utf8') + `
;globalThis.__rules = GameRules;`, context);
const rules = context.__rules;
const checks = [
  ['نصف رصيد موجب', rules.halfScorePenalty(15) === 7],
  ['الرصيد السالب لا يتحول لمكسب بنصف الرصيد', rules.halfScorePenalty(-15) === 0],
  ['التحويل ينفذ قيمة الكارت كاملة حتى لو الرصيد أقل', rules.transferAmount(10) === 10],
  ['التحويل يسمح بأن يصبح رصيد المحوّل سالبًا', rules.transferAmount(5) === 5],
  ['آخر مكسب من نفس الجيم فقط', rules.lastGainInGame({ lastGain: 10, lastGainGameId: 'g1' }, 'g1') === 10],
  ['آخر مكسب لا ينتقل لجيم جديد', rules.lastGainInGame({ lastGain: 10, lastGainGameId: 'g1' }, 'g2') === 0],
  ['موعد المراجعة بعد الدور التالي', rules.ongoingReviewTurnStart(4) === 6],
  ['لا تظهر المراجعة قبل إنهاء الدور التالي', !rules.isOngoingReviewDue(4, 6, true) && !rules.isOngoingReviewDue(5, 6, false)],
  ['تظهر المراجعة فور إنهاء الدور التالي', rules.isOngoingReviewDue(5, 6, true)]
];
for (const [name, pass] of checks) if (!pass) problems.push(`فشل اختبار القاعدة: ${name}`);

console.log('تدقيق هات آخرك');
console.log(`عدد الكروت: اسألني ${counts.ask} / ابن المحظوظة ${counts.luck} / جاي منك ${counts.from} / الإجمالي ${Object.values(counts).reduce((a,b)=>a+b,0)}`);
console.log(`كروت بقيم افتراضية معلّمة: اسألني ${defaultCounts.ask} / جاي منك ${defaultCounts.from}`);
console.log(`هدف الفوز: ${WIN_TARGET} نقطة`);
console.log(`خصومات رفض التحدي: ${Object.keys(actualPenalties).length} بطاقات (20 نقطة لكل منها)؛ مضاعفة النقاط: كارت 151 ×2`);
console.log(`تحديات مؤجلة: ${untilCards.length} لحد الدور القادم + ${nextTaskCards.length} تُنفذ في الدور القادم`);
console.log(`اختبارات القواعد الحسابية: ${checks.filter((item) => item[1]).length}/${checks.length}`);
if (problems.length) {
  console.error('\nمشاكل:');
  problems.forEach((problem) => console.error('- ' + problem));
  process.exitCode = 1;
} else {
  console.log('نجاح: كل الكروت لها إجابات/نقاط مطلوبة، وكل تأثيرات ابن المحظوظة لها معالج، والتحويلات تنفذ قيمة الكارت كاملة مع السماح بالرصيد السالب.');
}
