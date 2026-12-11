/* ===== هات آخرك — محرك النرد الواحد =====
   6 أوجه متساوية: نوع واحد على وجهين لكل فئة من الفئات الثلاث.
*/
const Dice = (() => {
  const FACES = [
    DECKS.ask.faceA, DECKS.ask.faceB,
    DECKS.luck.faceA, DECKS.luck.faceB,
    DECKS.from.faceA, DECKS.from.faceB
  ];
  const DECK_OF = ['ask', 'ask', 'luck', 'luck', 'from', 'from'];
  const ROT = [[0, 0], [0, 180], [0, -90], [0, 90], [-90, 0], [90, 0]];
  let zone = null;
  let die = null;
  let rolling = false;
  let rollRun = 0;
  let rollTimers = [];

  function clearRollTimers() {
    rollTimers.forEach((timer) => clearTimeout(timer));
    rollTimers = [];
  }

  function faceHTML(f) {
    return '<span class="f-glyph">' + (ICONS[f.icon] || '') + '</span>' +
      '<span class="f-label">' + f.label + '</span>';
  }

  function build(el) {
    cancel();
    zone = el;
    zone.innerHTML = '';
    die = document.createElement('div');
    die.className = 'die';
    die._rx = 0;
    die._ry = 0;
    let html = '<div class="die-shadow"></div><div class="die-persp"><div class="cube">';
    for (let f = 0; f < 6; f++) {
      html += '<div class="face f' + f + ' c-' + DECK_OF[f] + (f % 2 ? '-alt' : '') + '">' + faceHTML(FACES[f]) + '</div>';
    }
    html += '</div></div>';
    die.innerHTML = html;
    zone.appendChild(die);
  }

  function nextAngle(cur, base) {
    const curMod = ((cur % 360) + 360) % 360;
    const baseMod = ((base % 360) + 360) % 360;
    let delta = baseMod - curMod;
    if (delta < 0) delta += 360;
    return cur + 720 + delta;
  }

  function roll(done) {
    if (rolling || !die) return;
    rolling = true;
    const run = ++rollRun;
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fi = Math.floor(Math.random() * 6);
    const base = ROT[fi];
    die._rx = nextAngle(die._rx, base[0]);
    die._ry = nextAngle(die._ry, base[1]);
    const cube = die.querySelector('.cube');
    cube.style.transitionDuration = reduced ? '0.2s' : '0.82s';
    cube.style.transform = 'rotateX(' + die._rx + 'deg) rotateY(' + die._ry + 'deg)';
    die.classList.add('rolling');
    die.classList.remove('landed');
    const schedule = (fn, delay) => {
      const timer = setTimeout(() => {
        rollTimers = rollTimers.filter((item) => item !== timer);
        if (run === rollRun) fn();
      }, delay);
      rollTimers.push(timer);
    };
    const t0 = reduced ? 50 : 210;
    schedule(() => SFX.clack(), t0);
    if (!reduced) schedule(() => SFX.clack(), t0 + 240);
    schedule(() => {
      die.classList.remove('rolling');
      die.classList.add('landed');
      schedule(() => die && die.classList.remove('landed'), 350);
      rolling = false;
      done(FACES[fi], DECK_OF[fi]);
    }, reduced ? 320 : 1020);
  }

  function cancel() {
    rollRun++;
    clearRollTimers();
    rolling = false;
    if (die) {
      die.classList.remove('rolling', 'landed');
      const cube = die.querySelector('.cube');
      if (cube) cube.style.transitionDuration = '';
    }
  }

  return { build, roll, cancel };
})();
