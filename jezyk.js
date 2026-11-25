/* AI Clinic Hours: the language version (pl, en), shared by every page. Loaded in the head, before the first paint.
   Which language shows, in order: ?lang=pl|en in the address > the visitor's pick from the switch in the header
   (localStorage 'aich-jezyk') > the browser's languages (the first of Polish or English in navigator.languages;
   neither = English) > the page itself. When another language wins, the page moves at once to the same page in that
   language (<html data-jezyk-alt>, a relative address), keeping the other parameters (?motyw=) and the #hash.
   It never moves inside the site (a same-site referrer: the visitor got here by clicking), for search engine robots,
   or on a page without a counterpart. The switch (.jezyk-przelacznik) remembers the pick; picking the language the
   browser asks for anyway clears it, so the site follows the browser again. Opened as a local file (where some
   browsers keep storage per file and send no referrer), the language also rides on the links between the pages. */
(function () {
  'use strict';
  var d = document.documentElement;
  var KLUCZ = 'aich-jezyk';
  var ten = d.lang === 'en' ? 'en' : 'pl';
  var alt = d.getAttribute('data-jezyk-alt');
  var plik = location.protocol === 'file:';
  var STRONA = /^((\.\.\/)*)(en\/)?((eksperci|experts)\/)?[a-z0-9-]+\.html([?#]|$)/;

  function przegladarka() {
    var l = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ''];
    for (var i = 0; i < l.length; i++) {
      var k = String(l[i]).toLowerCase().slice(0, 2);
      if (k === 'pl' || k === 'en') return k;
    }
    return 'en';
  }
  function zAdresu() { var m = /[?&]lang=(pl|en)(?=&|$)/.exec(location.search); return m ? m[1] : null; }
  function zapisany() {
    try { var v = localStorage.getItem(KLUCZ); return v === 'pl' || v === 'en' ? v : null; } catch (e) { return null; }
  }
  /* href with lang=<m> set (or removed when m is null); the other parameters and the #hash stay */
  function zJezykiem(href, m) {
    var i = href.indexOf('#'), hash = i < 0 ? '' : href.slice(i), reszta = i < 0 ? href : href.slice(0, i);
    var j = reszta.indexOf('?'), sciezka = j < 0 ? reszta : reszta.slice(0, j);
    var czesci = (j < 0 ? '' : reszta.slice(j + 1)).split('&').filter(function (p) { return p && p.indexOf('lang=') !== 0; });
    if (m) czesci.push('lang=' + m);
    return sciezka + (czesci.length ? '?' + czesci.join('&') : '') + hash;
  }

  /* 1. before the first paint: move to the other language when it wins */
  (function () {
    if (!alt) return;
    var chce = zAdresu() || zapisany();
    if (!chce) {
      if (/bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit/i.test(navigator.userAgent)) return;
      var r = document.referrer;
      if (r && !plik) { try { if (new URL(r).host === location.host) return; } catch (e) {} }
      chce = przegladarka();
    }
    if (chce !== ten) location.replace(alt + location.search + location.hash);
  })();

  /* 2. the switch remembers the pick; on a local file every link between the pages keeps the language */
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('a[href]');
    if (!a) return;
    var h = a.getAttribute('href');
    if (a.classList.contains('jezyk-przelacznik')) {
      var m = a.getAttribute('hreflang') === 'en' ? 'en' : 'pl';
      try { if (m === przegladarka()) localStorage.removeItem(KLUCZ); else localStorage.setItem(KLUCZ, m); } catch (e) {}
      if (plik) a.setAttribute('href', zJezykiem(h, m));
    } else if (plik && STRONA.test(h)) {
      a.setAttribute('href', zJezykiem(h, ten));
    }
  }, true);
})();
