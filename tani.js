/* Geçici tanı aracı. Kaldırmak için index.html'deki tani.js satırını sil. */
(function () {
  var cv = document.getElementById('cv'), stats = {}, tool = null, down = false, t0 = 0, lastFrame = 0, long = [];
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function bucket() { return stats[tool] || (stats[tool] = { delay: [], work: [], frame: [], pts: 0, events: 0, ms: 0, strokes: 0 }); }

  addEventListener('pointerdown', function (e) {
    if (e.pointerType !== 'pen' || e.target !== cv) return;
    tool = document.querySelector('[data-t].on').dataset.t;
    down = true; lastFrame = 0; bucket().strokes++; bucket().start = performance.now();
  }, true);
  // pencere (yakalama) -> uygulama -> belge: aradaki süre uygulamanın işlem süresi
  addEventListener('pointermove', function (e) {
    if (!down || e.pointerType !== 'pen') return;
    t0 = performance.now();
    var b = bucket(); b.events++; b.delay.push(t0 - e.timeStamp);
    b.pts += e.getCoalescedEvents ? e.getCoalescedEvents().length || 1 : 1;
  }, true);
  document.addEventListener('pointermove', function (e) {
    if (down && e.pointerType === 'pen') bucket().work.push(performance.now() - t0);
  });
  ['pointerup', 'pointercancel'].forEach(function (n) {
    addEventListener(n, function (e) {
      if (!down || e.pointerType !== 'pen') return;
      down = false; bucket().ms += performance.now() - bucket().start;
    }, true);
  });
  (function loop(t) {
    if (down && lastFrame && t) bucket().frame.push(t - lastFrame);
    lastFrame = t; requestAnimationFrame(loop);
  })();
  try {
    new PerformanceObserver(function (l) { l.getEntries().forEach(function (x) { long.push(x.duration); }); }).observe({ entryTypes: ['longtask'] });
  } catch (e) {}

  var keys = {}, seq = [], prev = '';
  ['pointerover', 'pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'contextmenu', 'auxclick', 'pointerleave', 'touchstart', 'touchend', 'touchcancel', 'mousedown', 'mouseup'].forEach(function (n) {
    addEventListener(n, function (e) {
      var touch = e.changedTouches && e.changedTouches[0];
      var k = touch ? n + ' tür=' + (touch.touchType || '?') + ' güç=' + (touch.force > 0 ? 'var' : 'yok')
        : n + ' ' + (e.pointerType || '') + ' button=' + e.button + ' buttons=' + e.buttons + (e.pressure > 0 ? ' temas' : ' hava');
      keys[k] = (keys[k] || 0) + 1;
      if (k !== prev) { prev = k; seq.push((e.timeStamp / 1000).toFixed(2) + ' sn ' + k); if (seq.length > 60) seq.shift(); }
    }, true);
  });
  function sum(a) {
    if (!a.length) return '-';
    var s = a.slice().sort(function (x, y) { return x - y; });
    function q(p) { return s[Math.floor((s.length - 1) * p)].toFixed(1); }
    return 'orta ' + q(.5) + ' / %95 ' + q(.95) + ' / en çok ' + q(1) + ' ms';
  }
  function report() {
    var out = ['DRIPPY TANI sürüm 23', navigator.userAgent,
      'ekran ' + screen.width + 'x' + screen.height + ' dpr ' + devicePixelRatio + ' tuval ' + cv.width,
      'düşük gecikme: ' + 'kapalı',
      'uzun takılma (>50 ms): ' + long.length + ' adet, ' + sum(long)];
    Object.keys(stats).forEach(function (k) {
      var b = stats[k], sec = b.ms / 1000 || 1;
      out.push('', '[' + k + '] çizgi ' + b.strokes + ', süre ' + sec.toFixed(1) + ' sn',
        'olay/sn ' + Math.round(b.events / sec) + ', nokta/sn ' + Math.round(b.pts / sec),
        'giriş gecikmesi: ' + sum(b.delay), 'işlem süresi: ' + sum(b.work), 'kare aralığı: ' + sum(b.frame));
    });
    out.push('', '[kalem tuşu]');
    Object.keys(keys).forEach(function (k) { out.push(k + ' x' + keys[k]); });
    out.push('', '[tuş sırası, son 60 değişim]');
    return out.concat(seq).join('\n');
  }

  var ui = document.createElement('div');
  ui.style.cssText = 'position:absolute;top:24px;left:50%;transform:translateX(-50%);z-index:5;text-align:center;font:13px system-ui';
  ui.innerHTML = '<button>Rapor</button> <button></button> <button>Sıfırla</button><br><textarea readonly style="display:none;width:80vw;max-width:520px;height:50vh;margin-top:6px"></textarea>';
  document.getElementById('stage').appendChild(ui);
  // Rapor gizli durur; ekrana parmakla iki kez dokununca açılır/kapanır
  ui.hidden = true;
  var tap = null;
  document.getElementById('cv').addEventListener('pointerdown', function (e) {
    if (e.pointerType !== 'touch' || !e.isPrimary) return;
    if (tap && e.timeStamp - tap.timeStamp < 350 && Math.hypot(e.clientX - tap.clientX, e.clientY - tap.clientY) < 50) { ui.hidden = !ui.hidden; tap = null; }
    else tap = e;
  });
  var b = ui.querySelectorAll('button'), box = ui.querySelector('textarea');
  b[1].textContent = 'Düşük gecikme: ' + (get('dd-ld') === '1' ? 'açık' : 'kapalı');
  b[1].style.display = 'none';
  b[0].onclick = function () {
    if (box.style.display !== 'none') { box.style.display = 'none'; return; }
    box.value = report(); box.style.display = 'inline-block'; box.select();
    if (navigator.clipboard) navigator.clipboard.writeText(box.value).then(function () { b[0].textContent = 'Kopyalandı'; }, function () {});
  };
  b[1].onclick = function () {   // 3 sn'lik otomatik kayıt beklenmeden yenilenmesin
    try { localStorage.setItem('dd-ld', get('dd-ld') === '1' ? '0' : '1'); } catch (e) {}
    b[1].textContent = 'Yenileniyor…'; setTimeout(function () { location.reload(); }, 3500);
  };
  b[2].onclick = function () { stats = {}; long = []; keys = {}; seq = []; prev = ''; box.style.display = 'none'; b[0].textContent = 'Rapor'; };
})();
