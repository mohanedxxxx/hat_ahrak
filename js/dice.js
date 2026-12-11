/* حط إحراك — النرد: مكعب 3D واحد حقيقي بيتلف وبيقف على وجهين ظاهرين للاختيار */
window.Dice = (function () {
  'use strict';
  var FACES = window.GAME.FACES;

  // ترتيب الوجوه على المكعب: أمام، يمين، خلف، شمال، فوق، تحت
  // show = زاوية المكعب النهائية اللي بتخلي الوجه ده قصاد اللاعب
  var SLOTS = [
    { tf: 'rotateY(0deg)',      show: [0, 0] },
    { tf: 'rotateY(90deg)',     show: [0, -90] },
    { tf: 'rotateY(180deg)',    show: [0, 180] },
    { tf: 'rotateY(-90deg)',    show: [0, 90] },
    { tf: 'rotateX(90deg)',     show: [-90, 0] },
    { tf: 'rotateX(-90deg)',    show: [90, 0] }
  ];

  var cube = null, scene = null, built = false, rolling = false, lastTf = '';

  function build(zone) {
    if (!zone) return;
    scene = document.createElement('div');
    scene.className = 'dice-scene';

    cube = document.createElement('div');
    cube.className = 'cube';

    FACES.forEach(function (f, i) {
      var face = document.createElement('div');
      face.className = 'cube-face ' + f.cls;
      face.style.transform = SLOTS[i].tf + ' translateZ(var(--dz))';
      face.innerHTML =
        '<span class="cf-glyph">' + f.glyph + '</span>' +
        '<span class="cf-name">' + f.name + '</span>';
      cube.appendChild(face);
    });

    var shadow = document.createElement('div');
    shadow.className = 'dice-shadow';

    scene.appendChild(cube);
    scene.appendChild(shadow);
    zone.innerHTML = '';
    zone.appendChild(scene);

    // وضع الاستعداد: ميلة خفيفة شكلها حقيقي
    cube.style.transform = 'rotateX(-24deg) rotateY(38deg)';
    lastTf = cube.style.transform;
    built = true; rolling = false;
  }

  // لف النرد لحد ما يقف على وجه معين — بيرجع Promise يخلص مع الوقوف
  // بنمرر وجوه النرد نفسها (مرجع من GAME.FACES) فأي نظام أوجه جديد يشتغل من غير تعديل
  function roll(face) {
    return new Promise(function (resolve) {
      if (!built || !cube || rolling) { resolve(); return; }
      var idx = FACES.indexOf(face);
      if (idx < 0) { resolve(); return; }

      var s = SLOTS[idx].show;
      var spinsX = 360 * (2 + Math.floor(Math.random() * 2));
      var spinsY = 360 * (2 + Math.floor(Math.random() * 2));
      var tf = 'rotateX(' + (s[0] + spinsX) + 'deg) rotateY(' + (s[1] + spinsY) + 'deg)';

      // لو نفس التحويل السابق بالظبط، زوّد لفة كمان عشان النرد يتحرك فعلاً
      if (tf === lastTf) tf = 'rotateX(' + (s[0] + spinsX + 360) + 'deg) rotateY(' + (s[1] + spinsY + 360) + 'deg)';
      lastTf = tf;

      rolling = true;
      scene.classList.add('is-rolling');
      cube.style.transform = tf;

      var done = false;
      function finish() {
        if (done) return;
        done = true;
        rolling = false;
        scene.classList.remove('is-rolling');
        resolve();
      }
      cube.addEventListener('transitionend', function h(e) {
        if (e.propertyName !== 'transform') return;
        cube.removeEventListener('transitionend', h);
        finish();
      });
      setTimeout(finish, 2200); // أمان لو transitionend موصلش
    });
  }

  return { build: build, roll: roll };
})();
