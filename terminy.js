/* Free hours. MAKIETA = false on the live site: no hour is shown anywhere until the real availability
   from the booking tool (Zencal) is plugged into pobierzTerminy(). MAKIETA = true: made-up hours for design work.
   Deterministic from today's date, no network. Replace the body of pobierzTerminy()
   with the real source (the booking tool's availability) and keep the same shape.

   A term is { id, start, koniec, ekspert } where id is local time "YYYY-MM-DDTHH:MM"
   (safe to put in a URL), start/koniec are Date objects in the visitor's local time. */
(function (root) {
  'use strict';

  var DLUGOSC_MIN = 60;          // one conversation
  var WYPRZEDZENIE_H = 48;       // earliest bookable: 48 hours from now
  var OKNO_DNI = 42;             // six weeks ahead
  var MAKIETA = false;

  // Each person's regular hours ("dyżury"): weekday (1 = Monday) -> start times.
  var DYZURY = {
    'piotr-bombol':     { 2: ['10:00', '11:30'], 4: ['14:00', '15:30'], 5: ['9:00'] },
    'bartek-lechowski': { 1: ['13:00', '14:30'], 3: ['9:00', '10:30'], 4: ['16:00'] },
    'tomasz-kerber':    { 2: ['14:00', '15:30'], 3: ['13:00'], 5: ['10:00', '11:30'] }
  };
  var DOMYSLNE = { 2: ['10:00'], 4: ['14:00'] };

  // Public holidays (month-day) that fall on fixed dates; enough for a mock.
  var SWIETA = ['01-01', '01-06', '05-01', '05-03', '08-15', '11-01', '11-11', '12-24', '12-25', '12-26'];

  var DNI_KROTKIE = ['niedz.', 'pon.', 'wt.', 'śr.', 'czw.', 'pt.', 'sob.'];
  var DNI_DLUGIE = ['niedziela', 'poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota'];
  var MIESIACE_DOP = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];

  // English pages (lang="en") get English day and month names and the price in euro.
  var EN = document.documentElement.getAttribute('lang') === 'en';
  if (EN) {
    DNI_KROTKIE = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    DNI_DLUGIE = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    MIESIACE_DOP = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  }

  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function dzienId(d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function terminId(d) { return dzienId(d) + 'T' + p2(d.getHours()) + ':' + p2(d.getMinutes()); }

  // Small stable hash so "already taken" hours do not change between page loads.
  function hash(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0) / 4294967295;
  }

  function pobierzTerminy(slug, teraz) {
    if (!MAKIETA) return [];
    teraz = teraz || new Date();
    var wzor = DYZURY[slug] || DOMYSLNE;
    var najwczesniej = new Date(teraz.getTime() + WYPRZEDZENIE_H * 3600 * 1000);
    var wynik = [];
    for (var i = 0; i <= OKNO_DNI; i++) {
      var dzien = new Date(teraz.getFullYear(), teraz.getMonth(), teraz.getDate() + i);
      var godziny = wzor[dzien.getDay()];
      if (!godziny) continue;
      if (SWIETA.indexOf(p2(dzien.getMonth() + 1) + '-' + p2(dzien.getDate())) !== -1) continue;
      for (var j = 0; j < godziny.length; j++) {
        var hm = godziny[j].split(':');
        var start = new Date(dzien.getFullYear(), dzien.getMonth(), dzien.getDate(), +hm[0], +hm[1]);
        if (start < najwczesniej) continue;
        // Nearer hours are more often taken: about half in the first week, a fifth later.
        var zajete = hash(slug + '|' + terminId(start)) < (i < 8 ? 0.5 : i < 15 ? 0.35 : 0.2);
        if (zajete) continue;
        wynik.push({
          id: terminId(start),
          start: start,
          koniec: new Date(start.getTime() + DLUGOSC_MIN * 60000),
          ekspert: slug
        });
      }
    }
    return wynik;
  }

  function znajdz(slug, id) {
    var t = pobierzTerminy(slug);
    for (var i = 0; i < t.length; i++) if (t[i].id === id) return t[i];
    return null;
  }

  function najblizsze(slug, ile) { return pobierzTerminy(slug).slice(0, ile || 3); }

  function poniedzialek(d) {
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
    return x;
  }

  /* Weeks with working days Monday to Friday, each day holding the given terms.
     terminy: array of terms (from one or several people). Empty weeks are skipped. */
  function tygodnie(terminy) {
    var mapa = {}, kolejnosc = [];
    terminy.forEach(function (t) {
      var pon = poniedzialek(t.start), klucz = dzienId(pon);
      if (!mapa[klucz]) {
        var dni = [];
        for (var k = 0; k < 5; k++) {
          var dd = new Date(pon.getFullYear(), pon.getMonth(), pon.getDate() + k);
          dni.push({ id: dzienId(dd), data: dd, terminy: [] });
        }
        mapa[klucz] = { id: klucz, od: pon, do: dni[4].data, dni: dni };
        kolejnosc.push(klucz);
      }
      var idx = (t.start.getDay() + 6) % 7;
      if (idx < 5) mapa[klucz].dni[idx].terminy.push(t);
    });
    kolejnosc.sort();
    return kolejnosc.map(function (k) { return mapa[k]; });
  }

  var format = {
    godzina: function (d) { return d.getHours() + ':' + p2(d.getMinutes()); },                    // 10:00
    zakres: function (t) { return format.godzina(t.start) + '-' + format.godzina(t.koniec); },    // 10:00-11:00
    dzienKrotki: function (d) { return DNI_KROTKIE[d.getDay()] + ' ' + d.getDate() + '.' + p2(d.getMonth() + 1); },   // wt. 17.11
    dzienSkrot: function (d) { return DNI_KROTKIE[d.getDay()]; },                                 // wt.
    dzienNazwa: function (d) { return DNI_DLUGIE[d.getDay()]; },                                  // wtorek
    data: function (d) { return d.getDate() + ' ' + MIESIACE_DOP[d.getMonth()]; },                // 17 listopada
    dzienDlugi: function (d) { return DNI_DLUGIE[d.getDay()] + ', ' + d.getDate() + ' ' + MIESIACE_DOP[d.getMonth()]; }, // wtorek, 17 listopada
    tydzien: function (w) {                                                                       // 16-20 listopada / 30 listopada - 4 grudnia
      if (w.od.getMonth() === w.do.getMonth()) return w.od.getDate() + '-' + w.do.getDate() + ' ' + MIESIACE_DOP[w.do.getMonth()];
      return w.od.getDate() + ' ' + MIESIACE_DOP[w.od.getMonth()] + ' - ' + w.do.getDate() + ' ' + MIESIACE_DOP[w.do.getMonth()];
    },
    termin: function (t) { return format.dzienDlugi(t.start) + ', ' + format.zakres(t); },        // wtorek, 17 listopada, 10:00-11:00
    kwota: function (n) { return EN ? 'EUR ' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') : String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' zł'; } // 1 000 zł, EUR 200
  };

  root.AICH_TERMINY = {
    pobierzTerminy: pobierzTerminy,
    najblizsze: najblizsze,
    znajdz: znajdz,
    tygodnie: tygodnie,
    format: format,
    DLUGOSC_MIN: DLUGOSC_MIN
  };
})(typeof window !== 'undefined' ? window : globalThis);
