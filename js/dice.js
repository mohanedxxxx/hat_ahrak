/* حط إحراك — النرد: مكعب 3D واحد حقيقي بيلف ويقف على وجهين من نوعين مختلفين للاختيار.
   الخوارزمية: كل نوع كروت على وجوه متقابلة (أمام/خلف، يمين/شمال، فوق/تحت) —
   فأي وجهين متجاورين ظاهرين بعد الوقوف = نوعين مختلفين أكيد.
   وضعية الوقوف لكل زوج متجاور بتتحسب ببحث شبكي على زوايا الدوران عشان الاتنين يظهروا واضحين. */
window.Dice = (function () {
  'use strict';
  var FACES = window.GAME.FACES;

  // قاعدة كل وجه على المكعب: أمام، يمين، خلف، شمال، فوق، تحت
  var SLOTS = [
    { tf: 'rotateY(0deg)' },
    { tf: 'rotateY(90deg)' },
    { tf: 'rotateY(180deg)' },
    { tf: 'rotateY(-90deg)' },
    { tf: 'rotateX(90deg)' },
    { tf: 'rotateX(-90deg)' }
  ];

  // متجه اتجاه كل وجه في وضعية القاعدة (نفس ترتيب SLOTS)
  var NORMALS = [
    [0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0], [0, -1, 0], [0, 1, 0]
  ];

  // بتطبق transform: rotateX(rx) rotateY(ry) على متجه الاتجاه (rotateY الأول بعدين rotateX)
  function rot(n, rx, ry) {
    var a = rx * Math.PI / 180, b = ry * Math.PI / 180;
    var x = n[0] * Math.cos(b) + n[2] * Math.sin(b);
    var y = n[1];
    var z = -n[0] * Math.sin(b) + n[2] * Math.cos(b);
    return [x, y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
  }

  // جدول وضعيات الوقوف: لكل زوج متجاور مرتّب (أ، ب) أحسن زاوية بتخلي الوجوه الاثنين قدام والباقي في الضهر
  var POSES = null;
  function buildPoses() {
    POSES = [];
    for (var i = 0; i < 6; i++) {
      for (var j = 0; j < 6; j++) {
        if (i === j) continue;
        var ni = NORMALS[i], nj = NORMALS[j];
        if (ni[0] * nj[0] + ni[1] * nj[1] + ni[2] * nj[2] !== 0) continue; // لازم متجاورين
        var best = null;
        for (var rx = 0; rx < 360; rx += 15) {
          for (var ry = 0; ry < 360; ry += 15) {
            var zi = rot(ni, rx, ry)[2], zj = rot(nj, rx, ry)[2];
            var other = 0;
            for (var k = 0; k < 6; k++) {
              if (k === i || k === j) continue;
              other = Math.max(other, rot(NORMALS[k], rx, ry)[2]);
            }
            var score = Math.min(zi, zj) - 0.35 * Math.max(0, other);
            if (!best || score > best.score) best = { rx: rx, ry: ry, score: score };
          }
        }
        POSES.push({ i: i, j: j, rx: best.rx, ry: best.ry });
      }
    }
  }

  var cube = null, scene = null, built = false, rolling = false, lastTf = '';

  function build(zone) {
    if (!zone) return;
    if (!POSES) buildPoses();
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

  // لف النرد لحد ما يقف على زوج وجوه متجاورين — بيرجع Promise بالوجهين المختارين
  function roll() {
    return new Promise(function (resolve) {
      if (!built || !cube || rolling) { resolve(null); return; }
      var pose = POSES[Math.floor(Math.random() * POSES.length)];

      var spinsX = 360 * (2 + Math.floor(Math.random() * 2));
      var spinsY = 360 * (2 + Math.floor(Math.random() * 2));
      var tf = 'rotateX(' + (pose.rx + spinsX) + 'deg) rotateY(' + (pose.ry + spinsY) + 'deg)';

      // لو نفس التحويل السابق بالظبط، زوّد لفة كمان عشان النرد يتحرك فعلاً
      if (tf === lastTf) tf = 'rotateX(' + (pose.rx + spinsX + 360) + 'deg) rotateY(' + (pose.ry + spinsY + 360) + 'deg)';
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
        resolve({ a: FACES[pose.i], b: FACES[pose.j] });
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
