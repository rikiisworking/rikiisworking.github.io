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

  // Motion stops for the OS setting "reduce motion" and for the pause button
  var calm = matchMedia('(prefers-reduced-motion: reduce)'), paused = false;
  try { paused = localStorage.getItem('motion') === 'off'; } catch (e) {}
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
        setLang(b.dataset.setLang);
        try { localStorage.setItem('lang', b.dataset.setLang); } catch (e) {}
        resize();
        if (/[?&]lang=/.test(location.search)) history.replaceState(null, '', location.pathname + location.hash);   // the link's language no longer applies
      });
    });

    var button = document.getElementById('motion');
    button.setAttribute('aria-pressed', String(paused));
    button.addEventListener('click', function () {
      paused = !paused;
      button.setAttribute('aria-pressed', String(paused));
      try { localStorage.setItem('motion', paused ? 'off' : 'on'); } catch (e) {}
      redraw();
    });
    calm.addEventListener('change', redraw);
  }

  return { $$: $$, clamp: clamp, mix: mix, ease: ease, random: random, isStill: isStill, start: start };
})();
