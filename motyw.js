/* Dyżury AI, round 7 v6: the colour version (granat = dark, jasny = light), shared by the main page and the profiles.
   Which one shows, in order: ?motyw=granat|jasny in the address > the visitor's own pick from the switch
   (localStorage 'aich-motyw', when the browser allows it) > the browser's setting (prefers-color-scheme) > granat.
   The inline script in each page's head sets data-motyw before the first paint with the same order; this file
   wires the switch in the header, keeps the theme on links between the pages when it came from the address
   (or when there is no shared storage: no localStorage, or the page opened as a local file), and follows a change of the browser
   setting while the visitor has not picked a theme. Picking the theme the browser asks for anyway clears the pick,
   so the page follows the browser again. */
(function () {
  'use strict';
  var root = document.documentElement;
  var KLUCZ = 'aich-motyw';
  var KOLOR = { granat: '#0F1932', jasny: '#F4EFE6' };
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;
  var przycisk = document.querySelector('.motyw-przelacznik');

  // opened as a local file, some browsers keep storage per file, so there the pick also rides on the links
  var pamiec = location.protocol !== 'file:' && (function () {
    try { localStorage.setItem(KLUCZ + '-t', '1'); localStorage.removeItem(KLUCZ + '-t'); return true; } catch (e) { return false; }
  })();
  function systemowy() { return mq && mq.matches ? 'jasny' : 'granat'; }
  function zAdresu() { var m = /[?&]motyw=(jasny|granat)(?=&|$)/.exec(location.search); return m ? m[1] : null; }
  function zapisany() {
    try { var v = localStorage.getItem(KLUCZ); return v === 'jasny' || v === 'granat' ? v : null; } catch (e) { return null; }
  }

  /* href with motyw=<m> set, or with motyw removed when m is null; the other parameters and the #hash stay */
  function zMotywem(href, m) {
    var i = href.indexOf('#'), hash = i < 0 ? '' : href.slice(i), reszta = i < 0 ? href : href.slice(0, i);
    var j = reszta.indexOf('?'), sciezka = j < 0 ? reszta : reszta.slice(0, j);
    var czesci = (j < 0 ? '' : reszta.slice(j + 1)).split('&').filter(function (p) { return p && p.indexOf('motyw=') !== 0; });
    if (m) czesci.push('motyw=' + m);
    return sciezka + (czesci.length ? '?' + czesci.join('&') : '') + hash;
  }
  var STRONA = /^((\.\.\/)*)(en\/)?((eksperci|experts)\/)?[a-z0-9-]+\.html([?#]|$)/;
  function linki() {
    var m = zAdresu();
    [].forEach.call(document.querySelectorAll('a[href]'), function (a) {
      var h = a.getAttribute('href');
      if (STRONA.test(h)) a.setAttribute('href', zMotywem(h, m));
    });
  }

  function ustaw(m) {
    root.setAttribute('data-motyw', m);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', KOLOR[m]);
    if (przycisk) {
      przycisk.setAttribute('aria-pressed', m === 'jasny' ? 'true' : 'false');
      var en = root.getAttribute('lang') === 'en';
      przycisk.setAttribute('title', m === 'jasny' ? (en ? 'Switch to the dark version' : 'Włącz ciemny wygląd') : (en ? 'Switch to the light version' : 'Włącz jasny wygląd'));
    }
  }

  if (przycisk) {
    przycisk.addEventListener('click', function () {
      var m = root.getAttribute('data-motyw') === 'jasny' ? 'granat' : 'jasny';
      var zaBrowserem = m === systemowy();
      try { if (zaBrowserem) localStorage.removeItem(KLUCZ); else localStorage.setItem(KLUCZ, m); } catch (e) {}
      // the address carries the theme only where it already did, or where nothing else can remember it
      var wAdresie = zaBrowserem ? null : ((zAdresu() || !pamiec) ? m : null);
      try { history.replaceState(history.state, '', zMotywem(location.href, wAdresie)); } catch (e) {}
      ustaw(m);
      linki();
    });
  }

  if (mq) {
    var zmiana = function () { if (!zAdresu() && !zapisany()) ustaw(systemowy()); };
    if (mq.addEventListener) mq.addEventListener('change', zmiana); else if (mq.addListener) mq.addListener(zmiana);
  }

  // links rendered later (or changed by other scripts) get the same treatment just before they are followed
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('a[href]');
    if (a && STRONA.test(a.getAttribute('href'))) a.setAttribute('href', zMotywem(a.getAttribute('href'), zAdresu()));
  }, true);

  ustaw(root.getAttribute('data-motyw') === 'jasny' ? 'jasny' : 'granat');
  linki();
})();
