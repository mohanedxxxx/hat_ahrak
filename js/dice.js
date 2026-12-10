/* ===== حط إحراك — محرك النرد الثلاثي =====
   3 نردات مكعبات CSS 3D حقيقية الشكل — كل نرد مخصص لفئة ولله وجهين
   بتلف لفة كاملة وبتقف على وجه عشوائي 50/50 */

const Dice = (() => {
  const DICE_DEFS = [DECKS.ask, DECKS.luck, DECKS.from];
  /* اتجاه المكعب اللي بيخلي كل وجه (f0..f5) يظهر لأمام */
  const ROT = [[0, 0], [0, 180], [0, -90], [0, 90], [-90, 0], [90, 0]];
  let zone = null;
  let rolling = false;

  function faceHTML(f) {
    return '<span class="f-glyph">' + (ICONS[f.icon] || '') + '</span>' +
      '<span class="f-label">' + f.label + '</span>' +
      '<span class="f-sub">' + f.sub + '</span>';
  }

  function makeDie(def) {
    const die = document.createElement('div');
    die.className = 'die t-' + def.key;
    die._rx = 0;
    die._ry = 0;
    let html = '<div class="die-shadow"></div><div class="die-persp"><div class="cube">';
    for (let f = 0; f < 6; f++) {
      /* الأوجه الزوجية = الوجه الأول، الفردية = الوجه التاني (توزيع عادل على المكعب) */
      const src = (f % 2 === 0) ? def.faceA : def.faceB;
      html += '<div class="face f' + f + (f % 2 ? ' alt' : '') + '">' + faceHTML(src) + '</div>';
    }
    html += '</div></div>';
    die.innerHTML = html;
    return die;
  }

  function build(el) {
    zone = el;
    zone.innerHTML = '';
    DICE_DEFS.forEach((d) => zone.appendChild(makeDie(d)));
  }

  /* زاوية جديدة: لفتين كاملين على الأقل + الوصول بالظبط لاتجاه الوجه المطلوب */
  function nextAngle(cur, base) {
    const curMod = ((cur % 360) + 360) % 360;
    const baseMod = ((base % 360) + 360) % 360;
    let delta = baseMod - curMod;
    if (delta < 0) delta += 360;
    return cur + 720 + delta;
  }

  function roll(done) {
    if (rolling || !zone) return;
    rolling = true;
    const dice = Array.from(zone.querySelectorAll('.die'));
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const results = [];

    dice.forEach((die, i) => {
      const def = DICE_DEFS[i];
      const fi = Math.random() < 0.5 ? 0 : 1;              /* الوجه المنطقي: أ أو ب */
      const phys = fi + 2 * Math.floor(Math.random() * 3); /* وجه فيزيائي بنفس النوع */
      const base = ROT[phys];
      die._rx = nextAngle(die._rx, base[0]);
      die._ry = nextAngle(die._ry, base[1]);

      const cube = die.querySelector('.cube');
      cube.style.transitionDuration = reduced ? '0.4s' : '1.5s';
      cube.style.transform = 'rotateX(' + die._rx + 'deg) rotateY(' + die._ry + 'deg)';
      die.classList.add('rolling');

      /* صوت طرقة مع ارتدادات النرد */
      const t0 = reduced ? 120 : 480;
      setTimeout(() => SFX.clack(), t0 + i * 90);
      setTimeout(() => SFX.clack(), t0 + 430 + i * 90);

      results[i] = fi === 0 ? def.faceA : def.faceB;
    });

    setTimeout(() => {
      dice.forEach((d) => d.classList.remove('rolling'));
      rolling = false;
      done(results);
    }, reduced ? 700 : 1850);
  }

  return { build, roll };
})();
