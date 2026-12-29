(function () {
  'use strict';
  var root = document.documentElement;
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var TITLES = {
    en: 'Changho Park — Backend Engineer',
    ja: 'パク ジャンホ — バックエンドエンジニア'
  };

  // ----- Language toggle -----
  function setLang(l, save) {
    root.lang = l;
    document.title = TITLES[l];
    $$('[data-set-lang]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.setLang === l)); });
    // Accessible names and tooltips: English is the default attribute, Japanese comes from data-*-ja
    [['aria-label', 'ariaJa', 'ariaEn', 'aria'], ['title', 'titleJa', 'titleEn', 'title']].forEach(function (a) {
      $$('[data-' + a[3] + '-ja]').forEach(function (el) {
        if (el.dataset[a[2]] === undefined) el.dataset[a[2]] = el.getAttribute(a[0]) || '';
        el.setAttribute(a[0], l === 'ja' ? el.dataset[a[1]] : el.dataset[a[2]]);
      });
    });
    if (save) { try { localStorage.setItem('lang', l); } catch (e) {} }
  }
  setLang(root.lang === 'ja' ? 'ja' : 'en', false);
  $$('[data-set-lang]').forEach(function (b) {
    b.addEventListener('click', function () {
      setLang(b.dataset.setLang, true); resize();
      if (/[?&]lang=/.test(location.search)) history.replaceState(null, '', location.pathname + location.hash);   // the link's language no longer applies
    });
  });

  // ----- Dates: footer year, and tenure under each job period (counted inclusively, like LinkedIn) -----
  var today = new Date();
  document.getElementById('year').textContent = today.getFullYear();
  function months(s) { var p = s.split('.'); return +p[0] * 12 + (+p[1] - 1); }
  var thisMonth = today.getFullYear() * 12 + today.getMonth();
  var JOBS = $$('.jobs .job').map(function (el) {
    var p = el.querySelector('.period'), from = months(p.dataset.from), to = p.dataset.to ? months(p.dataset.to) : thisMonth;
    var n = to - from + 1, y = Math.floor(n / 12), m = n % 12, dur = document.createElement('span');
    var en = [y ? y + (y > 1 ? ' yrs' : ' yr') : '', m ? m + (m > 1 ? ' mos' : ' mo') : ''].filter(Boolean).join(' ');
    dur.className = 'dur';
    dur.innerHTML = '<span lang="en">' + en + '</span><span lang="ja">' + (y ? y + '年' : '') + (m ? m + 'か月' : '') + '</span>';
    p.appendChild(dur);
    return { el: el, n: n, name: '<b>' + el.querySelector('h3').innerHTML + '</b> ' + dur.innerHTML, act: 0 };   // act: how far its layer is open, 0-1
  });

  // ----- Print: open every "highlights" list -----
  var opened = [];
  addEventListener('beforeprint', function () {
    $$('details:not([open])').forEach(function (d) { d.open = true; opened.push(d); });
  });
  addEventListener('afterprint', function () {
    opened.forEach(function (d) { d.open = false; });
    opened = [];
  });

  // ==================== The dots ====================
  // 5,000 dots live through every scene. Every scene is a function that says where dot i belongs;
  // between two scenes each dot travels from one place to the other.
  var N = 5000, AFTER = 750;
  var canvas = document.getElementById('dots'), labels = document.getElementById('labels');
  // Motion stops for the OS setting "reduce motion" and for the pause button
  var calm = matchMedia('(prefers-reduced-motion: reduce)'), paused = false, motionBtn = document.getElementById('motion');
  try { paused = localStorage.getItem('motion') === 'off'; } catch (e) {}
  var still = { get matches() { return calm.matches || paused; } };
  motionBtn.setAttribute('aria-pressed', String(paused));
  motionBtn.addEventListener('click', function () {
    paused = !paused;
    motionBtn.setAttribute('aria-pressed', String(paused));
    try { localStorage.setItem('motion', paused ? 'off' : 'on'); } catch (e) {}
    redraw();
  });
  var scenes = $$('[data-scene]'), bands = $$('.band');
  var IDX = {};   // section id -> position on the page. Scenes are named by id everywhere below, never by number
  scenes.forEach(function (s, i) { IDX[s.id] = i; });

  // Four fixed random numbers per dot, from a seeded generator so the page looks the same on every visit
  var R = new Float32Array(N * 4), seed = 7;
  for (var i = 0; i < R.length; i++) { seed = seed * 16807 % 2147483647; R[i] = seed / 2147483647; }

  var BEND = new Float32Array(N * 2);
  for (i = 0; i < N; i++) { BEND[i * 2] = Math.cos(R[i * 4] * 6.2832); BEND[i * 2 + 1] = Math.sin(R[i * 4] * 6.2832); }

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function mix(a, b, k) { return a + (b - a) * k; }
  function ease(a, b, v) { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); }

  // Career: each job gets a share of the dots in proportion to its months
  var jobOf = new Uint8Array(N), allMonths = JOBS.reduce(function (s, j) { return s + j.n; }, 0);
  (function () {
    var dot = 0, sum = 0;
    JOBS.forEach(function (j, k) { j.first = dot; sum += j.n / allMonths * N; for (; dot < Math.min(N, Math.round(sum)); dot++) jobOf[dot] = k; j.dots = dot - j.first; });
  })();
  var activeJob = 0, opening = false, layers;
  // One layer per job, newest on top. A row of dots is the same length of time in every layer; the job being read gets more space between its rows
  function layOut(B) {
    var name = narrow ? 21 : Math.max(34, B.h * .066), spare = B.h * .2, y = B.y;
    var cols = Math.ceil(Math.sqrt(N * B.w / Math.max(40, B.h - spare - name * JOBS.length))), gap = B.w / cols;
    layers = { cols: cols, gap: gap };
    JOBS.forEach(function (j) {
      var rows = Math.ceil(j.dots / cols);
      j.top = y; j.y = y + name; j.step = gap * (1 + j.act * Math.min(1.5, spare / (rows * gap)));
      y = j.end = j.y + rows * j.step;
    });
  }

  var W, H, dpr, narrow, B, BOXES, ms, points,   // ms and points: where the 5,000 milliseconds and the 1,000 exam points go, and their spacing; B: the box the current scene draws in
     glyph = [], time = 0,
     beat = [1, 1], pair, calmNow = false;   // where the two nodes are, and still.matches: looked up once, not once per dot
  var o = [0, 0, 0, 0];   // result of a scene function: x, y, highlight 0-1, size

  // The two nodes: what the visitor chose, and how far the dots have moved towards it (0-1)
  var PAIR = { mode: 'ok', leader: 0, stopped: -1, off: [0, 0], lead: [1, 0] };
  function nodes(B) {
    var x = [B.x + B.w * .25, B.x + B.w * .75], r = Math.min(B.w * .25, B.h * .3), y = [B.y + B.h * .35, B.y + B.h * .65];
    if (narrow) r = Math.min(B.w * .25, (B.h * .35 - 20) / 1.08);   // 20: room for the names
    var flat = narrow && r < B.w * .22;   // too low for the diagonal: side by side, names above
    if (flat) { r = Math.min(B.w * .22, (B.h - 22) * .46); y[0] = y[1] = B.y + B.h - r * 1.08; }
    return { r: r, x: x, y: y, flat: flat };
  }
  function movePair(k) {
    [0, 1].forEach(function (n) {
      PAIR.off[n] = settle(PAIR.off[n], PAIR.stopped === n ? 1 : 0, k);
      PAIR.lead[n] = settle(PAIR.lead[n], PAIR.leader === n ? 1 : 0, k);
    });
  }
  function settle(v, goal, k) { v += (goal - v) * k; return Math.abs(goal - v) < .002 ? goal : v; }

  // One row per scene, under the id of its <section>. dot and lit: the colours of a dot and of a highlighted one.
  // moves: false lets the page stop drawing there until the visitor scrolls. place: puts dot i at time t into o
  var SCENES = {
    // 15 streams fall and merge into one
    top: { dot: '#03212B', lit: '#FFFFFF', moves: true, place: function (i, t) {
      var a = R[i * 4], b = R[i * 4 + 1], c = R[i * 4 + 2], lane = i % 15, u = (a + t * (.035 + .03 * b)) % 1;
      var from = narrow ? W * (lane + .5) / 15 : W * mix(.40, 1, lane / 14), k = ease(.16, .72, u);
      var sway = Math.sin(u * 7 + lane * .8 + t * .5) * (narrow ? 9 : 22) * (1 - k);
      var width = mix(narrow ? 9 : 17, narrow ? 22 : 48, k) * (1 + ease(.6, 1, u) * .9);
      o[0] = mix(from, (narrow ? W * .6 : W * .74) + Math.sin(u * 5 + t * .35) * (narrow ? 12 : 46) * k, k) + sway + (b + c - 1) * width;
      o[1] = narrow ? B.y - 14 + u * (B.h + 10) : H * 1.06 * u - H * .03;
      o[2] = lane % 5 === 2 ? 1 : 0;
      o[3] = mix(2.2, 4.6, c * c) * (narrow ? .8 * (1 - ease(.9, 1, u)) : 1);
    } },
    // One dot per millisecond
    impact: { dot: '#2A0903', lit: '#2A0903', moves: false, place: function (i) {
      var c = ms.at[i] || [0, 0];
      o[0] = c[0]; o[1] = c[1]; o[2] = 0; o[3] = ms.step * .62;
    } },
    // 750 stay, the rest fall out of the page
    after: { dot: '#2A0903', lit: '#2A0903', moves: false, place: function (i, t) { SCENES.impact.place(i); if (i >= AFTER) o[1] = H * 1.05 + R[i * 4] * H * .5; } },
    // The pipeline: sources, collectors, processing, one bus, delivery
    architecture: { dot: '#59D3EE', lit: '#FFD93B', moves: true, place: function (i, t) {
      var a = R[i * 4], b = R[i * 4 + 1], c = R[i * 4 + 2], u = (a + t * (.03 + .012 * b)) % 1;
      var x0 = narrow ? W * .38 : B.x + B.w * .29, w = B.x + B.w - x0, bus = x0 + w * c;
      var collector = x0 + w * (i % 5 + .5) / 5 + (c - .5) * w * .045, merged = x0 + w / 2 + (c - .5) * w * .11, y = u * 4;
      o[0] = y < 1 ? mix(x0 + w * (i % 15 + .5) / 15 + (c - .5) * 4, collector, ease(.15, .85, y))
        : y < 2 ? mix(collector, merged, ease(.2, .95, y - 1))
        : y < 3 ? mix(merged, bus, ease(.25, .95, y - 2))
        : mix(bus, x0 + w * (i % 9 + .5) / 9 + (b - .5) * 5, ease(.1, .85, y - 3));
      o[1] = B.y + B.h * u; o[2] = 0; o[3] = narrow ? 2.2 : 3.1;
      if (i % 4 === 0) { o[0] = x0 + w * ((c + t * .05) % 1); o[1] = B.y + B.h * (.75 + (b - .5) * .012); o[2] = 1; }
    } },
    // Two nodes that beat every 400 ms and talk to each other. The buttons stop the leader and bring it back
    interval: { dot: '#59D3EE', lit: '#FFD93B', moves: true, place: function (i, t) {
      var a = R[i * 4], b = R[i * 4 + 1], c = R[i * 4 + 2], k = i % 2, n = pair;
      if (i % 6 === 0) {   // the exchange between them
        var back = i % 12 === 0, u = (a + t * .32) % 1; if (back) u = 1 - u;
        var bow = (back ? 1 : -1) * B.h * .17 * Math.sin(u * Math.PI);
        o[0] = mix(n.x[0], n.x[1], u) + (b - .5) * 7;
        o[1] = mix(n.y[0], n.y[1], u) + bow + (c - .5) * 7;
        o[2] = 1; o[3] = 2.8;
        var gone = Math.max(PAIR.off[0], PAIR.off[1]);
        if (gone > 0) {   // one node stopped: the other keeps sending prices out
          var live = PAIR.off[0] > PAIR.off[1] ? 1 : 0, out = (a + t * .4) % 1, far = n.r * (1.05 + out * (n.flat ? .35 : narrow ? .2 : .5));
          var way = (live && !n.flat ? -1 : 1) * 1.571 + (b - .5) * 4.2;   // every way except over the node's name
          o[0] = mix(o[0], n.x[live] + Math.cos(way) * far, gone); o[1] = mix(o[1], n.y[live] + Math.sin(way) * far, gone);
          o[3] = mix(2.8, 3.2 * (1 - out), gone);
        }
        return;
      }
      var off = PAIR.off[k], ring = c < .42;
      var angle = a * 6.283 + t * (.12 + .1 * b) * (k ? 1 : -1), radius = n.r * beat[k] * (ring ? 1 + (b - .5) * .05 : Math.sqrt(b) * .8);
      var x = Math.cos(angle) * radius, y = Math.sin(angle) * radius;
      if (off > 0 && !ring) {   // a stopped node: its dots sink to the bottom of the circle
        var low = n.r * (.5 + .42 * Math.sqrt(b)), half = Math.sqrt(Math.max(0, n.r * n.r * .85 - low * low));
        x = mix(x, (2 * a - 1) * half, off); y = mix(y, low, off);
      }
      o[0] = n.x[k] + x; o[1] = n.y[k] + y;
      o[2] = ring ? PAIR.lead[k] : 0; o[3] = (narrow ? 2 : 3) * (1 - .4 * off);
    } },
    // Career: one layer per job
    career: { dot: '#4A9AB0', lit: '#E0442A', moves: false, place: function (i) {
      var j = JOBS[jobOf[i]], n = i - j.first;
      o[0] = B.x + (n % layers.cols + .5) * layers.gap; o[1] = j.y + (Math.floor(n / layers.cols) + .5) * j.step;
      o[2] = j.act; o[3] = layers.gap * (.66 + .2 * j.act);
    } },
    // 832 of 1,000 points. Five dots lie on each point, so all of them have a place
    ai: { dot: '#59D3EE', lit: '#FFD93B', moves: false, place: function (i) {
      var k = i % 1000, c = points.at[k] || [0, 0];
      o[0] = c[0]; o[1] = c[1]; o[2] = k < 832 ? 1 : 0; o[3] = points.step * (k < 832 ? .62 : .16);
    } },
    // Contact: an @ sign
    contact: { dot: '#03212B', lit: '#FFFFFF', moves: true, place: function (i, t) {
      var p = glyph[i % glyph.length] || [.5, .5], s = Math.min(B.w, B.h * 1.05), w = Math.sin(t * 1.3 + p[0] * 7 + p[1] * 4) * s * .006;
      o[0] = B.x + (B.w - s) / 2 + p[0] * s + (R[i * 4] - .5) * 4 + w;
      o[1] = B.y + (B.h - s) / 2 + p[1] * s + (R[i * 4 + 1] - .5) * 4 + w;
      o[2] = i % 11 === 0 ? 1 : 0; o[3] = narrow ? 2.4 : 4;
    } }
  };
  function rgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16) / 255; }); }
  var ROWS = scenes.map(function (s) {   // the same rows in page order
    var row = SCENES[s.id];
    return { place: row.place, moves: row.moves, dot: rgb(row.dot), lit: rgb(row.lit), ink: getComputedStyle(s).color };
  });

  // Labels beside the dots; x and y are fractions of the stage box
  var LABELS = [];
  function label(scene, x, y, html, centre) {
    var el = document.createElement('div');
    el.className = 'lb'; el.innerHTML = html; labels.appendChild(el);
    LABELS.push({ scene: scene, x: x, y: y, el: el, dx: '0', dy: centre ? '-50%' : '0' });
    return LABELS[LABELS.length - 1];
  }
  $$('.flow li').forEach(function (li, k) { label(IDX.architecture, 0, k / 4, '<b>' + li.querySelector('b').innerHTML + '</b>' + li.querySelector('span:not([lang])').innerHTML, true); });
  JOBS.forEach(function (j) {
    var l = label(IDX.career, 0, 0, j.name);
    j.label = l.el; l.el.classList.add('job-name'); l.dy = '-100%';
    l.at = function () { return [BOXES[IDX.career].x, j.y - (narrow ? 3 : 7)]; };
  });

  // Node names: above A and below B, or above both on low phone screens
  var nodeLabels = [0, 1].map(function (k) {
    var l = label(IDX.interval, 0, 0, '', true);
    l.el.style.textAlign = 'center'; l.dx = '-50%';
    l.at = function () { var n = pair; return [n.x[k], n.y[k] + (k && !n.flat ? 1 : -1) * (n.r * 1.08 + (narrow ? 11 : 20))]; };
    return l.el;
  });
  var SAY = {
    ok: ['Both nodes are up. The leader takes the median.', '2つとも動いています。リーダーが中央値を算出します。'],
    stop: ['The leader stopped. The other node takes over and keeps serving prices.', 'リーダーが停止。もう片方が引き継ぎ、価格の配信を続けます。']
  };
  function both(t) { return '<span lang="en">' + t[0] + '</span><span lang="ja">' + t[1] + '</span>'; }
  function setPair(mode) {
    if (mode === 'stop' && PAIR.mode !== 'stop') { PAIR.stopped = PAIR.leader; PAIR.leader = 1 - PAIR.leader; }   // the other one takes over, and stays leader afterwards
    if (mode !== 'stop') PAIR.stopped = -1;
    PAIR.mode = mode;
    $$('[data-try]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.try === mode)); });
    document.querySelector('.say').innerHTML = both(SAY[mode]);
    nodeLabels.forEach(function (el, k) {
      var role = PAIR.stopped === k ? ['stopped', '停止中'] : PAIR.leader === k ? ['leader', 'リーダー'] : null;
      el.innerHTML = both(['Node ' + 'AB'[k] + (role ? ' · ' + role[0] : ''), 'ノード' + 'AB'[k] + (role ? '・' + role[1] : '')]);
    });
    redraw();
  }
  $$('[data-try]').forEach(function (b) { b.addEventListener('click', function () { setPair(b.dataset.try); }); });

  function readGlyph() {
    var c = document.createElement('canvas'), n = 220, g = c.getContext('2d', { willReadFrequently: true });
    c.width = c.height = n;
    g.font = '800 215px Onest, sans-serif'; g.textAlign = 'center';
    var m = g.measureText('@');
    g.fillText('@', n / 2, n / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    var data = g.getImageData(0, 0, n, n).data, pts = [];
    for (var i = 0; i < n * n; i++) if (data[i * 4 + 3] > 128) pts.push([(i % n) / n, Math.floor(i / n) / n]);
    for (var k = pts.length - 1; k > 0; k--) { var j = Math.floor(R[k % R.length] * (k + 1)), s = pts[k]; pts[k] = pts[j]; pts[j] = s; }
    glyph = pts;
  }

  // ----- WebGL: draws the points, nothing else. Without it the page is simply text on colour -----
  var gl = canvas.getContext('webgl', { antialias: false, depth: false }), uniform = {}, buf = new Float32Array(N * 4);
  function setupGL() {
    if (!gl) return;
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, 'attribute vec4 a;uniform vec2 r;uniform float d;varying float h,w;void main(){h=a.z;gl_Position=vec4(a.x/r.x*2.-1.,1.-a.y/r.y*2.,0.,1.);w=max(1.5,a.w*d);gl_PointSize=w;}'],
     [gl.FRAGMENT_SHADER, 'precision mediump float;varying float h,w;uniform vec3 c,e,C,E;uniform float q;void main(){float a=1.-smoothstep(.5-min(.14,1.5/w),.5,length(gl_PointCoord-.5));gl_FragColor=vec4((gl_FragCoord.y>q?mix(c,e,h):mix(C,E,h))*a,a);}']
    ].forEach(function (s) { var x = gl.createShader(s[0]); gl.shaderSource(x, s[1]); gl.compileShader(x); gl.attachShader(p, x); });
    gl.linkProgram(p); gl.useProgram(p);
    ['r', 'd', 'c', 'e', 'C', 'E', 'q'].forEach(function (u) { uniform[u] = gl.getUniformLocation(p, u); });
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
    var at = gl.getAttribLocation(p, 'a');
    gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 4, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); });
  canvas.addEventListener('webglcontextrestored', function () { setupGL(); resize(); });

  // On phones the dots sit above the text: how high the text of a pinned scene starts, in a window S high
  function textTop(scene, S) {
    var t = scene.querySelector('.t'), foot = scene.id === 'contact' ? document.querySelector('footer').offsetHeight : 0;
    return S - 30 - foot - (t.lastElementChild.getBoundingClientRect().bottom - t.firstElementChild.getBoundingClientRect().top);
  }
  // Reading a DOMRect calls into the browser each time, too slow once per dot: copy it
  function plain(r) { return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }; }
  // Where the text of a scene is now
  function textBox(scene) { var r = document.createRange(); r.selectNodeContents(scene.firstElementChild); return plain(r.getBoundingClientRect()); }
  function outside(r, x, y) { return Math.max(r.left - x, x - r.right, r.top - y, y - r.bottom); }   // distance to a box, negative inside it
  var CLEAR = 26;   // empty space kept around the text, in px
  // Fill box B with n cells, row by row and as large as fits, leaving the holes empty
  function layCells(B, holes, n) {
    for (var cell = Math.sqrt(B.w * B.h / n), cells = []; cell > .5; cell *= .995) {
      var cols = Math.floor(B.w / cell), x0 = B.x + (B.w - cols * cell) / 2;
      cells = [];
      for (var y = B.y + cell / 2; y + cell / 2 <= B.y + B.h; y += cell) for (var c = 0; c < cols; c++) {
        var x = x0 + (c + .5) * cell;
        if (holes.every(function (h) { return outside(h, x, y) >= Math.max(CLEAR, cell * .7); })) cells.push([x, y]);
      }
      if (cells.length >= n) break;
    }
    return { at: cells, step: cell };
  }
  function resize() {
    W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2); narrow = W <= 860;
    canvas.width = W * dpr; canvas.height = H * dpr;
    if (gl) gl.viewport(0, 0, canvas.width, canvas.height);
    var top = narrow ? document.getElementById('nav').offsetHeight + 16 : H * .13;
    BOXES = scenes.map(function () { return { x: W * .5, y: top, w: W * .46, h: H * .76 }; });
    if (narrow) {
      var pin = getComputedStyle(scenes[IDX.top].firstElementChild), S = parseFloat(pin.minHeight) + parseFloat(pin.marginBottom) || H;   // 100svh (the margin takes --under off): does not change when the browser's bars slide away
      var tall = Math.max(190, S * .47 - top);   // long text scrolls over the dots, so they need not make room for it
      BOXES = scenes.map(function (s) {
        return { x: 20, y: top, w: W - 40, h: s.matches('.long, #architecture') ? tall : Math.max(s.id === 'ai' ? 36 : 90, textTop(s, S) - 14 - top) };   // the score must show whole, however small
      });
      BOXES[IDX.impact].h = BOXES[IDX.after].h = Math.min(BOXES[IDX.impact].h, BOXES[IDX.after].h);   // the same dots stay in place from ~5 s to -85%
      root.style.setProperty('--stage', Math.round(top + tall + 26) + 'px');
    }
    pair = nodes(BOXES[IDX.interval]);
    var holes = [], examHoles = [];
    if (!narrow) {   // ~5 s fills the whole window around its text, so the fall to -85% empties it
      var under = document.getElementById('nav').offsetHeight;
      BOXES[IDX.impact] = BOXES[IDX.after] = { x: 0, y: under, w: W, h: H - under };
      BOXES[IDX.ai] = { x: 0, y: under, w: W, h: scenes[IDX.ai].firstElementChild.offsetHeight - under };
      var hole = function (s) {   // a text as it stands when pinned, out to the left edge
        var r = textBox(s), top = s.firstElementChild.getBoundingClientRect().top;
        return { left: 0, right: r.right, top: r.top - top, bottom: r.bottom - top };
      };
      holes = [hole(scenes[IDX.impact]), hole(scenes[IDX.after]), plain(motionBtn.getBoundingClientRect())]; examHoles = [hole(scenes[IDX.ai])];
    }
    ms = layCells(BOXES[IDX.impact], holes, N); points = layCells(BOXES[IDX.ai], examHoles, 1000);
    redraw();
  }

  // Which scene is on screen: 2 = scene 2, 2.5 = halfway to scene 3. Changes happen around section edges.
  function position() {
    var mid = H * .5, half = H * .35;
    if (bands.length && bands[0].getBoundingClientRect().top <= 0) return scenes.length - 1;   // switch to the last scene while the bands hide the stage
    for (var i = 0; i < scenes.length - 1; i++) {
      var edge = scenes[i + 1].getBoundingClientRect().top;
      if (edge > mid + half) return i;
      if (edge > mid - half) return i + (mid + half - edge) / (2 * half);
    }
    return scenes.length - 1;
  }
  // ----- Nav: active link, and a background that matches what is under it -----
  var nav = document.getElementById('nav'), links = $$('.nav-links a'), themeMeta = document.querySelector('meta[name="theme-color"]'), wasUnder = null, grounds = $$('.scene, .band, #languages');
  var targets = $$('main [id]').filter(function (el) { return el.matches('section'); });
  var NAV_FOR = { impact: 'impact', after: 'impact', architecture: 'architecture', interval: 'architecture', career: 'career', ai: 'ai', stack: 'stack', about: 'about', languages: 'stack', contact: 'contact' };
  function updateNav() {
    var here = '', under = null;
    targets.forEach(function (el) { if (el.getBoundingClientRect().top <= H * .45) here = NAV_FOR[el.id]; });
    links.forEach(function (a) {
      var on = a.getAttribute('href') === '#' + here;
      if (on !== a.classList.contains('active')) { a.classList.toggle('active', on); if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }
    });
    grounds.forEach(function (g) { if (g.id === 'languages' && !narrow) return;   // beside the skills there, below them on phones
      if (!under || g.getBoundingClientRect().top <= 24) under = g; });
    if (under !== wasUnder) {
      wasUnder = under;
      var s = getComputedStyle(under), ground = under.matches('.scene') ? s.getPropertyValue('--bg').trim() : s.backgroundColor;
      nav.style.setProperty('--nav-bg', ground); nav.style.setProperty('--nav-ink', s.color);
      if (themeMeta) themeMeta.setAttribute('content', ground);
    }
  }

  // ----- Frame -----
  var cur = 0, last = 0, queued = false, resting = false;
  function redraw() { if (!queued) { queued = true; requestAnimationFrame(frame); } }
  function covered() {   // the solid bands hide the whole stage
    return bands.length && bands[0].getBoundingClientRect().top <= 0 && bands[bands.length - 1].getBoundingClientRect().bottom >= H;
  }
  function frame(now) {
    queued = false; calmNow = still.matches;
    if (resting) last = now;   // waking up: the time spent resting does not count
    var dt = Math.min(.05, (now - last) / 1000 || 0), goal = position(), hidden = covered();
    last = now;
    if (!calmNow) time += dt;
    cur = calmNow || Math.abs(goal - cur) > 1.6 || Math.max(goal, cur) > scenes.length - 2 ? goal : cur + (goal - cur) * Math.min(1, dt * 7);
    if (Math.abs(goal - cur) < .001) cur = goal;   // the last scene lies behind the bands: no flight to it or back
    var a = Math.min(scenes.length - 1, Math.floor(cur)), b = Math.min(scenes.length - 1, a + 1), f = cur - a;

    opening = false;
    if (a === IDX.career || b === IDX.career) {   // the job at reading height is highlighted, in the text and in the dots
      var line = H * (narrow ? .7 : .5), best = Infinity;
      JOBS.forEach(function (j, k) { var r = j.el.getBoundingClientRect(), d = Math.max(r.top - line, line - r.bottom, 0); if (d < best) { best = d; activeJob = k; } });
      JOBS.forEach(function (j, k) {
        var on = k === activeJob;
        j.el.classList.toggle('on', on); j.label.classList.toggle('on', on);
        j.act = settle(j.act, +on, calmNow ? 1 : Math.min(1, dt * 7)); if (j.act !== +on) opening = true;
      });
      layOut(BOXES[IDX.career]);
    }

    // Colours belong to the ground under a dot: above the edge of the next scene, or below it
    var tops = scenes.map(function (s) { return s.getBoundingClientRect().top; }), up = 0;
    tops.forEach(function (y, i) { if (y <= 0) up = i; });
    // On phones the text of the last scene covers the top, so the dots come up with the next one. #after keeps the dots of #impact in place
    // The exam score scrolls away with its text
    var rise = function (k) { return k === IDX.ai && tops[IDX.ai] < 0 ? tops[IDX.ai] : narrow && k !== IDX.after ? Math.max(0, tops[k]) : 0; }, riseA = rise(a), riseB = rise(b);
    var down = Math.min(scenes.length - 1, up + 1), edge = down > up ? tops[down] : H;
    updateNav();

    movePair(calmNow ? 1 : Math.min(1, dt * 6));
    if (gl && !hidden) {
      var texts = !narrow && (a < IDX.architecture || a === IDX.ai || b === IDX.ai && f > 0) ? [textBox(scenes[a]), textBox(scenes[b])] : [];   // around the full-window scenes, dots shrink away where text passes
      [0, 1].forEach(function (k) { beat[k] = calmNow ? 1 : 1 + .075 * Math.exp(-(time % .4) * 10) * (1 - PAIR.off[k]); });
      for (var i = 0; i < N; i++) {
        var n = i * 4, m = f > 0 ? ease(0, 1, f * 1.6 - R[n + 3] * .6) : 0;   // every dot leaves at its own moment, on a slightly bent path
        if (m < 1) { B = BOXES[a]; ROWS[a].place(i, time); o[1] += riseA; } else { B = BOXES[b]; ROWS[b].place(i, time); o[1] += riseB; }
        var x = o[0], y = o[1], h = o[2], s = o[3];
        if (m > 0 && m < 1) {
          var bend = Math.sin(m * Math.PI) * (a === IDX.impact ? 6 : 46);
          B = BOXES[b]; ROWS[b].place(i, time); o[1] += riseB;
          x = mix(x, o[0], m) + BEND[i * 2] * bend;
          y = mix(y, o[1], a === IDX.impact ? m * m : m) + BEND[i * 2 + 1] * bend;
          h = mix(h, o[2], m); s = mix(s, o[3], m);
        }
        for (var k = 0; k < texts.length; k++) s *= 1 - (1 - ease(4, CLEAR, outside(texts[k], x, y))) * (a ? 1 : Math.min(1, m * 6));   // the hero's own streams may touch the name
        if (texts.length && s < 1) x = -99;   // the shader draws nothing smaller than 1.5 px
        buf[n] = x; buf[n + 1] = y; buf[n + 2] = h; buf[n + 3] = s;
      }
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uniform.r, W, H); gl.uniform1f(uniform.d, dpr); gl.uniform1f(uniform.q, (H - edge) * dpr);
      gl.uniform3fv(uniform.c, ROWS[up].dot); gl.uniform3fv(uniform.e, ROWS[up].lit); gl.uniform3fv(uniform.C, ROWS[down].dot); gl.uniform3fv(uniform.E, ROWS[down].lit);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf); gl.drawArrays(gl.POINTS, 0, N);
    }
    LABELS.forEach(function (l) {
      var v = gl ? clamp(1 - Math.abs(cur - l.scene) * 2.6) : 0, B = BOXES[l.scene];
      l.el.style.opacity = v;
      if (!v) return;
      var at = l.at ? l.at() : [B.x + l.x * B.w, B.y + l.y * B.h];
      at[1] += rise(l.scene);
      l.el.style.color = ROWS[at[1] < edge ? up : down].ink;
      l.el.style.transform = 'translate(' + at[0] + 'px,' + at[1] + 'px) translate(' + l.dx + ',' + l.dy + ')';
    });
    motionBtn.classList.toggle('off', !!hidden);
    resting = calmNow || cur === goal && (hidden || !ROWS[a].moves && !(f > 0 && ROWS[b].moves) && !opening);   // nothing left to move: stop until redraw() is called
    if (!resting) redraw();
  }

  // Career: a click on a layer goes to its job. The layers are behind the page, so the empty part of the section takes the click
  var career = document.getElementById('career');
  function jobAt(e) {
    var B = BOXES[IDX.career], y = e.clientY - (narrow ? Math.max(0, career.getBoundingClientRect().top) : 0);
    if (!gl || Math.abs(cur - IDX.career) > .3 || e.clientX < B.x || e.clientX > B.x + B.w || e.target !== career && e.target !== career.firstElementChild) return;
    return JOBS.filter(function (j) { return y >= j.top && y < j.end; })[0];
  }
  var pressed;   // a drag that selects text can end on a layer: only a press that started there counts
  career.addEventListener('pointerdown', function (e) { pressed = jobAt(e); });
  career.addEventListener('click', function (e) { var j = jobAt(e); if (j && j === pressed) j.el.scrollIntoView(); });
  function hover(over) {
    career.style.cursor = over ? 'pointer' : '';
    JOBS.forEach(function (j) { j.label.classList.toggle('over', j === over); });
  }
  career.addEventListener('pointermove', function (e) { hover(jobAt(e)); }, { passive: true });
  career.addEventListener('pointerleave', function () { hover(); });
  addEventListener('scroll', function () { hover(); }, { passive: true });   // the layers move under a pointer that stands still
  addEventListener('scroll', redraw, { passive: true });
  addEventListener('resize', resize);
  if (window.ResizeObserver) new ResizeObserver(redraw).observe(document.body);   // opening a list moves the scenes without a scroll
  calm.addEventListener('change', redraw);
  if (gl) root.classList.add('dots');
  setPair('ok');
  setupGL(); resize(); readGlyph(); cur = position();
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', resize);   // text heights change with the font
  if (document.fonts) document.fonts.load('800 215px Onest').then(function () { readGlyph(); resize(); }).catch(function () {});
})();
