/* SanFlorence · hero.js: the gallery of app covers and the headline.
   The covers stand side by side round a ring, seen from outside: the one in front
   faces the visitor and those beside it turn away out of sight. The ring turns slowly
   on its own, rests under a mouse, can be dragged or swiped with momentum, and
   stepped with the arrows or the dots. Each cover is a window: its picture moves a little slower than its
   frame, and the cover under the mouse leans toward it.
   The headline leans toward a mouse, and its letters lift as the pointer passes.
   Behind it a grid recedes like a tunnel and moves slowly toward the visitor. */
(function () {
  'use strict';
  var hero = document.querySelector('.hero');
  var stage = hero && hero.querySelector('[data-stage]');
  if (!stage) return;

  var view = stage.querySelector('.stage__view');
  var ring = stage.querySelector('[data-ring]');
  var pauseBtn = stage.querySelector('.stage__pause');
  var lights = stage.querySelectorAll('.stage__light span');
  var dots = stage.querySelectorAll('.stage__dot');
  var cards = ring.children;
  var arts = Array.prototype.map.call(cards, function (c) { return c.querySelector('.cover__art'); });
  var N = cards.length;
  var STEP = 360 / N;                          // `angle` is counted in these: one STEP is one cover
  var APPS = parseInt(stage.getAttribute('data-apps'), 10) || 1;
  var PERIOD = STEP * APPS;                    // between two covers of the same app
  var CRUISE = STEP / 4;                       // angle a second: one cover every four seconds
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = !reduced && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  var angle = reduced ? 0 : STEP * 1.5;        // starts a little turned, then settles into its turn
  var push = reduced ? 0 : -STEP * 4.6;        // momentum, in angle a second
  var drift = 0;                               // current turning speed, eased
  var goal = null;                             // the cover an arrow, a dot or the keyboard asked for
  var restUntil = 0, restTimer = 0;            // after a visitor moves the gallery it rests a while
  var paused = reduced, hovering = false, held = false, dragging = false, onScreen = true;
  var raf = 0, last = 0, current = '';
  var skew = 0;                                // only the test hook moves this: time it has stepped through (ms)
  function clock() { return performance.now() + skew; }

  /* ---- The ring. Its covers close it exactly, so it is as wide as they make it and no wider.
     Seen from this distance a cover is edge-on at about 70 degrees round; it fades out just before
     that, so a thin sliver is never drawn. ---- */
  var RAD = Math.PI / 180;
  var FADE_FROM = 52 * RAD, FADE_TO = 67 * RAD;
  var arcStep = 2 * Math.PI / N;               // radians between two covers
  var arcR = 1000, arcP = 1900;                // the ring's radius and the viewing distance (pixels)
  var rise = 10;                               // how far the cover in front stands above the others (pixels)
  var slide = 12, slideMax = 18;               // how far a picture shifts inside its frame, per cover from the centre
  var shown = [];
  var lean = {}, lit = -1;                     // covers leaning toward the mouse: index -> {x, y, ax, ay} in degrees
  function project(t) { return arcR * Math.sin(t) * arcP / (arcP + arcR * (1 - Math.cos(t))); }
  function place() {
    var turn = angle / STEP, half = N / 2;
    for (var i = 0; i < N; i++) {
      var u = ((i + turn) % N + N + half) % N - half;      // covers from the centre, negative to the left
      var t = u * arcStep, a = t < 0 ? -t : t, s = cards[i].style;
      if (a >= FADE_TO) {
        if (shown[i] !== 0) { shown[i] = 0; s.visibility = 'hidden'; }
        continue;
      }
      if (shown[i] !== 1) { shown[i] = 1; s.visibility = 'visible'; }
      var f = u < 0 ? 1 + u : 1 - u;                       // 1 for the cover in front, 0 from its neighbours outwards
      f = f > 0 ? f * f * (3 - 2 * f) : 0;
      var tr = 'translate3d(' + (arcR * Math.sin(t)).toFixed(2) + 'px,' + (-rise * f).toFixed(2) + 'px,' + (arcR * (Math.cos(t) - 1)).toFixed(2) + 'px) rotateY(' + (t / RAD).toFixed(3) + 'deg)';
      var L = lean[i];
      if (L) tr += ' rotateX(' + L.x.toFixed(2) + 'deg) rotateY(' + L.y.toFixed(2) + 'deg)';
      s.transform = tr;
      s.opacity = a <= FADE_FROM ? '' : ((FADE_TO - a) / (FADE_TO - FADE_FROM)).toFixed(3);
      if (arts[i]) {                                       // the picture lags behind its frame, like a view through a window
        var q = -u * slide;
        arts[i].style.transform = 'translate3d(' + (q > slideMax ? slideMax : q < -slideMax ? -slideMax : q).toFixed(2) + 'px,0,0)';
      }
    }
  }
  function fit() {
    var w = cards[0].offsetWidth;
    if (!w) return;
    var pitch = w + (parseFloat(getComputedStyle(view).columnGap) || w * 0.1);
    arcR = pitch / (2 * Math.tan(Math.PI / N));
    arcP = arcR * 1.9;                         // the same view as the ring drawn without JS (css/20-hero.css)
    rise = Math.min(12, w * 0.045);
    slide = w * 0.03; slideMax = w * 0.075;    // the picture is 16% wider than its frame (css/20-hero.css)
    view.style.setProperty('--p', arcP.toFixed(1) + 'px');
    render();
  }
  var tunnel = null;                           // the grid behind the headline, set up further down
  var bendX = 0, bendY = 0;                    // where its far end leans, -1..1 (follows the pointer)

  function frontCard() {
    var i = Math.round(-angle / STEP) % N;
    return cards[(i + N) % N];
  }
  /* Each app's light sits behind its nearest cover and fades as that cover moves away */
  function paintLight() {
    for (var k = 0; k < lights.length; k++) {
      var t = ((k * STEP + angle) % PERIOD + PERIOD * 1.5) % PERIOD - PERIOD / 2;   // from the centre, in the units of `angle`
      var c = Math.cos(Math.PI * t / PERIOD);
      var s = lights[k].style;
      s.setProperty('--w', (c * c * c * c).toFixed(3));
      s.setProperty('--xp', project(t / STEP * arcStep).toFixed(1) + 'px');
    }
  }
  function render() {
    place();
    paintLight();
    var app = frontCard().getAttribute('data-app');
    if (app === current) return;
    current = app;
    hero.setAttribute('data-app', app);
    for (var i = 0; i < dots.length; i++) {
      var on = dots[i].getAttribute('data-app') === app;
      dots[i].classList.toggle('is-on', on);
      if (on) dots[i].setAttribute('aria-current', 'true'); else dots[i].removeAttribute('aria-current');
    }
  }

  /* One step of time. Returns whether anything is still moving. */
  function advance(dt, now) {
    var target = (paused || hovering || held || dragging || goal !== null || now < restUntil) ? 0 : CRUISE;
    drift += (target - drift) * Math.min(1, dt * 3.5);
    if (dragging) {
      /* the pointer has the gallery */
    } else if (goal !== null) {                            // asked for a cover: glide to it and stop on it
      angle += (goal - angle) * (1 - Math.exp(-dt * 7));
      if (Math.abs(goal - angle) < 0.02) { angle = goal; goal = null; drift = 0; }
    } else {
      angle += (push - drift) * dt;
      push *= Math.pow(0.045, dt);
      if (Math.abs(push) < 0.4) push = 0;
    }
    var leaning = false;
    for (var key in lean) {
      var L = lean[key], k = 1 - Math.exp(-dt * 9);
      L.x += (L.ax - L.x) * k; L.y += (L.ay - L.y) * k;
      if (Math.abs(L.ax - L.x) + Math.abs(L.ay - L.y) > 0.03) leaning = true;
      else { L.x = L.ax; L.y = L.ay; if (+key !== lit) delete lean[key]; }
    }
    render();
    return target > 0 || drift > 0.02 || push !== 0 || dragging || goal !== null || leaning;
  }
  function frame(now) {
    now += skew;
    var dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    raf = (advance(dt, now) && onScreen && !document.hidden) ? requestAnimationFrame(frame) : 0;
  }
  function wake() {
    if (raf) return;
    last = clock();
    raf = requestAnimationFrame(frame);
  }

  /* after a visitor moves the gallery it stays put for a while, then turns on */
  function rest(ms) {
    restUntil = clock() + ms;
    clearTimeout(restTimer);
    restTimer = setTimeout(wake, ms + 60);
  }
  function glideTo(to) {
    goal = to; push = 0;
    if (reduced) { angle = goal; goal = null; render(); return; }
    rest(6000);
    wake();
  }

  /* ---- Arrows: one cover at a time. Dots: straight to that app. ---- */
  Array.prototype.forEach.call(stage.querySelectorAll('[data-step]'), function (btn) {
    btn.addEventListener('click', function () {
      glideTo((Math.round((goal === null ? angle : goal) / STEP) - parseInt(btn.getAttribute('data-step'), 10)) * STEP);
    });
  });
  Array.prototype.forEach.call(dots, function (dot, a) {
    dot.addEventListener('click', function () {
      glideTo(-(a * STEP + Math.round((-angle - a * STEP) / PERIOD) * PERIOD));   // that app's nearest cover
    });
  });

  /* ---- Pause control ---- */
  function setPaused(on) {
    paused = on;
    pauseBtn.setAttribute('aria-pressed', String(on));
    pauseBtn.setAttribute('aria-label', on ? 'Play the moving gallery' : 'Pause the moving gallery');
    wake();
    if (tunnel) tunnel.run();
  }
  pauseBtn.addEventListener('click', function () { setPaused(!paused); });
  if (reduced) setPaused(true);

  /* ---- Rest under a mouse, and while the arrows or dots are being used ---- */
  var nav = stage.querySelector('.stage__nav');
  [view, nav].forEach(function (el) {
    if (!el) return;
    el.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { hovering = true; wake(); } });
    el.addEventListener('pointerleave', function () { hovering = false; wake(); });
  });
  if (nav) nav.addEventListener('focusin', function () { rest(6000); });

  /* ---- The cover under the mouse leans toward it, and a soft light follows the pointer ---- */
  function point(e) {
    var card = (e && !dragging && e.target.closest) ? e.target.closest('.ring__card') : null;
    var i = card ? Array.prototype.indexOf.call(cards, card) : -1;
    if (i !== lit) {
      if (lit >= 0) { cards[lit].classList.remove('is-lit'); if (lean[lit]) lean[lit].ax = lean[lit].ay = 0; }
      lit = i;
      if (card) { card.classList.add('is-lit'); if (!lean[i]) lean[i] = { x: 0, y: 0, ax: 0, ay: 0 }; }
    }
    if (card) {
      var b = card.getBoundingClientRect();
      var px = Math.max(0, Math.min(1, (e.clientX - b.left) / b.width));
      var py = Math.max(0, Math.min(1, (e.clientY - b.top) / b.height));
      lean[i].ay = (px - 0.5) * 9;
      lean[i].ax = (0.5 - py) * 7;
      card.style.setProperty('--gx', (px * 100).toFixed(1) + '%');
      card.style.setProperty('--gy', (py * 100).toFixed(1) + '%');
    }
    wake();
  }
  if (fine) {
    view.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') point(e); });
    view.addEventListener('pointerleave', function () { point(null); });
  }

  /* ---- Drag or swipe, with momentum ---- */
  var startX = 0, startAngle = 0, moved = false, pid = null, lastX = 0, lastT = 0, speed = 0;
  function perPx() {                           // one cover of travel for one cover's width of drag
    return STEP / (arcR * arcStep);
  }
  view.addEventListener('pointerdown', function (e) {
    if (e.button) return;
    pid = e.pointerId; startX = lastX = e.clientX; startAngle = angle; moved = false; speed = 0; lastT = e.timeStamp;
  });
  view.addEventListener('pointermove', function (e) {
    if (e.pointerId !== pid) return;
    var dx = e.clientX - startX;
    if (!moved) {
      if (Math.abs(dx) < 6) return;
      moved = dragging = true; push = 0; goal = null; startAngle = angle;
      startX = e.clientX; dx = 0;
      if (fine) point(null);
      stage.classList.add('is-dragging');
      try { view.setPointerCapture(pid); } catch (err) { /* older browsers */ }
    }
    var k = perPx();
    angle = startAngle + dx * k;
    var dt = (e.timeStamp - lastT) / 1000;
    if (dt > 0) speed = speed * 0.6 + ((e.clientX - lastX) * k / dt) * 0.4;
    lastX = e.clientX; lastT = e.timeStamp;
    render();
  });
  function endDrag(e) {
    if (e.pointerId !== pid) return;
    pid = null;
    if (!dragging) return;
    dragging = false;
    stage.classList.remove('is-dragging');
    setTimeout(function () { moved = false; }, 60);        // long enough to swallow the click that ends a drag
    if (e.timeStamp - lastT > 90) speed = 0;               // held still before letting go: no throw
    push = reduced ? 0 : Math.max(-STEP * 14, Math.min(STEP * 14, speed));
    rest(3200);
    wake();
  }
  view.addEventListener('pointerup', endDrag);
  view.addEventListener('pointercancel', endDrag);

  /* ---- A cover is a link to its app; the click that ends a drag is not a click ---- */
  ring.addEventListener('click', function (e) { if (moved) { moved = false; e.preventDefault(); } });
  ring.addEventListener('dragstart', function (e) { e.preventDefault(); });
  ring.addEventListener('focusin', function (e) {          // reached with the keyboard: bring that cover to the front and hold it
    var card = e.target.closest ? e.target.closest('.ring__card') : null, seen = false;
    try { seen = card && card.matches(':focus-visible'); } catch (err) { seen = false; }
    if (!seen) return;
    held = true;
    var base = -Array.prototype.indexOf.call(cards, card) * STEP;
    glideTo(base + Math.round((angle - base) / 360) * 360);
  });
  ring.addEventListener('focusout', function () { if (held) { held = false; wake(); } });

  /* ---- Lay the arc out again whenever the stage changes size ---- */
  if ('ResizeObserver' in window) new ResizeObserver(fit).observe(stage);
  else window.addEventListener('resize', fit, { passive: true });

  /* ---- Only run while the gallery can be seen ---- */
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      onScreen = entries[0].isIntersecting;
      if (onScreen) wake();
    }, { rootMargin: '80px' }).observe(stage);
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) wake(); });

  /* ---- Fetch the covers that are still off screen before they come into view ---- */
  window.addEventListener('load', function () {
    setTimeout(function () {
      Array.prototype.forEach.call(ring.querySelectorAll('img[loading="lazy"]'), function (img) { img.loading = 'eager'; });
    }, 1200);
  });

  /* ---- The headline answers a mouse: words lean by depth, letters lift under the pointer ---- */
  var type = hero.querySelector('[data-type]');
  var settle = null;
  if (type && !reduced && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    var letters = Array.prototype.slice.call(type.querySelectorAll('.ch'));
    var lift = letters.map(function () { return 0; });
    var spots = [], reach = 120;
    var mx = 0, my = 0, px = 0, py = 0, inside = false, traf = 0;

    var measure = function () {
      var b = type.getBoundingClientRect();
      reach = parseFloat(getComputedStyle(type).fontSize) * 1.45;
      spots = letters.map(function (el) {
        var r = el.getBoundingClientRect();
        return [r.left + r.width / 2 - b.left, r.top + r.height / 2 - b.top];
      });
    };
    /* one step toward where the pointer is; returns true while anything is still moving */
    var step = function () {
      var b = type.getBoundingClientRect();
      var gx = inside ? Math.max(-1, Math.min(1, (mx - (b.left + b.width / 2)) / (window.innerWidth / 2))) : 0;
      var gy = inside ? Math.max(-1, Math.min(1, (my - (b.top + b.height / 2)) / 340)) : 0;
      px += (gx - px) * 0.075; py += (gy - py) * 0.075;
      type.style.setProperty('--px', px.toFixed(4));
      type.style.setProperty('--py', py.toFixed(4));
      view.style.setProperty('--sx', (-px).toFixed(4));
      bendX = px; bendY = py;
      var busy = Math.abs(gx - px) > 0.002 || Math.abs(gy - py) > 0.002;
      var lx = mx - b.left, ly = my - b.top;
      for (var i = 0; i < letters.length; i++) {
        var goal = 0;
        if (inside && spots[i]) {
          var dx = spots[i][0] - lx, dy = spots[i][1] - ly;
          goal = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / reach);
          goal = goal * goal * (3 - 2 * goal);
        }
        var v = lift[i] + (goal - lift[i]) * 0.16;
        if (Math.abs(v - goal) < 0.002) v = goal;
        if (v !== lift[i]) { lift[i] = v; letters[i].style.setProperty('--p', v.toFixed(3)); busy = true; }
      }
      return busy;
    };
    var tick = function () {
      traf = step() ? requestAnimationFrame(tick) : 0;
      if (tunnel) tunnel.still();
    };
    var kick = function () { if (!traf) traf = requestAnimationFrame(tick); };
    settle = function (x, y, on) { mx = x; my = y; inside = on; for (var i = 0; i < 160; i++) step(); if (tunnel) tunnel.still(); };

    hero.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      mx = e.clientX; my = e.clientY; inside = true; kick();
    });
    hero.addEventListener('pointerleave', function () { inside = false; kick(); });
    window.addEventListener('resize', measure, { passive: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
    setTimeout(measure, 1800);                  // again once the letters have landed
    measure();
  }

  /* ---- The tunnel: rounded rings and long lines in one-point perspective, meeting behind the
     headline. The rings travel toward the visitor and the far end leans toward the pointer.
     Drawn on a canvas so every line stays a hairline at any depth. ---- */
  (function () {
    var cv = hero.querySelector('[data-tunnel]');
    var ctx = cv && cv.getContext && cv.getContext('2d');
    var title = hero.querySelector('.hero__title');
    if (!ctx || !title) return;

    var FAR = 9, GAP = 0.5, LAP = 7;           // depth of the far end, depth between rings, seconds from one ring to the next
    var STOPS = [9, 7.4, 6, 4.9, 4, 3.25, 2.65, 2.15, 1.75, 1.4, 1.1, 0.85, 0.6];   // depths the long lines are drawn between
    var W = 0, H = 0, S = 0, B = 0.56, C = 0.2;   // canvas size; half-width of the opening; its half-height and corner, for a half-width of 1
    var cx = 0, cy = 0, ink = '14,16,20', peak = 0.1;
    var pts = [], phase = 0, loop = 0, then = 0, seen = true;

    /* how strong a line is at depth z: nothing at the far end, full near the opening, gone as it passes the visitor */
    function strength(z) {
      var far = (FAR - z) / (FAR - 1.3), near = (z - 0.55) / 0.55;
      far = far < 0 ? 0 : far > 1 ? 1 : far;
      near = near < 0 ? 0 : near > 1 ? 1 : near;
      return peak * Math.pow(far, 1.8) * near;
    }
    function lean(z) { var g = (z - 1) / (FAR - 1); return g < 0 ? 0 : g > 1 ? 1 : g; }
    function ring(x, y, s) {
      var w = s, h = B * s, r = C * s;
      ctx.moveTo(x - w + r, y - h);
      ctx.arcTo(x + w, y - h, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x - w, y + h, r);
      ctx.arcTo(x - w, y + h, x - w, y - h, r);
      ctx.arcTo(x - w, y - h, x + w, y - h, r);
      ctx.closePath();
    }
    function draw() {
      if (!W) return;
      var lx = bendX * Math.min(W * 0.04, 56), ly = bendY * 30;
      var i, j, k, z, a, g;
      ctx.clearRect(0, 0, W, H);
      ctx.lineWidth = 1;
      for (j = 0; ; j++) {                       // rings, evenly spaced in depth
        z = 1 + (j - phase) * GAP;
        if (z >= FAR) break;
        a = strength(z);
        if (a < 0.003) continue;
        g = lean(z);
        ctx.beginPath();
        ring(cx + lx * g, cy + ly * g, S / z);
        ctx.strokeStyle = 'rgba(' + ink + ',' + a.toFixed(3) + ')';
        ctx.stroke();
      }
      for (k = 0; k < STOPS.length - 1; k++) {   // long lines, one stretch of depth at a time
        var z0 = STOPS[k], z1 = STOPS[k + 1];
        a = strength((z0 + z1) / 2) * 0.78;
        if (a < 0.003) continue;
        var s0 = S / z0, s1 = S / z1;
        var x0 = cx + lx * lean(z0), y0 = cy + ly * lean(z0), x1 = cx + lx * lean(z1), y1 = cy + ly * lean(z1);
        ctx.beginPath();
        for (i = 0; i < pts.length; i++) {
          ctx.moveTo(x0 + pts[i][0] * s0, y0 + pts[i][1] * s0);
          ctx.lineTo(x1 + pts[i][0] * s1, y1 + pts[i][1] * s1);
        }
        ctx.strokeStyle = 'rgba(' + ink + ',' + a.toFixed(3) + ')';
        ctx.stroke();
      }
    }
    /* the points round the opening that the long lines pass through */
    function shape() {
      var nx = W < 700 ? 4 : 8, ny = 4, k = C * (1 - Math.SQRT1_2), i, t;
      pts = [[1 - k, B - k], [k - 1, B - k], [1 - k, k - B], [k - 1, k - B]];
      for (i = 0; i <= nx; i++) { t = (1 - C) * (2 * i / nx - 1); pts.push([t, -B], [t, B]); }
      for (i = 0; i <= ny; i++) { t = (B - C) * (2 * i / ny - 1); pts.push([-1, t], [1, t]); }
    }
    function size() {
      var w = cv.clientWidth, h = cv.clientHeight;
      if (!w || !h) return;
      var hr = hero.getBoundingClientRect(), tr = title.getBoundingClientRect();
      var y = Math.round(tr.top - hr.top + tr.height / 2);
      if (w === W && h === H && y === cy) return;
      W = w; H = h; cy = y; cx = W / 2;
      var d = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(5e6 / (W * H)));
      cv.width = Math.round(W * d); cv.height = Math.round(H * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
      B = W < 900 ? 0.56 + (900 - W) / 900 * 0.5 : 0.56;   // a narrow screen gets a taller opening
      S = Math.max(W * 0.62, 520);
      hero.style.setProperty('--vp', cy + 'px');
      shape();
      draw();
    }
    function tone() {
      var cs = getComputedStyle(hero);
      var rgb = cs.getPropertyValue('--ink-rgb').trim();
      if (rgb) ink = rgb.split(/[\s,]+/).join(',');
      peak = parseFloat(cs.getPropertyValue('--tunnel')) || peak;
      draw();
    }
    function tick(now) {
      loop = 0;
      var dt = (now - then) / 1000;
      if (dt >= 0.03) {                          // thirty frames a second is plenty for lines this slow
        then = now;
        phase = (phase + Math.min(dt, 0.1) / LAP) % 1;
        draw();
      }
      run();
    }
    function run() {
      if (loop || reduced || paused || !seen || document.hidden) return;
      if (!then) then = performance.now();
      loop = requestAnimationFrame(tick);
    }

    tunnel = {
      run: function () { then = 0; run(); },
      still: function () { if (!loop) draw(); },
      at: function (p) { phase = p; size(); draw(); }
    };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) { seen = entries[0].isIntersecting; tunnel.run(); }).observe(cv);
    }
    if ('ResizeObserver' in window) new ResizeObserver(size).observe(hero);
    else window.addEventListener('resize', size, { passive: true });
    if ('MutationObserver' in window) {
      new MutationObserver(tone).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) tunnel.run(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(size);
    tone();
    size();
    tunnel.run();
  })();

  /* ---- For checking by hand: set the ring's angle, place the pointer, or set the tunnel's phase ---- */
  stage.__qa = {
    turn: function (deg) { paused = true; push = 0; drift = 0; goal = null; restUntil = 0; angle = deg; fit(); },
    run: function (sec) {                        // step the gallery through `sec` seconds, however slow the real clock is
      var t = clock();
      for (var k = 0; k < sec * 60; k++) { t += 1000 / 60; advance(1 / 60, t); }
      skew += sec * 1000;
      return +(angle / STEP).toFixed(3);
    },
    play: function (on) { paused = !on; },
    point: function (x, y, on) { if (settle) settle(x, y, on !== false); },
    tunnel: function (p) { if (tunnel) tunnel.at(p); }
  };

  fit();
  render();
  wake();
})();
