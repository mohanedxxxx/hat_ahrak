/* ===== حط إحراك — بيانات اللعبة =====
   كل الكروت هنا. عايز تبدّل الكروت بكروتك الحقيقية؟ عدّل المصفوفات تحت.
   ملاحظة: مفيش أي كارت بيضاعف النقاط، ومفيش كروت طرش خالص. */

const AVATARS = [
  'assets/avatars/a1.svg',
  'assets/avatars/a2.svg',
  'assets/avatars/a3.svg',
  'assets/avatars/a4.svg',
  'assets/avatars/a5.svg',
  'assets/avatars/a6.svg',
  'assets/avatars/a7.svg',
  'assets/avatars/a8.svg',
  'assets/avatars/a9.svg',
  'assets/avatars/a10.svg',
  'assets/avatars/a11.svg',
  'assets/avatars/a12.svg'
];

const WIN_TARGET = 100;   // الفوز عند الوصول لـ 100 نقطة
const GROUP_GIFT = 6;     // نقاط "حظ للجروب"
const MAX_PLAYERS = 10;

/* أيقونات SVG جاهزة (من غير مكتبات خارجية) */
const ICONS = {
  q: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.4-3 4"/><path d="M12 17.5h.01"/></svg>',
  qo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z"/><path d="M3 21v-1a6 6 0 0 1 6-6h4"/><path d="M18 7.5v2"/><path d="M18 12.5h.01"/><path d="M16.4 4.8a2.4 2.4 0 0 1 3.2 2.2"/></svg>',
  clover: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.2 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8z"/></svg>',
  group: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/></svg>',
  self: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21v-1a7 7 0 0 1 16 0v1"/></svg>',
  card: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="13" height="16" rx="2.5"/><path d="M8 3h10a2 2 0 0 1 2 2v12"/></svg>'
};

/* ===== الفئات الثلاثة — كل نوع ليه وجهين ===== */
const DECKS = {
  ask: {
    key: 'ask', name: 'اسئلني', accent: '#2dd4bf', artIcon: 'q',
    faceA: { key: 'ask_me',    label: 'اسئلني',   sub: 'انت اللي بتجاوب', icon: 'q' },
    faceB: { key: 'ask_other', label: 'اسئل حد',  sub: 'اختار حد يجاوب',  icon: 'qo' },
    cards: [
      { id: 'q1',  pts: 12, q: 'إيه عاصمة تركيا؟', a: 'أنكرة — مش إستنبول زي ما كتير بيفتكروا!' },
      { id: 'q2',  pts: 10, q: 'كام قارة في الدنيا؟', a: '7 قارات: أفريقيا، آسيا، أوروبا، أمريكا الشمالية، أمريكا الجنوبية، أستراليا وأنتاركتيكا.' },
      { id: 'q3',  pts: 10, q: 'إيه أطول نهر في أفريقيا؟', a: 'النيل.' },
      { id: 'q4',  pts: 12, q: 'مين كسب كأس العالم 2022؟', a: 'الأرجنتين — في نهائي ضد فرنسا.' },
      { id: 'q5',  pts: 10, q: 'إيه أكبر كوكب في المجموعة الشمسية؟', a: 'المشتري.' },
      { id: 'q6',  pts: 15, q: 'مين من الحيوانات دي عنده تلت قلوب: القط، الأخطبوط، الكنغر؟', a: 'الأخطبوط — وكمان دمه أزرق!' },
      { id: 'q7',  pts: 16, q: 'مين أول مصري ياخد نوبل في الآداب؟', a: 'نجيب محفوظ — سنة 1988.' },
      { id: 'q8',  pts: 10, q: 'إيه أسرع حيوان بري في العالم؟', a: 'الفهد (الشيتا) — بيوصل حوالي 110 كم/ساعة.' },
      { id: 'q9',  pts: 8,  q: 'كام دقيقة في الساعة والنص؟', a: '90 دقيقة.' },
      { id: 'q10', pts: 18, q: 'إيه أقدم جامعة في العالم لسه بتدرس لحد النهارده؟', a: 'جامعة القرويين في فاس، المغرب — اتأسست سنة 859.' },
      { id: 'q11', pts: 12, q: 'مين اللي طوّر المصباح الكهربي التجاري؟', a: 'توماس إديسون.' },
      { id: 'q12', pts: 10, q: 'إيه أكبر محيط في العالم؟', a: 'المحيط الهادي — أكبر من كل اليابسة تقريبًا.' },
      { id: 'q13', pts: 8,  q: 'كام لاعب من كل فريق في كورة القدم جوه الملعب؟', a: '11 لاعب.' },
      { id: 'q14', pts: 10, q: 'إيه عاصمة اليابان؟', a: 'طوكيو.' }
    ]
  },
  luck: {
    key: 'luck', name: 'ابن المحظوظة', accent: '#f2b95c', artIcon: 'clover',
    faceA: { key: 'luck_me',  label: 'حظ ليك',    sub: 'كارت لفائدتك',  icon: 'clover' },
    faceB: { key: 'luck_all', label: 'حظ للجروب', sub: 'الكل ياخد 6',   icon: 'group' },
    cards: [
      { id: 'l1',  badge: '+15 نقطة',    text: 'حظك عالي النهارده: خد 15 نقطة على طول.', effect: { k: 'points', v: 15 } },
      { id: 'l2',  badge: '+10 نقاط',    text: 'ابن المحظوظة الحقيقي! بلاش سؤال — خد 10 نقاط وعدّي.', effect: { k: 'points', v: 10 } },
      { id: 'l3',  badge: 'دور إضافي',   text: 'دور إضافي: العب دور تاني فورًا بعد الدور ده.', effect: { k: 'extra', v: 1 } },
      { id: 'l4',  badge: '3 أدور ورا بعض', text: 'الأدور التلاتة! بعد الدور ده هتكمّل دورين كمان ورا بعض.', effect: { k: 'extra', v: 2 } },
      { id: 'l5',  badge: '+20 نقطة',    text: 'أندر كارت في اللعبة: خد 20 نقطة.', effect: { k: 'points', v: 20 } },
      { id: 'l6',  badge: 'اسحب 10',     text: 'شيل 10 نقاط من أي لاعب وتحطها عندك.', effect: { k: 'steal', v: 10 } },
      { id: 'l7',  badge: 'اهدى 10',     text: 'هدية من الحظ: اختار حد ياخد 10 نقاط معاك.', effect: { k: 'give', v: 10 } },
      { id: 'l8',  badge: '+9 نقاط',     text: 'الجروب بيصقفلك: خد 9 نقاط.', effect: { k: 'points', v: 9 } },
      { id: 'l9',  badge: '+8 نقاط',     text: 'اللحظة الحلوة: خد 8 نقاط وقول لحد إنه شكله مبسوط.', effect: { k: 'points', v: 8 } },
      { id: 'l10', badge: '0 نقاط',      text: 'حظ رمادي: مفيش نقاط النهارده... عدّي وخلاص.', effect: { k: 'points', v: 0 } },
      { id: 'l11', badge: '+12 نقطة',    text: 'البنك فتحلك باباه: خد 12 نقطة.', effect: { k: 'points', v: 12 } },
      { id: 'l12', badge: 'دور إضافي',   text: 'خد دور تاني... بس قول نكتة تضحك الجروب الأول.', effect: { k: 'extra', v: 1 } }
    ]
  },
  from: {
    key: 'from', name: 'جاي منك', accent: '#fb7185', artIcon: 'arrow',
    faceA: { key: 'from_target', label: 'جاي منك',  sub: 'اختار حد يوفّى', icon: 'arrow' },
    faceB: { key: 'from_self',   label: 'عليك انت', sub: 'التحدي عليك',    icon: 'self' },
    cards: [
      { id: 'f1',  pts: 15, failTo: 5,  text: 'اللاعب اللي عليك يقلّد صوتك ويقول جملة بتقولها دايمًا — الجروب يحكم.' },
      { id: 'f2',  pts: 10,             text: 'اللاعب اللي عليك يحكي أطرف موقف حصله في 30 ثانية.' },
      { id: 'f3',  pts: 12, failTo: 5,  text: 'اللاعب اللي عليك يقول 7 أفلام مصرية في 30 ثانية من غير ما يسمح نفسه يوقف.' },
      { id: 'f4',  pts: 15,             text: 'اللاعب اللي عليك يغني مقطع من أغنية بيحبها بصوت عالي.' },
      { id: 'f5',  pts: 8,              text: 'اللاعب اللي عليك يقول 3 صفات حلوة عن الفارس قدام الكل.' },
      { id: 'f6',  pts: 10, failTo: 5,  text: 'اللاعب اللي عليك يعد من 10 لـ 1 بالعكس في 5 ثواني من غير غلطة.' },
      { id: 'f7',  pts: 12,             text: 'اللاعب اللي عليك يحكي أغرب أكلة جربها في حياته.' },
      { id: 'f8',  pts: 10, failTo: 5,  text: 'اللاعب اللي علييكم يقول معنى كلمة "دوشة" بالعامية في 5 ثواني.' },
      { id: 'f9',  pts: 10,             text: 'اللاعب اللي عليك يقول أغرب عادة عند عيلته.' },
      { id: 'f10', pts: 15,             text: 'اللاعب اللي عليك يمثّل مشهد بيهرب من شرطي ويمسكه ضحك — الجروب يحكم.' },
      { id: 'f11', pts: 12,             text: 'اللاعب اللي عليك يغني مقطع من أغنية شعبية.' },
      { id: 'f12', pts: 10,             text: 'اللاعب اللي عليك يحكيلكم أخطر حاجة عملها ومرّحتش.' }
    ]
  }
};
