(function () {
  'use strict';
  var root = document.documentElement;
  var $$ = site.$$, clamp = site.clamp, mix = site.mix, ease = site.ease, isStill = site.isStill;   // site.js
  var motionBtn = document.getElementById('motion');
  site.start({ en: 'Engineering stories — Changho Park', ja: '開発ストーリー — パク ジャンホ' }, resize, redraw);

  // The reading parts follow the system's light/dark setting
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { wasUnder = null; updateNav(); shards.tint(); redraw(); });

  // ----- Nav: colour of the block under it, and which story is on screen -----
  var nav = document.getElementById('nav'), grounds = $$('[data-ground]'), metas = $$('meta[name="theme-color"]'), wasUnder = null;
  var links = $$('.nav-links a').map(function (a) { return { a: a, story: document.querySelector(a.getAttribute('href')) }; });
  function updateNav() {
    var under = grounds[0];
    grounds.forEach(function (g) { if (g.getBoundingClientRect().top <= 30) under = g; });
    if (under !== wasUnder) {
      wasUnder = under;
      var s = getComputedStyle(under);
      nav.style.setProperty('--nav-bg', s.backgroundColor); nav.style.setProperty('--nav-ink', s.color);
      metas.forEach(function (m) { m.setAttribute('content', s.backgroundColor); });
    }
    links.forEach(function (l) {
      var r = l.story.getBoundingClientRect(), here = r.top <= innerHeight * .5 && r.bottom > innerHeight * .5;
      if (here) l.a.setAttribute('aria-current', 'true'); else l.a.removeAttribute('aria-current');
    });
  }

  // ==================== Covers ====================
  // Fixed random numbers, so the picture is the same on every visit
  var N = 760, R = site.random(N * 3);

  // One ready-made dot per colour, stamped many times: far cheaper than filling a path of 1,500 circles
  var stamps = {};
  function dots(g, colour, list) {   // list: x, y, radius, x, y, radius...
    var s = stamps[colour];
    if (!s) {
      s = stamps[colour] = document.createElement('canvas'); s.width = s.height = 32;
      var q = s.getContext('2d'); q.fillStyle = colour; q.arc(16, 16, 15, 0, 6.2832); q.fill();
    }
    for (var i = 0; i < list.length; i += 3) { var r = list[i + 2] * 16 / 15; g.drawImage(s, list[i] - r, list[i + 1] - r, r * 2, r * 2); }
  }

  // A full column of dots, drawn once at twice its size and then stamped: one stamp instead of ~20 per column
  function column(c, colour, step, rows, size) {
    var key = [colour, step, rows, size, c.dpr].join(), all = c.columns = c.columns || {};
    if (!all[key]) {
      var s = all[key] = document.createElement('canvas'), q = s.getContext('2d'), z = 2 * c.dpr, list = [];
      s.width = Math.ceil(step * z); s.height = Math.ceil(rows * step * z);
      q.scale(s.width / step, s.height / (rows * step));
      for (var r = 0; r < rows; r++) list.push(step / 2, (r + .5) * step, size);
      dots(q, colour, list);
    }
    return all[key];
  }

  // Each picture gets its canvas context and size, k = 0 (before) to 1 (after), and the seconds since the last frame
  var DRAW = {
    // Memory over time, in columns. The leak climbs until a restart clears it; the Go version moves in from the right, flat at 30%.
    // The lowest column, before the leak builds up, is the 100% that ~30% is compared with
    leak: function (c, k, dt) {
      var LOW = .48;
      var g = c.g, step = c.w / (c.w < 500 ? 36 : 54), cols = Math.ceil(c.w / step) + 1, rows = (c.h - 30) / step, period = 17;
      c.t = (c.t === undefined ? 5 : c.t) + dt * 5;
      var first = Math.floor(c.t), off = c.t - first, edge = mix(cols + 7, -9, k), dark = [], light = [];
      for (var j = 0; j <= cols; j++) {
        var go = ease(0, 7, j - off - edge), leak = LOW + (1 - LOW) * ((first + j) % period) / (period - 1), top = mix(leak, LOW * .3, go) * rows;
        var full = Math.floor(top), whole = Math.ceil(rows), s = column(c, go > .5 ? '#FFFFFF' : '#2A0903', step, whole, step * .36);
        if (full) g.drawImage(s, 0, s.height * (1 - full / whole), s.width, s.height * full / whole, (j - off) * step, c.h - full * step, step, full * step);
        if (top > full) (go > .5 ? light : dark).push((j - off + .5) * step, c.h - (full + .5) * step, step * .36 * (top - full));   // the top dot is still growing
      }
      dots(g, '#2A0903', dark); dots(g, '#FFFFFF', light);
      g.font = '700 17px Onest, sans-serif'; g.fillStyle = '#2A0903';
      g.globalAlpha = 1 - ease(.45, .8, k); g.textAlign = 'left'; g.fillText('Node.js', 0, 15);
      g.globalAlpha = ease(.55, .9, k); g.textAlign = 'right'; g.fillText('Go', c.w, c.h - LOW * .3 * rows * step - 16);
      g.globalAlpha = 1;
    },
    // A market price, and ours following it: updated every 15 s, then every 400 ms. The faster updates move in from the right
    follow: function (c, k, dt) {
      var g = c.g, SPAN = 30, step = c.w < 500 ? 5.5 : 7.5, end = c.w - 14, each = SPAN * step / end, market = [], ours = [], late = [];
      c.t = (c.t === undefined ? 57 : c.t) + dt;
      function price(t) { return c.h * (.5 - .27 * Math.sin(t * .19 + 2) - .13 * Math.sin(t * .47) - .05 * Math.sin(t * 1.3)); }
      function held(t, every) { return price(Math.floor(t / every + 1e-6) * every); }
      var edge = mix(end + 90, -90, k), rows = Math.ceil(c.h / step), s = column(c, '#FF6A4D', step, rows, step * .27);
      function moment(t, x, size) {
        var a = price(t), b = mix(held(t, 15), held(t, .4), ease(-60, 60, x - edge)), top = Math.min(a, b), low = Math.max(a, b);
        var first = Math.ceil(top / step), last = Math.ceil(low / step) - 1, full = last - first - 1;
        for (var r = first; r <= last; r += Math.max(1, last - first)) late.push(x, r * step, step * .27 * clamp(Math.min(r * step - top, low - r * step) / step));   // smaller next to the lines, so the gap closes softly
        if (full > 0) g.drawImage(s, 0, 0, s.width, s.height * full / rows, x - step / 2, (first + .5) * step, step, full * step);
        market.push(x, a, size); ours.push(x, b, size);
      }
      for (var j = Math.ceil((c.t - SPAN) / each); j * each < c.t; j++) moment(j * each, end - (c.t - j * each) / SPAN * end, step * .48);
      moment(c.t, end, 7);
      var beat = c.t % (k > .5 ? .4 : 15);
      ours[ours.length - 1] += 5 * Math.exp(-beat * 7);   // our price beats with every update
      dots(g, '#FF6A4D', late); dots(g, '#59D3EE', market); dots(g, '#FFD93B', ours);
    },
    // Data moving between two servers. The limit is a gap in a wall: narrow at first, then opened
    limit: function (c, k, dt) {
      var g = c.g, n = c.w < 500 ? 420 : N, gate = .5, waiting = mix(.88, .5, k), gap = mix(.045, .66, k), red = [], ink = [];
      c.t = (c.t || 0) + dt * mix(.035, .17, k);
      for (var i = 0; i < n; i++) {
        var u = (R[i * 3] + c.t) % 1, lane = R[i * 3 + 1] * 2 - 1, left = u < waiting;
        var x = left ? u / waiting * gate : gate + (u - waiting) / (1 - waiting) * (1 - gate);
        var open = left ? mix(gap, .96, ease(.015, .085, gate - x)) : mix(gap, mix(.2, .96, k), ease(0, .4, x - gate));
        (left && R[i * 3 + 2] > k ? red : ink).push(x * c.w, c.h * (.5 + lane * open * .5), mix(2.2, 4.4, R[i * 3 + 2]) * (c.w < 500 ? .75 : 1));
      }
      dots(g, '#C92F12', red); dots(g, '#03212B', ink);
      var wall = c.h * (1 - gap) / 2 - 8;
      g.fillStyle = '#03212B'; g.fillRect(c.w * gate - 4, 0, 8, wall); g.fillRect(c.w * gate - 4, c.h - wall, 8, wall);
    },
    // Eight pieces of work over five seconds, in real time. Taking turns, the last one ends at 5 s; side by side, all end by 0.75 s
    locks: function (c, k, dt) {
      var g = c.g, ROWS = 8, cols = c.w < 500 ? 40 : 56, step = c.w / cols, row = c.h / ROWS, gap = Math.min(step, row * .27), size = gap * .4;
      c.t = (c.t || 0) + dt;
      if (c.t > mix(6, 1.8, k)) c.t = 0;   // hold for about 1 s, then play again
      var now = isStill() ? cols : c.t / 5 * cols, wait = [], waitAhead = [], work = [], workAhead = [];
      for (var i = 0; i < ROWS; i++) {
        var start = mix(i / ROWS, R[i] * .025, k) * cols, y = (i + .5) * row;
        for (var j = .5; j < start; j++) (j <= now ? wait : waitAhead).push(j * step, y, size * .6);
        for (j = .5; j < cols / ROWS; j++) for (var m = -1; m <= 1; m++) (start + j <= now ? work : workAhead).push((start + j) * step, y + m * gap, size);
      }
      g.globalAlpha = .25; dots(g, '#B3200A', waitAhead); dots(g, '#03212B', workAhead);
      g.globalAlpha = 1; dots(g, '#B3200A', wait); dots(g, '#03212B', work);
    }
  };
  var covers = $$('.scrub').map(function (el) {
    var canvas = el.querySelector('canvas');
    return { el: el, pin: el.querySelector('.pin'), canvas: canvas, g: canvas.getContext('2d'), draw: DRAW[canvas.dataset.draw], k: null };
  });

  // ==================== Sharded map: reads fall into the part their key hashes to; an update locks a part, or everything ====================
  var shards = (function () {
    var canvas = document.getElementById('shards'), g = canvas.getContext('2d'), counts = $$('.queue b');
    var PARTS = 8, many = true, split = 1, reads = [], updates = [], locked = [], next = .8, waiting = 0, shown = 0, most = 0, ready = false, w, h, gate, C;
    for (var i = 0; i < 150; i++) reads.push({ u: Math.random() });
    reads.forEach(aim);
    function aim(r) { r.p = Math.floor(Math.random() * PARTS); r.speed = .4 + Math.random() * .25; r.side = Math.random() * 2 - 1; r.deep = Math.random(); }
    function part(p) { var gap = 12 * split, step = (w + gap) / PARTS; return { x: p * step, w: step - gap }; }
    function locks(p) { return locked[many ? p : 0] > 0; }
    function send(p) { updates.push({ p: p, u: 0 }); next = 3.4; if (isStill()) freeze(p); }
    function step(dt) {
      split += ((many ? 1 : 0) - split) * Math.min(1, dt * 8);
      if ((next -= dt) < 0) send(Math.floor(Math.random() * PARTS));
      for (var p = 0; p < PARTS; p++) locked[p] = Math.max(0, (locked[p] || 0) - dt);
      updates = updates.filter(function (a) { a.u += dt * 2; if (a.u >= 1) locked[many ? a.p : 0] = 1.5; return a.u < 1; });
      var rank = [], fast = Math.min(1, dt * 10); waiting = 0;
      reads.forEach(function (r) {
        var b = part(r.p), x = b.x + b.w * (.5 + r.side * .34);
        r.wait = false;
        if (r.u < 1) { r.u += dt * r.speed; r.x = mix(w / 2, x, ease(0, .8, r.u)); r.y = mix(30, gate - 6, Math.min(1, r.u)); }
        else if (r.y < gate && locks(r.p)) {   // queue above the part, three abreast
          var n = rank[r.p] = (rank[r.p] || 0) + 1; n--;
          r.x += (b.x + b.w / 2 + (n % 3 - 1) * 9 - r.x) * fast; r.y += (gate - 9 - Math.floor(n / 3) * 9 - r.y) * fast; r.wait = true; waiting++;
        } else if ((r.y += dt * 230) > gate + 12 + r.deep * (h - gate - 50)) { r.u = 0; aim(r); }
      });
    }
    // Standing still (reduced motion or paused): show the moment when an update holds its lock
    function freeze(p) {
      updates = [{ p: p === undefined ? 2 : p, u: 0 }]; locked = []; next = 9; split = many ? 1 : 0;
      for (var i = 0; i < 56; i++) step(1 / 30);
      ready = true; redraw();
    }
    function lockIcon(x, y, on) {
      g.strokeStyle = g.fillStyle = on ? C.accent : C.faint; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(x - 5, y); g.lineTo(x - 5, y - (on ? 3 : 7)); g.arc(x, y - (on ? 3 : 7), 5, Math.PI, 0); if (on) g.lineTo(x + 5, y); g.stroke();
      g.fillRect(x - 8, y, 16, 11);
    }
    function draw() {
      g.setTransform(canvas.width / w, 0, 0, canvas.width / w, 0, 0); g.clearRect(0, 0, w, h);
      var rest = [], moving = [], wait = [];
      for (var p = 0; p < PARTS; p++) {
        var b = part(p), on = locks(p), cx = b.x + b.w / 2;
        g.fillStyle = on ? C.soft : C.surface; g.fillRect(b.x, gate, b.w + (split < .02 ? 1 : 0), h - gate);
        if (on) { g.fillStyle = C.accent; g.fillRect(b.x, gate, b.w + (split < .02 ? 1 : 0), 4); }
        for (var i = 0; i < 12; i++) rest.push(cx + (i % 4 - 1.5) * b.w * .2, gate + 24 + Math.floor(i / 4) * 16, Math.min(2.6, b.w * .06));
        if (split > .5) lockIcon(cx, h - 22, on);
      }
      if (split <= .5) lockIcon(w / 2, h - 22, locks(0));
      reads.forEach(function (r) { if (r.x !== undefined) (r.wait ? wait : moving).push(r.x, r.y, r.wait ? 3.8 : 3); });
      dots(g, C.line, rest); dots(g, C.ink, moving); dots(g, C.wait, wait);
      dots(g, C.accent, updates.reduce(function (l, a) { var b = part(a.p); return l.concat(mix(w / 2, b.x + b.w / 2, ease(0, .8, a.u)), mix(30, gate, a.u), 9); }, []));
      g.fillStyle = C.ink; g.font = '700 15px Onest, sans-serif'; g.textAlign = 'center'; g.globalAlpha = split; g.fillText('hash(key)', w / 2, 16); g.globalAlpha = 1;
      if (waiting !== shown) counts[0].textContent = shown = waiting;
      if (waiting > most) counts[1].textContent = most = waiting;
    }
    function tint() {
      var s = getComputedStyle(root), v = function (n) { return s.getPropertyValue('--' + n).trim(); };
      C = { ink: v('ink'), faint: v('faint'), line: v('line-strong'), surface: v('surface'), soft: v('accent-soft'), accent: v('accent'), wait: v('coral') };
    }
    $$('[data-locks]').forEach(function (b) {
      b.addEventListener('click', function () {
        many = b.dataset.locks === 'many'; locked = []; counts[1].textContent = most = 0;
        $$('[data-locks]').forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
        send(3);   // show the difference at once
      });
    });
    document.getElementById('send').addEventListener('click', function () { send(Math.floor(Math.random() * PARTS)); });
    canvas.addEventListener('click', function (e) { send(Math.min(PARTS - 1, Math.floor(e.offsetX / w * PARTS))); });
    return {
      tint: tint,
      resize: function () {
        var d = Math.min(devicePixelRatio || 1, 2);
        if (w !== canvas.clientWidth) ready = false;   // a still picture must be laid out again
        w = canvas.clientWidth; h = canvas.clientHeight; gate = h - 112; canvas.width = w * d; canvas.height = h * d; tint();
      },
      frame: function (dt) {   // true while it is on screen
        var r = canvas.getBoundingClientRect();
        if (r.top >= innerHeight || r.bottom <= 0) return false;
        if (!isStill()) { step(dt); ready = true; } else if (!ready) freeze();
        draw();
        return true;
      }
    };
  })();

  // ==================== Contact ====================
  // Dots gather into the @ sign as the last scene scrolls in
  var sign = (function () {
    var COUNT = 2600, Q = site.random(COUNT * 3), canvas = document.getElementById('sign'), g = canvas.getContext('2d'), pts = [], w, h, d, t = 0;
    return {
      read: function () { pts = site.glyph(); },
      resize: function () { d = Math.min(devicePixelRatio || 1, 2); w = canvas.clientWidth; h = canvas.clientHeight; canvas.width = w * d; canvas.height = h * d; },
      frame: function (dt) {   // true while it is on screen
        var r = canvas.getBoundingClientRect();
        if (r.top >= innerHeight || r.bottom <= 0 || !pts.length) return false;
        if (!isStill()) t += dt;
        var side = Math.min(w, h), x0 = (w - side) / 2, y0 = (h - side) / 2, seen = clamp((innerHeight - r.top) / h), size = side / 230, ink = [], lit = [];
        for (var i = 0; i < COUNT; i++) {
          var p = pts[i % pts.length], a = Q[i * 3], b = Q[i * 3 + 1], k = ease(0, 1, seen * 1.5 - Q[i * 3 + 2] * .5);
          var sway = Math.sin(t * 1.3 + p[0] * 7 + p[1] * 4) * side * .006;
          (i % 11 ? ink : lit).push(mix(a * w, x0 + p[0] * side + (a - .5) * 4 + sway, k), mix(b * h, y0 + p[1] * side + (b - .5) * 4 + sway, k), size);
        }
        g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
        dots(g, '#03212B', ink); dots(g, '#FFFFFF', lit);
        return true;
      }
    };
  })();

  // ==================== Frame, layout and start ====================
  var last = 0, queued = false;
  function redraw() { if (!queued) { queued = true; requestAnimationFrame(frame); } }
  function frame(now) {
    queued = false;
    var dt = Math.min(.05, (now - last) / 1000 || 0), busy = false;
    last = now;
    covers.forEach(function (c) {
      var r = c.el.getBoundingClientRect();
      if (r.top >= innerHeight || r.bottom <= 0 || !c.w) return;   // no width: hidden in the print layout, and DRAW.follow would never end
      busy = true;
      var goal = ease(.12, .72, (innerHeight - r.top - Math.max(c.pinH, innerHeight)) / (r.height - Math.max(c.pinH, innerHeight)));
      c.k = isStill() || c.k === null ? goal : c.k + (goal - c.k) * Math.min(1, dt * 7);
      c.el.classList.toggle('after', c.k > .5);
      c.g.setTransform(c.dpr, 0, 0, c.dpr, 0, 0); c.g.clearRect(0, 0, c.w, c.h);
      c.draw(c, c.k, isStill() ? 0 : dt);
    });
    if (shards.frame(dt)) busy = true;
    if (sign.frame(dt)) busy = true;
    motionBtn.classList.toggle('off', !busy);
    if (busy && !isStill()) redraw();
  }
  function resize() {
    covers.forEach(function (c) {
      c.pinH = Math.round(c.pin.getBoundingClientRect().height + parseFloat(getComputedStyle(c.pin).marginBottom));   // without --under
      c.el.style.setProperty('--pin-h', c.pinH + 'px');
      c.dpr = Math.min(devicePixelRatio || 1, 2); c.w = c.canvas.clientWidth; c.h = c.canvas.clientHeight;
      c.columns = null;
      c.canvas.width = c.w * c.dpr; c.canvas.height = c.h * c.dpr;
    });
    shards.resize(); sign.resize();
    updateNav(); redraw();
  }

  addEventListener('scroll', function () { updateNav(); redraw(); }, { passive: true });
  addEventListener('resize', resize);
  resize();
  // Opened at one story: go there before the first paint, and name its number, where the one clicked on index.html lands (see site.css)
  var story = links.filter(function (l) { return l.a.hash === location.hash; })[0], visit = performance.getEntriesByType('navigation')[0];
  if (story && visit && visit.type === 'navigate') {   // not on reload or back: the browser puts the visitor back where they were
    story.story.scrollIntoView();
    story.story.querySelector('.nums > .now').style.viewTransitionName = 'number';
  }
  if (document.fonts) document.fonts.ready.then(function () { sign.read(); resize(); });
  Promise.all([document.fonts && document.fonts.ready, new Promise(function (loaded) { if (document.readyState === 'complete') loaded(); else addEventListener('load', loaded); })])
    .then(function () { setTimeout(function () { root.classList.add('ready'); }); });
})();
