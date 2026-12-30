// Shared by the two pages and loaded before index.js / stories.js. A page calls site.start() once
var site = (function () {
  'use strict';
  var root = document.documentElement;
  function $$(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function mix(a, b, k) { return a + (b - a) * k; }
  function ease(a, b, v) { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); }
  // n fixed numbers from 0 to 1, from a seeded generator so the page looks the same on every visit
  function random(n) {
    var list = new Float32Array(n), seed = 7;
    for (var i = 0; i < n; i++) { seed = seed * 16807 % 2147483647; list[i] = seed / 2147483647; }
    return list;
  }

  // The @ sign of the contact scenes, read from the font: points from 0 to 1, in mixed order
  function glyph() {
    var c = document.createElement('canvas'), n = 220, g = c.getContext('2d', { willReadFrequently: true });
    c.width = c.height = n;
    g.font = '800 215px Onest, sans-serif'; g.textAlign = 'center';
    var m = g.measureText('@');
    g.fillText('@', n / 2, n / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    var data = g.getImageData(0, 0, n, n).data, pts = [];
    for (var i = 0; i < n * n; i++) if (data[i * 4 + 3] > 128) pts.push([(i % n) / n, Math.floor(i / n) / n]);
    var R = random(pts.length);
    for (var k = pts.length - 1; k > 0; k--) { var j = Math.floor(R[k] * (k + 1)), s = pts[k]; pts[k] = pts[j]; pts[j] = s; }
    return pts;
  }

  // Motion stops for the OS setting "reduce motion" and for the pause button
  var calm = matchMedia('(prefers-reduced-motion: reduce)'), paused = saved('motion') === 'off';
  function saved(key) { try { return localStorage.getItem(key); } catch (e) {} }   // some browsers block it
  function isStill() { return calm.matches || paused; }

  // titles: { en, ja } for the browser tab. resize: called when the language changes the layout. redraw: called when motion stops or starts
  function start(titles, resize, redraw) {
    // English aria-label / title are in the HTML; data-aria-ja / data-title-ja hold the Japanese
    var labelled = $$('[data-aria-ja], [data-title-ja]').map(function (el) { return { el: el, aria: el.getAttribute('aria-label'), title: el.getAttribute('title') }; });
    function setLang(l) {
      root.lang = l;
      document.title = titles[l];
      $$('[data-set-lang]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.setLang === l)); });
      labelled.forEach(function (x) {
        var ja = x.el.dataset;
        if (ja.ariaJa) x.el.setAttribute('aria-label', l === 'ja' ? ja.ariaJa : x.aria);
        if (ja.titleJa) x.el.setAttribute('title', l === 'ja' ? ja.titleJa : x.title);
      });
    }
    setLang(root.lang === 'ja' ? 'ja' : 'en');
    $$('[data-set-lang]').forEach(function (b) {
      b.addEventListener('click', function () {
        try { localStorage.setItem('lang', b.dataset.setLang); } catch (e) {}
        change(b.dataset.setLang);
      });
    });
    function change(l) {
      setLang(l); resize();
      if (/[?&]lang=/.test(location.search)) history.replaceState(null, '', location.pathname + location.hash);   // the link's language no longer applies
    }

    var button = document.getElementById('motion');
    button.setAttribute('aria-pressed', String(paused));
    button.addEventListener('click', function () {
      paused = !paused;
      button.setAttribute('aria-pressed', String(paused));
      try { localStorage.setItem('motion', paused ? 'off' : 'on'); } catch (e) {}
      redraw();
    });
    calm.addEventListener('change', redraw);

    // Back from the other page, this one wakes up as it was left: take over what was chosen there
    addEventListener('pageshow', function (e) {
      if (!e.persisted) return;
      var l = saved('lang'), motion = saved('motion'), was = paused;
      if ((l === 'en' || l === 'ja') && l !== root.lang) change(l);
      if (motion) paused = motion === 'off';
      if (paused !== was) { button.setAttribute('aria-pressed', String(paused)); redraw(); }
    });

    // Smooth scrolling starts once the page and its fonts are in (see html.ready in site.css)
    Promise.all([document.fonts && document.fonts.ready, new Promise(function (loaded) { if (document.readyState === 'complete') loaded(); else addEventListener('load', loaded); })])
      .then(function () { setTimeout(function () { root.classList.add('ready'); }); });

    // Scrolling down folds the links of the phone nav away, scrolling up brings them back
    var nav = document.getElementById('nav'), from = scrollY;
    addEventListener('scroll', function () {
      if (Math.abs(scrollY - from) < 8) return;
      nav.classList.toggle('folded', scrollY > from && scrollY > 120);
      from = scrollY;
    }, { passive: true });
  }

  return { $$: $$, clamp: clamp, mix: mix, ease: ease, random: random, glyph: glyph, isStill: isStill, start: start };
})();
