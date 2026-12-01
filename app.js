/* Dyżury AI, round 7 v8 (v7; no price in the first-screen facts, a steady button width, the experts as a sideways row). Vanilla JS.
   State in the URL: ?motyw=granat|jasny (the colour; see motyw.js for the switch and the browser setting),
   ?naglowek=1|2, ?ekspert=piotr|bartek|tomasz (that face in front, no turning), ?obrot=0 (no turning), ?ty=2,
   ?warstwa=ja|zespol|procesy, ?pytanie=<matter id>,
   ?sprawa=<matter id with a sample note>.
   Without JS the page shows its resting state: navy version, the first expert, every text readable.
   Reused: questions and open-in-place answers from runda-6/pytania, the sheet and its five notes from
   runda-6/notatka, the experts' own-voice lines and tab handling from runda-6/twarze, the three levels with
   the lit house from styl-r4/okno (#warstwy), now folded into the questions.
   v4: the town house is the background of the whole page (laptop): a slow parallax, the level tabs light it,
   the door comes into view at the end. Transform only, one rAF per frame, a passive scroll listener.
   v5: the cards carry three proof points, the profile link and the real LinkedIn link; the price comes from
   dane.js (konfig.cena_netto).
   v7: the first screen is „Ty +” and a stack of the experts' photos overlapping in a row, with an anonymous face
   („wkrótce kolejni”) at the end; the stack turns slowly and the face in front feeds the proof and the button. */
(function () {
  'use strict';

  var A = window.AICH;
  var T = window.AICH_TERMINY;
  if (!A || !A.eksperci) return;
  var root = document.documentElement;
  var ruch = root.classList.contains('ruch');
  var telefon = window.matchMedia('(max-width: 760px)');
  var NBSP = ' ';
  // Language of this page (<html lang>): en pages live in en/, with their own data (en/dane.js) and these strings.
  var EN = root.getAttribute('lang') === 'en';
  function L(pl, en) { return EN ? en : pl; }
  var BAZA = EN ? '../' : '';                 // shared images sit one level up from en/

  /* ---------------------------------------------------------- small helpers */
  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  // Polish line breaking: one-letter words never end a line; numbers keep their unit.
  function sieroty(t) {
    var prev;
    t = String(t).replace('«to zależy»', '«to' + NBSP + 'zależy»');
    do {
      prev = t;
      t = t.replace(/(^|[\s („« ])([aiouwzAIOUWZ]) /g, '$1$2' + NBSP);
    } while (t !== prev);
    // the first word of a sentence never ends a line on its own (it stays with the next word)
    t = t.replace(/([.!?…][”"»’)]?[ \u00a0]+)([^\s.!?…]+) (?=\S)/g, '$1$2' + NBSP);
    return t.replace(/(\d) (\d{3})/g, '$1' + NBSP + '$2').replace(/(\d) (zł|minut|dni|godzin|osób|tygodni|lat|mln)/g, '$1' + NBSP + '$2');
  }
  // Display questions: short prepositions stay with the next word, the last two words stay together.
  function sklad(t) {
    t = sieroty(t).replace(/(^|[\s ])(na|do|od|za|po|we|ze) /g, '$1$2' + NBSP);
    return t.replace(/ (\S+)$/, NBSP + '$1');
  }
  function bezWdowy(t) { return String(t).replace(/ (\S+)$/, NBSP + '$1'); }
  function h(t) { return esc(sieroty(t)); }
  // The page names Constans only beside the wordmark and in the footer.
  function bezFirmy(t) {
    return String(t || '').replace(EN ? /^At Constans,? (\S)/ : /^W Constans (\S)/, function (m, c) { return c.toUpperCase(); });
  }

  function parametry() {
    var p = {};
    location.search.replace(/^\?/, '').split('&').forEach(function (kv) {
      if (!kv) return;
      var i = kv.indexOf('=');
      p[decodeURIComponent(i < 0 ? kv : kv.slice(0, i))] = decodeURIComponent(i < 0 ? '' : kv.slice(i + 1));
    });
    return p;
  }
  function zapiszParam(k, v) {
    try {
      var p = parametry();
      if (v == null) delete p[k]; else p[k] = v;
      var q = Object.keys(p).map(function (key) { return encodeURIComponent(key) + '=' + encodeURIComponent(p[key]); }).join('&');
      history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + location.hash);
    } catch (e) { /* file:// may refuse; the state still works on the page */ }
  }
  var P = parametry();

  /* ---------------------------------------------------------- data */
  var OSOBY = {}; A.eksperci.forEach(function (e) { OSOBY[e.slug] = e; });
  var SPRAWY = {}; A.sytuacje.forEach(function (s) { SPRAWY[s.id] = s; });
  var KROTKIE = { piotr: 'piotr-bombol', bartek: 'bartek-lechowski', tomasz: 'tomasz-kerber' };
  var KROTKI = { 'piotr-bombol': 'piotr', 'bartek-lechowski': 'bartek', 'tomasz-kerber': 'tomasz' };

  // Lines in the expert's own voice: first-person rephrasing of jednym_zdaniem (NOTATKI, „Do akceptacji osób”).
  var GLOS = EN ? {
    piotr: 'I help boards decide where to start with AI, how much to spend, and what not to promise yet.',
    bartek: 'I help leaders get their teams to actually work with AI, from the first task to a team where AI agents do part of the work.',
    tomasz: 'I help you check whether an AI tool will work on your data, what it will cost to run, and what to tell IT.'
  } : {
    piotr: 'Pomagam zarządom ustalić, od czego zacząć z AI, ile na to wydać i czego jeszcze nie obiecywać.',
    bartek: 'Pomagam liderom sprawić, żeby zespół naprawdę pracował z AI: od pierwszego zadania po zespół, w którym część pracy robią agenci AI.',
    tomasz: 'Pomagam sprawdzić, czy narzędzie AI zadziała na danych Twojej firmy, ile będzie kosztować jego utrzymanie i co powiedzieć działowi IT.'
  };
  // A proof sentence from dowody, found by its opening words (not by position, so a reordered or shortened list in
  // dane.js cannot swap the facts); verbatim, without a leading „W Constans”. Missing sentences are left out.
  // In English (en/dane.js keeps the Polish order) the same sentence is found by its place in the Polish list.
  var MIEJSCE = { 'Zbudował od zera': 1, 'Ponad 13 lat': 0, 'Współtworzył produkt AI': 2, 'Ponad 18 lat': 1, 'W PLAY': 3,
    'Ponad 15 lat': 1, 'Pracował przy systemach': 2, 'Prowadzi software house': 3 };
  function dowod(slug, poczatek) {
    var lista = OSOBY[slug].dowody || [];
    var d = EN ? lista[MIEJSCE[poczatek]] : lista.filter(function (x) { return x.tekst.indexOf(poczatek) === 0; })[0];
    return d ? bezFirmy(d.tekst) : '';
  }
  // Bartek's turnover line in the profile's wording (lead, 24.11), in place of dowody „Odpowiadał za P&L ponad 540 mln euro.”
  var BARTEK_IKEA = L('Jako członek zarządu IKEA Retail Polska odpowiadał za biznes o przychodach ponad 540 mln euro rocznie.',
    'As a board member at IKEA Retail Polska, responsible for a business with over €540 million in annual revenue.');
  // The module's track record: two sentences on a laptop, the first one on a phone. No „Wcześniej” before Piotr's
  // 13 years: they may overlap with the agency years (lead, 24.11).
  var DOWOD = {
    piotr: [dowod('piotr-bombol', 'Zbudował od zera'), dowod('piotr-bombol', 'Ponad 13 lat')],
    bartek: [L('Były członek zarządu IKEA Retail Polska. Współprowadził zmianę sposobu pracy 4500 osób.', 'Former board member of IKEA Retail Polska. Co-led a change in how 4,500 people work.'), L('W Constans prowadzi adopcję AI w zespołach klientów i buduje zespoły agentów AI.', 'At Constans, leads AI adoption in client teams and builds teams of AI agents.')],
    tomasz: [dowod('tomasz-kerber', 'Ponad 15 lat'), dowod('tomasz-kerber', 'Pracował przy systemach')]
  };
  // The cards' three proof points, verbatim, strongest first (v5 brief).
  var DOWODY = {
    piotr: [dowod('piotr-bombol', 'Zbudował od zera'), dowod('piotr-bombol', 'Współtworzył produkt AI'), dowod('piotr-bombol', 'Ponad 13 lat')],
    bartek: [L('Były członek zarządu IKEA Retail Polska. Współprowadził zmianę sposobu pracy 4500 osób: rekordowa satysfakcja klientów, wzrost sprzedaży z 7% do 16%.', 'Former board member of IKEA Retail Polska. Co-led a change in how 4,500 people work: record customer satisfaction, sales growth up from 7% to 16%.'), L('W Constans prowadzi adopcję AI w zespołach klientów i buduje zespoły agentów AI.', 'At Constans, leads AI adoption in client teams and builds teams of AI agents.'), L('Pierwszy w Polsce Chief Experience Officer, w Empiku. W PLAY NPS wzrósł o 183%.', 'Poland’s first Chief Experience Officer, at Empik. At PLAY, NPS rose 183%.')],
    tomasz: [dowod('tomasz-kerber', 'Ponad 15 lat'), dowod('tomasz-kerber', 'Pracował przy systemach'), dowod('tomasz-kerber', 'Prowadzi software house')]
  };
  // One price for every hour, from dane.js (en/dane.js on English pages); „800 zł”, „EUR 200”.
  var CENA = (A.konfig && A.konfig.cena_netto) || (EN ? 200 : 800);
  function kwota(n) {
    return EN ? '€' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
      : String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP) + NBSP + 'zł';
  }

  function osoba(k) { return OSOBY[KROTKIE[k]]; }
  function pelne(e) { return e.imie + ' ' + e.nazwisko; }
  function podpis(e) { return e.imie.charAt(0) + '. ' + e.nazwisko; }
  function obszar(e) { return (A.obszary && A.obszary[e.obszar]) ? A.obszary[e.obszar].etykieta : ''; }
  function najblizszy(k) { return T ? (T.najblizsze(KROTKIE[k], 1)[0] || null) : null; }
  // „czwartek, 19 listopada, 14:00”
  function kiedy(n) { return n ? T.format.dzienNazwa(n.start) + ', ' + T.format.data(n.start).replace(' ', NBSP) + ', ' + T.format.godzina(n.start) : L('w kalendarzu eksperta', 'in the expert’s calendar'); }
  function foto(k, typ) { return BAZA + 'img/' + k + '-' + typ + '.jpg'; }
  // Booking: the expert's Zencal link from dane.js, or (while it is empty) a ready e-mail to konfig.kontakt.
  var KONTAKT = (A.konfig && A.konfig.kontakt) || 'piotr.bombol@constans.ai';
  function rezerwacja(e) {
    if (e.rezerwacja) return e.rezerwacja;
    var temat = EN ? 'AI Clinic Hours: a call with ' + pelne(e) : 'AI Clinic Hours: rozmowa z ' + e.narzednik;
    var tresc = EN ? 'Hello,\n\nI would like to book a call with ' + pelne(e) + '.\n\n' +
      'My sentence (what I want to be able to say or do after the call, and to whom):\n\n' +
      'Two or three times that suit me:\n\n' +
      'Invoice details (company, VAT number, address):\n'
      : 'Dzień dobry,\n\nchcę zarezerwować rozmowę z ' + e.narzednik + '.\n\n' +
      'Moje zdanie (co chcę móc powiedzieć albo zrobić po rozmowie, i komu):\n\n' +
      'Dwa, trzy terminy, które mi pasują:\n\n' +
      'Dane do faktury (firma, NIP, adres):\n';
    return 'mailto:' + KONTAKT + '?subject=' + encodeURIComponent(temat) + '&body=' + encodeURIComponent(tresc);
  }
  function profil(e) { return L('eksperci/', 'experts/') + e.slug + '.html'; }

  // Recommended order: the expert with the earliest free hour first.
  var KOLEJ = ['piotr', 'bartek', 'tomasz'];
  KOLEJ.sort(function (a, b) {
    var na = najblizszy(a), nb = najblizszy(b);
    if (na && nb) return na.start - nb.start;
    if (na) return -1;
    if (nb) return 1;
    return osoba(a).kolejnosc - osoba(b).kolejnosc;
  });

  /* ---------------------------------------------------------- the sample issues, before the call and after the hour (runda-6/notatka) */
  /* {…} marks the words the pencil underlines. „Do działu IT” and „Jeśli dalej” only where the matter has them
     in dane.js (shortened, weekdays only). The first screen shows the first three parts. */
  var NOTATKI_EN = {
    pilotaz: {
      typ: 'decyzja',
      zdanie: 'On Thursday the board decides whether the pilot goes ahead. I don’t want to walk in saying {‘it depends’}.',
      punkty: [
        ['My position', 'We continue: one team, eight weeks, budget for this stage only.'],
        ['What I’m not claiming', 'That the assistant will cut handling time across the company.'],
        ['By Wednesday', 'Three success measures and a one-page summary for the board.'],
        ['For IT', 'A sample of tickets with personal data removed, by Monday.']
      ]
    },
    'wlasna-praca': {
      typ: 'prototyp',
      zdanie: 'My team already works with AI; I barely do. I want AI to give me {a to-do list} from my inbox and calendar every morning.',
      punkty: [
        ['What works', 'A morning to-do list from my email and calendar. We made the first one together on screen.'],
        ['What I’m not claiming', 'That AI will answer my email for me. The decisions stay mine.'],
        ['Tomorrow morning', 'I make the list without help, following the steps from the call.'],
        ['What I don’t paste in', 'Client data.']
      ]
    },
    'zostajemy-w-tyle': {
      typ: 'odpowiedz',
      zdanie: 'Competitors say they have AI across the whole company. I don’t know if we’re falling behind or if {they’re just better at talking about it}.',
      punkty: [
        ['What I know', 'We are not falling behind. People already use AI, each on their own.'],
        ['What I’m not claiming', 'That we must have AI across the whole company by the end of the year.'],
        ['What I do this month', 'I ask the team who uses AI, for what and in which tool.'],
        ['What I skip', 'Competing with rivals on LinkedIn posts.']
      ]
    },
    licencje: {
      typ: 'decyzja',
      zdanie: '150 people in sales have Copilot. Maybe twenty use it. In January my boss will ask {whether we keep paying}.',
      punkty: [
        ['My position', 'For six weeks, we find out what’s holding people back.'],
        ['What I’m not claiming', 'That the whole sales team will be using Copilot by January.'],
        ['On Monday', 'Two salespeople show the team how they use Copilot.'],
        ['For IT', 'The license usage report for the last 90 days, by Friday.']
      ]
    },
    'reczna-robota': {
      typ: 'prototyp',
      zdanie: 'Every month my team spends two days reconciling bank statements with the books. Is this a job {for a chatbot, a formula or IT}?',
      punkty: [
        ['What works', 'A first version of a spreadsheet script, built during the call on one month of statements.'],
        ['What I’m not claiming', 'That the script replaces accounting. A person still checks the exceptions.'],
        ['What I do this week', 'The team compares the script’s result with the manual reconciliation.'],
        ['For IT', 'Please set up a regular export of bank statements to CSV.']
      ]
    },
    oferta: {
      typ: 'decyzja',
      zdanie: 'The vendor wants a two-year contract. I don’t know how to check whether it works {on our contracts}.',
      punkty: [
        ['My position', 'We buy contract analysis only, for three months.'],
        ['What I’m not claiming', 'That the demo results will hold up here.'],
        ['Tomorrow', 'I send the vendor three questions. We sign only after the answers.'],
        ['For IT', 'Where the vendor stores our data, and whether they’ll sign a data processing agreement.']
      ]
    },
    budzet: {
      typ: 'decyzja',
      zdanie: 'In three weeks I have to put an AI figure in the budget. Fifty thousand or {half a million}?',
      punkty: [
        ['My position', 'A starting figure. More only after the first measurement.'],
        ['What I’m not claiming', 'That we know today what AI will cost us in a year.'],
        ['By Friday', 'I split the figure across licenses, projects and people’s time.']
      ]
    }
  };
  var NOTATKI = {
    pilotaz: {
      typ: 'decyzja',
      zdanie: 'W czwartek zarząd pyta, czy idziemy dalej z pilotażem. Nie chcę przyjść z {«to zależy»}.',
      punkty: [
        ['Co mówię', 'Idziemy dalej: jeden zespół, osiem tygodni. Budżet tylko na ten etap.'],
        ['Czego nie twierdzę', 'Że asystent skróci czas obsługi w całej firmie.'],
        ['Co robię do środy', 'Trzy miary sukcesu i jedna strona dla zarządu.'],
        ['Do działu IT', 'Prosimy o próbkę zgłoszeń bez danych osobowych, do poniedziałku.']
      ]
    },
    'wlasna-praca': {
      typ: 'prototyp',
      zdanie: 'Mój zespół już pracuje z AI, a ja nie bardzo. Chcę, żeby AI co rano robiło mi {listę spraw} z maili i kalendarza.',
      punkty: [
        ['Co działa', 'Poranna lista spraw z maili i kalendarza. Pierwszą zrobiliśmy razem na ekranie.'],
        ['Czego nie twierdzę', 'Że AI odpowiada za mnie na maile. Decyzje są moje.'],
        ['Co robię jutro rano', 'Robię listę bez pomocy, według instrukcji z rozmowy.'],
        ['Czego nie wklejam', 'Danych klientów.']
      ]
    },
    'zostajemy-w-tyle': {
      typ: 'odpowiedz',
      zdanie: 'Konkurencja chwali się, że ma AI w całej firmie. Nie wiem, czy zostajemy w tyle, czy {oni lepiej o tym opowiadają}.',
      punkty: [
        ['Co wiem', 'Nie zostajemy w tyle. Ludzie już korzystają z AI, tylko każdy na własną rękę.'],
        ['Czego nie twierdzę', 'Że do końca roku musimy mieć AI w całej firmie.'],
        ['Co robię w tym miesiącu', 'Pytam zespół, kto korzysta z AI, do czego i w jakim narzędziu.'],
        ['Co pomijam', 'Licytację z konkurencją na posty.']
      ]
    },
    licencje: {
      typ: 'decyzja',
      zdanie: 'Copilota ma 150 osób w sprzedaży, używa go może dwadzieścia. W styczniu szef zapyta, {czy płacimy dalej}.',
      punkty: [
        ['Co mówię', 'Przez sześć tygodni sprawdzamy, co blokuje ludzi.'],
        ['Czego nie twierdzę', 'Że w styczniu z Copilota skorzysta cała sprzedaż.'],
        ['Co robię w poniedziałek', 'Dwóch handlowców pokazuje zespołowi pracę z Copilotem.'],
        ['Do działu IT', 'Prosimy o raport użycia licencji z ostatnich 90 dni, do piątku.']
      ]
    },
    'reczna-robota': {
      typ: 'prototyp',
      zdanie: 'Zespół co miesiąc spędza dwa dni na uzgadnianiu wyciągów z księgowaniem. Czy to zadanie {dla czatu, formuły czy IT}?',
      punkty: [
        ['Co działa', 'Pierwsza wersja skryptu w arkuszu, zrobiona w trakcie rozmowy na wyciągach z jednego miesiąca.'],
        ['Czego nie twierdzę', 'Że skrypt zastąpi księgowość. Wyjątki dalej sprawdza człowiek.'],
        ['Co robię w tym tygodniu', 'Zespół porównuje wynik skryptu z ręcznym uzgodnieniem.'],
        ['Do działu IT', 'Prosimy o stały eksport wyciągów do pliku CSV.']
      ]
    },
    oferta: {
      typ: 'decyzja',
      zdanie: 'Dostawca chce podpisu na dwa lata. Nie wiem, jak sprawdzić, czy to zadziała {na naszych umowach}.',
      punkty: [
        ['Co mówię', 'Kupujemy tylko analizę umów, na trzy miesiące.'],
        ['Czego nie twierdzę', 'Że wynik z demo powtórzy się u nas.'],
        ['Co robię jutro', 'Wysyłam dostawcy trzy pytania. Podpis po odpowiedziach.'],
        ['Do działu IT', 'Sprawdźcie, gdzie dostawca trzyma dane i czy podpisze umowę powierzenia.']
      ]
    },
    budzet: {
      typ: 'decyzja',
      zdanie: 'Za trzy tygodnie wpisuję do budżetu kwotę na AI. Pięćdziesiąt tysięcy czy {pół miliona}?',
      punkty: [
        ['Co mówię', 'Kwota na start, więcej dopiero po pierwszym pomiarze.'],
        ['Czego nie twierdzę', 'Że dziś wiemy, ile AI będzie nas kosztować za rok.'],
        ['Co robię do piątku', 'Dzielę kwotę na licencje, projekty i czas ludzi.']
      ]
    }
  };
  if (EN) NOTATKI = NOTATKI_EN;
  var KOLEJ_NOTATEK = ['pilotaz', 'wlasna-praca', 'zostajemy-w-tyle', 'licencje', 'reczna-robota', 'oferta', 'budzet'];
  var TYPY = EN ? { decyzja: 'a decision', prototyp: 'a prototype', odpowiedz: 'an answer' } : { decyzja: 'decyzja', prototyp: 'prototyp', odpowiedz: 'odpowiedź' };
  var KRESKA = '<svg class="kreska" viewBox="0 0 200 14" preserveAspectRatio="none" aria-hidden="true" focusable="false">' +
    '<path pathLength="1" d="M3 8.4C30 6.6 58 9.6 92 7.7S158 5.6 197 7.2"/>' +
    '<path class="druga" pathLength="1" d="M22 11.1C64 9.7 122 11.5 183 9.6"/></svg>';

  function zdanieHTML(z) {
    return L('„', '“') + h(z).replace(/\{([^}]+)\}/, function (_, w) { return '<span class="olowek">' + w + KRESKA + '</span>'; }) + '”';
  }
  function notatkaHTML(id) {
    var n = NOTATKI[id];
    var e = OSOBY[SPRAWY[id].kto[0].ekspert];
    var punkty = n.punkty;
    return '<div class="arkusz-tresc">' +
      '<div class="arkusz-glowka"><span>' + L('Wynik: ', 'Result: ') + TYPY[n.typ] + '</span><span>' + h(EN ? 'Call with ' + pelne(e) : 'Rozmowa z ' + e.narzednik) + '</span></div>' +
      '<p class="arkusz-et">' + L('Przed rozmową', 'Before the call') + '</p><p class="zdanie">' + zdanieHTML(n.zdanie) + '</p>' +
      '<p class="arkusz-et">' + L('Po godzinie', 'After the hour') + '</p>' +
      '<dl class="punkty">' + punkty.map(function (p) { return '<div><dt>' + h(p[0]) + '</dt><dd>' + h(p[1]) + '</dd></div>'; }).join('') + '</dl>' +
      '<div class="arkusz-stopka"><span>' + L('Tylko dla Ciebie', 'For you only') + '</span><span class="parafa"><span>' + L('ekspert', 'expert') + '</span><span class="sr">' + esc(pelne(e)) + '</span>' +
      '<span class="parafa-litery" aria-hidden="true">' + esc(podpis(e)) + '</span></span></div></div>';
  }

  /* ---------------------------------------------------------- 1. the „Ty + ekspert” module */
  // The drawn „Ty” (asset builder, inlined as a symbol); ?ty=2 shows the second drawing; without it, a plain ring.
  var TY = (P.ty === '2' && document.getElementById('ty-2')) ? 'ty-2' : (document.getElementById('ty-1') ? 'ty-1' : null);
  function tyHTML() {
    return '<span class="ty"><span class="ty-rys' + (TY ? '' : ' ty-pierscien') + '">' +
      (TY ? '<svg class="ty-svg" viewBox="0 0 240 240" focusable="false"><use href="#' + TY + '"/></svg>' : '') +
      '</span><span class="ty-et">' + L('Ty', 'You') + '</span></span>';
  }
  var panele = $('#modul-panele');
  var talia = $('.talia-osoby');
  var przycisk = $('#przycisk-modul');
  var aktywny = null;
  var kolejka = KOLEJ.slice();     // the stack, front first; turning it moves the front face to the back

  // One slice of the stack per expert: the photo and, under the face in front, the first name. The order on the
  // screen comes from --poz (0 = front); the DOM order stays fixed, so tabbing and screen readers are steady.
  function taliaHTML(k, i) {
    var e = osoba(k);
    var o = obszar(e);
    return '<button type="button" class="talia-os' + (i === 0 ? ' przod' : '') + '" role="tab" id="tab-' + k + '" aria-controls="panel-' + k +
      '" aria-selected="' + (i === 0) + '" tabindex="' + (i === 0 ? 0 : -1) + '" data-ekspert="' + k + '" style="--poz:' + i + ';z-index:' + (30 - i * 10) +
      '" aria-label="' + esc(pelne(e) + (o ? ', ' + o.charAt(0).toLowerCase() + o.slice(1) : '')) + '">' +
      '<img class="talia-foto" src="' + foto(k, 'kolo') + '" width="480" height="480" alt="">' +
      '<span class="talia-imie" aria-hidden="true">' + esc(e.imie) + '</span></button>';
  }
  // The proof, the next slot and the profile link of the expert in front.
  function panelHTML(k, on) {
    var e = osoba(k);
    var d = DOWOD[k];
    return '<div class="modul-panel' + (on ? ' on' : '') + '" id="panel-' + k + '" data-ekspert="' + k + '" role="tabpanel" aria-labelledby="tab-' + k + '">' +
      '<p class="modul-dowod"><span class="dowod-1">' + h(d[0]) + '</span>' +
      (d[1] ? ' <span class="dowod-2">' + esc(bezWdowy(sieroty(d[1]))) + '</span>' : '') + '</p>' +
      (najblizszy(k) ? '<p class="modul-termin"><span class="modul-termin-et">' + L('Najbliższy termin:', 'Next free hour:') + '</span> <span class="modul-termin-kiedy">' + h(kiedy(najblizszy(k))) + '</span></p>' : '') +
      '<a class="modul-profil" href="' + profil(e) + '">' + h(EN ? e.imie + '’s full profile' : 'Cały profil ' + e.dopelniacz_imie) + '</a></div>';
  }

  function ustawTalie() {
    kolejka.forEach(function (k, i) {
      var b = $('#tab-' + k);
      if (!b) return;
      // a face going back travels faster, so it comes out from behind the others before they settle
      var przed = parseInt(b.style.getPropertyValue('--poz'), 10);
      if (!isNaN(przed) && i > przed) {
        b.classList.add('wraca');
        clearTimeout(b._wraca);
        b._wraca = setTimeout(function () { b.classList.remove('wraca'); }, 1000);
      }
      b.style.setProperty('--poz', i);
      b.style.zIndex = String(30 - i * 10);   // the face leaving the front drops behind at once and slides under the others
      b.classList.toggle('przod', i === 0);
    });
  }
  function wybierz(k, zUrl, fokus) {
    if (!KROTKIE[k]) return;
    aktywny = k;
    var i = kolejka.indexOf(k);
    if (i > 0) { kolejka = kolejka.slice(i).concat(kolejka.slice(0, i)); ustawTalie(); }
    $$('.modul-panel', panele).forEach(function (p) {
      var on = p.getAttribute('data-ekspert') === k;
      p.classList.toggle('on', on);
      p.inert = !on;               // the fading-out panel stays out of focus and of the accessibility tree
    });
    $$('[role="tab"]', talia).forEach(function (t) {
      var on = t.getAttribute('data-ekspert') === k;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      if (on && fokus) t.focus();
    });
    var e = osoba(k);
    przycisk.textContent = sieroty(L('Umów godzinę z ' + e.narzednik_imie, 'Book an hour with ' + e.imie));
    przycisk.setAttribute('href', '#' + e.slug);
    if (!zUrl) zapiszParam('ekspert', k);
  }
  // o = 1: the next face in the stack comes to the front; o = -1: the last one does
  function krok(o, fokus, zUrl) {
    wybierz(o > 0 ? kolejka[1] : kolejka[kolejka.length - 1], zUrl, fokus);
  }

  if (panele && talia && przycisk) {
    // The stack starts in the recommended order (earliest free hour first), so the opening expert is in front.
    talia.innerHTML = KOLEJ.map(taliaHTML).join('');
    var paraTy = $('.para-ty');
    if (paraTy) paraTy.innerHTML = tyHTML() + '<span class="plus">+</span>';
    panele.innerHTML = KOLEJ.map(function (k, i) { return panelHTML(k, i === 0); }).join('');

    var obrot = null;              // the slow turn of the stack, set up below
    function wyborOsoby() { if (obrot) obrot.stop(); }

    $$('[role="tab"]', talia).forEach(function (t) {
      t.addEventListener('click', function () { wyborOsoby(); wybierz(t.getAttribute('data-ekspert')); });
      t.addEventListener('keydown', function (ev) {
        var o = ev.key === 'ArrowRight' ? 1 : ev.key === 'ArrowLeft' ? -1 : 0;
        if (!o) return;
        ev.preventDefault();
        wyborOsoby();
        krok(o, true);
      });
    });

    // A swipe on the module turns the stack by one face (phones).
    var modul = $('.modul');
    var x0 = null, y0 = 0;
    modul.addEventListener('touchstart', function (ev) { x0 = ev.touches[0].clientX; y0 = ev.touches[0].clientY; }, { passive: true });
    modul.addEventListener('touchend', function (ev) {
      if (x0 === null) return;
      var dx = ev.changedTouches[0].clientX - x0, dy = ev.changedTouches[0].clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) { wyborOsoby(); krok(dx < 0 ? 1 : -1); }
    }, { passive: true });

    var start = KROTKIE[P.ekspert] ? P.ekspert : KOLEJ[0];
    wybierz(start, true, false);

    // The button keeps one width while the name in it changes: the width of the longest of the three labels.
    var stalaSzerokosc = function () {
      var teraz = przycisk.textContent, w = 0;
      przycisk.style.minWidth = '';
      KOLEJ.forEach(function (k) {
        przycisk.textContent = sieroty(L('Umów godzinę z ' + osoba(k).narzednik_imie, 'Book an hour with ' + osoba(k).imie));
        w = Math.max(w, przycisk.getBoundingClientRect().width);
      });
      przycisk.textContent = teraz;
      przycisk.style.minWidth = Math.ceil(w) + 'px';
    };
    stalaSzerokosc();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(stalaSzerokosc);
    var zegarSzer = 0;
    window.addEventListener('resize', function () { clearTimeout(zegarSzer); zegarSzer = setTimeout(stalaSzerokosc, 150); });

    // The slow turn: every 5 s the next face comes to the front, with its proof, slot, profile link and button.
    // It pauses while the pointer or the focus is on the module, while the module is off screen and while the tab
    // is hidden; it stops for good when the visitor picks a face, and on its own after two full rounds, back on
    // the first expert. Never under reduced motion, nor when the address names an expert (?ekspert=), nor with ?obrot=0.
    if (ruch && !KROTKIE[P.ekspert] && P.obrot !== '0') {
      obrot = (function () {
        var kroki = 0, MAKS = KOLEJ.length * 2, reka = false, fokus = false, widac = true;
        var zegar = setInterval(function () {
          if (document.hidden || reka || fokus || !widac) return;
          krok(1, false, true);
          if (++kroki >= MAKS) stop();
        }, 5000);
        function stop() { clearInterval(zegar); modul.classList.remove('obraca'); }
        modul.classList.add('obraca');
        modul.addEventListener('pointerenter', function (ev) { if (ev.pointerType === 'mouse') reka = true; });
        modul.addEventListener('pointerleave', function () { reka = false; });
        modul.addEventListener('focusin', function () { fokus = true; });
        modul.addEventListener('focusout', function (ev) { if (!modul.contains(ev.relatedTarget)) fokus = false; });
        if ('IntersectionObserver' in window) {
          new IntersectionObserver(function (w) { widac = w[0].isIntersecting; }, { threshold: 0.4 }).observe(modul);
        }
        return { stop: stop };
      })();
    }
  }

  /* ---------------------------------------------------------- 2. questions in three levels */
  /* One short question per matter, in the leader's own words (runda-6/pytania; „wlasna-praca” replaced in v3). */
  var PYTANIA_EN = {
    'pilotaz': 'Is this pilot actually working, or does it just look good on a slide?',
    'budzet': 'What do we budget for AI next year: fifty thousand or half a million?',
    'licencje': 'Do we keep paying for licenses almost nobody uses?',
    'oferta': 'The vendor’s demo looks great. Will it work on our contracts?',
    'zespol-sie-boi': 'My team asks if AI will replace them. What do I say?',
    'it-blokuje': 'We block ChatGPT, and people use it on their phones anyway. Now what?',
    'wlasna-praca': 'My team already uses AI. I don’t. Where do I start?',
    'zostajemy-w-tyle': 'Are we really falling behind, or are competitors just better at talking about it?',
    'koszty-bez-efektow': 'What do I show the board instead of login counts?',
    'reczna-robota': 'We reconcile bank statements by hand in Excel. Chatbot, formula or IT project?',
    'drugie-podejscie': 'Our first try at AI flopped. How do we try again when people roll their eyes?',
    'rachunek-za-ai': 'We budgeted eight thousand for AI. Why is the bill fifteen?',
    'za-wczesnie': 'Add AI now, or wait until the new CRM is live?',
    'kupic-czy-zbudowac': 'Buy a ready-made tool or build our own? Both pitches sound convincing.',
    'obsluga-klienta': 'AI in customer service: how do I keep both customers and consultants on board?',
    'agenci-ai': 'Which work in my team should AI agents do, and what do the people do then?',
    'dyrektorzy-mowia-tak': 'My directors say yes to AI at every meeting. Why does nothing change in their teams?',
    'role-nie-pasuja': 'AI changed the work, but not the roles, targets or hiring. What do I change first?',
    'trzydziesci-pomyslow': 'The teams sent thirty AI ideas. Which two do we start with?',
    'poza-biurkiem': 'Most of my people don’t sit at a desk. How does AI reach them?',
    'wiedza-u-kilku': 'A few people on my team are great with AI and the rest aren’t. How do I get it to spread?'
  };
  var PYTANIA = {
    'pilotaz': 'Czy ten pilotaż naprawdę działa, czy tylko dobrze wygląda na slajdzie?',
    'budzet': 'Ile na AI w przyszłym roku: pięćdziesiąt tysięcy czy pół miliona?',
    'licencje': 'Płacić dalej za licencje, z których prawie nikt nie korzysta?',
    'oferta': 'Jak sprawdzić, czy demo dostawcy zadziała na naszych umowach?',
    'zespol-sie-boi': 'Co odpowiedzieć zespołowi na pytanie, czy AI kogoś zastąpi?',
    'it-blokuje': 'Blokować dalej ChatGPT, skoro ludzie i tak używają go na prywatnych telefonach?',
    'wlasna-praca': 'Zespół już używa AI, a ja nie. Od czego zacząć?',
    'zostajemy-w-tyle': 'Czy naprawdę zostajemy w tyle, czy konkurencja po prostu lepiej o tym opowiada?',
    'koszty-bez-efektow': 'Co pokazać zarządowi zamiast liczby zalogowanych osób?',
    'reczna-robota': 'Ręczne uzgadnianie wyciągów w Excelu: zadanie dla czatu, dla formuły czy dla działu IT?',
    'drugie-podejscie': 'Jak podejść do AI drugi raz, skoro po pierwszym ludzie przewracają oczami?',
    'rachunek-za-ai': 'Skąd faktura na piętnaście tysięcy za AI, skoro planowaliśmy osiem?',
    'za-wczesnie': 'Dołożyć AI teraz czy dopiero po wdrożeniu nowego CRM?',
    'kupic-czy-zbudowac': 'Kupić gotowe narzędzie czy zbudować własne, kiedy obie strony brzmią przekonująco?',
    'obsluga-klienta': 'AI w obsłudze klienta: jak nie stracić ani klientów, ani konsultantów?',
    'agenci-ai': 'Jaką pracę w moim zespole mają robić agenci AI, a co wtedy robią ludzie?',
    'dyrektorzy-mowia-tak': 'Dyrektorzy na każdym spotkaniu mówią AI „tak”. Dlaczego w ich zespołach nic się nie zmienia?',
    'role-nie-pasuja': 'AI zmieniło pracę, ale nie role, cele ani rekrutację. Co zmienić najpierw?',
    'trzydziesci-pomyslow': 'Zespoły przysłały trzydzieści pomysłów na AI. Od których dwóch zacząć?',
    'poza-biurkiem': 'Większość moich ludzi nie siedzi przy biurku. Jak AI ma do nich dotrzeć?',
    'wiedza-u-kilku': 'Kilka osób w zespole świetnie pracuje z AI, a reszta nie. Jak sprawić, żeby to się rozeszło?'
  };
  if (EN) PYTANIA = PYTANIA_EN;
  // Each level starts with the questions that stood on v1's first list, then the rest of its matters.
  var POZIOMY = {
    ja: ['pilotaz', 'budzet', 'wlasna-praca', 'zostajemy-w-tyle', 'koszty-bez-efektow', 'trzydziesci-pomyslow'],
    zespol: ['licencje', 'zespol-sie-boi', 'drugie-podejscie', 'agenci-ai', 'dyrektorzy-mowia-tak', 'role-nie-pasuja', 'poza-biurkiem', 'wiedza-u-kilku'],
    procesy: ['oferta', 'it-blokuje', 'reczna-robota', 'rachunek-za-ai', 'za-wczesnie', 'kupic-czy-zbudowac', 'obsluga-klienta']
  };
  var KLUCZE_POZ = ['ja', 'zespol', 'procesy'];
  var GDZIE = {};
  KLUCZE_POZ.forEach(function (k) { POZIOMY[k].forEach(function (id) { GDZIE[id] = k; }); });

  // Who takes the matter: small round photo, name, area, the booking link to that expert's card.
  function ktoHTML(e) {
    if (!e) return '';
    return '<div class="kto"><img class="kto-foto" src="' + foto(KROTKI[e.slug], 'kolo') + '" width="480" height="480" alt="">' +
      '<div class="kto-t"><p class="kto-et">' + L('Taką sprawę bierze najczęściej', 'Usually taken by') + '</p>' +
      '<p class="kto-imie">' + esc(pelne(e)) + '</p><p class="kto-obszar">' + h(obszar(e)) + '</p>' +
      '<a class="kto-link" href="#' + e.slug + '">' + h(L('Umów godzinę z ' + e.narzednik_imie, 'Book an hour with ' + e.imie)) + '</a></div></div>';
  }
  function pytanieHTML(id) {
    var s = SPRAWY[id];
    var e = s.kto && s.kto[0] && OSOBY[s.kto[0].ekspert];
    var bid = 'pyt-' + id, rid = 'odp-' + id;
    return '<li class="pyt-w" data-sprawa="' + id + '">' +
      '<button class="pyt" type="button" id="' + bid + '" aria-expanded="false" aria-controls="' + rid + '">' +
      '<span class="pyt-t">' + esc(sklad(PYTANIA[id])) + '</span><span class="pyt-znak" aria-hidden="true"></span></button>' +
      '<div class="odp" id="' + rid + '" role="region" aria-labelledby="' + bid + '"><div class="odp-w"><div class="odp-in">' +
      '<div class="odp-l"><p class="etyk">' + L('Zwykle po godzinie masz:', 'You typically leave with:') + '</p><ul class="masz">' +
      s.wyjdziesz.map(function (w) { return '<li>' + h(w) + '</li>'; }).join('') + '</ul></div>' +
      ktoHTML(e) + '</div></div></div></li>';
  }
  KLUCZE_POZ.forEach(function (k) {
    var ol = $('#pytania-' + k);
    if (ol) ol.innerHTML = POZIOMY[k].filter(function (id) { return SPRAWY[id] && PYTANIA[id]; }).map(pytanieHTML).join('');
  });

  function otworz(li) {
    $$('.pyt-w.otwarte').forEach(function (o) { if (o !== li) zamknij(o); });
    li.classList.add('otwarte');
    $('.pyt', li).setAttribute('aria-expanded', 'true');
  }
  function zamknij(li) {
    li.classList.remove('otwarte');
    $('.pyt', li).setAttribute('aria-expanded', 'false');
  }
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('.pyt');
    if (!b) return;
    var li = b.closest('.pyt-w');
    if (li.classList.contains('otwarte')) { zamknij(li); zapiszParam('pytanie', null); }
    else { otworz(li); zapiszParam('pytanie', li.getAttribute('data-sprawa')); }
  });

  // The level tabs: each lights one window, one floor or the whole house (one light layer at a time).
  var rycinaPoz = $('#poz-rycina');
  var swiatloPoziomu = '1';
  var ustawSwiatlo = null;
  var tabsPoz = $$('.poz-zakladka');
  function wybierzPoziom(k, zUrl, fokus) {
    if (!POZIOMY[k]) return;
    tabsPoz.forEach(function (t) {
      var on = t.getAttribute('data-poziom') === k;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      if (on && fokus) t.focus();
    });
    $$('.poz-panel').forEach(function (p) {
      var on = p.getAttribute('data-poziom') === k;
      p.classList.toggle('on', on);
      p.hidden = !on;
    });
    swiatloPoziomu = String(KLUCZE_POZ.indexOf(k) + 1);
    if (rycinaPoz) rycinaPoz.setAttribute('data-w', swiatloPoziomu);
    if (typeof ustawSwiatlo === 'function') ustawSwiatlo();
    if (!zUrl) zapiszParam('warstwa', k);
  }
  tabsPoz.forEach(function (t, i) {
    t.addEventListener('click', function () { wybierzPoziom(t.getAttribute('data-poziom')); });
    t.addEventListener('keydown', function (ev) {
      var n = null;
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') n = (i + 1) % tabsPoz.length;
      else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') n = (i - 1 + tabsPoz.length) % tabsPoz.length;
      else if (ev.key === 'Home') n = 0;
      else if (ev.key === 'End') n = tabsPoz.length - 1;
      if (n === null) return;
      ev.preventDefault();
      wybierzPoziom(tabsPoz[n].getAttribute('data-poziom'), false, true);
    });
  });

  /* ---------------------------------------------------------- 3. the note section */
  var arkusz = $('#arkusz');
  var obecna = NOTATKI[P.sprawa] ? P.sprawa : 'pilotaz';

  // The sheet keeps the height of its longest note, so „Inna sprawa” never moves the page.
  function wyrownaj() {
    if (!arkusz) return;
    arkusz.style.minHeight = '';
    var kopia = arkusz.cloneNode(true);
    kopia.removeAttribute('id');
    kopia.setAttribute('aria-hidden', 'true');
    kopia.style.cssText = 'position:absolute;visibility:hidden;left:0;top:0;aspect-ratio:auto;width:' + arkusz.offsetWidth + 'px;';
    arkusz.parentNode.appendChild(kopia);
    var max = 0;
    KOLEJ_NOTATEK.forEach(function (id) { kopia.innerHTML = notatkaHTML(id); max = Math.max(max, kopia.offsetHeight); });
    kopia.parentNode.removeChild(kopia);
    arkusz.style.minHeight = Math.ceil(max) + 'px';
  }
  function pokazNotatke(id, animuj) {
    if (!NOTATKI[id] || !arkusz) return;
    obecna = id;
    if (!animuj || !ruch) { arkusz.innerHTML = notatkaHTML(id); return; }
    arkusz.classList.add('wymiana');
    setTimeout(function () {
      arkusz.innerHTML = notatkaHTML(id);
      requestAnimationFrame(function () { arkusz.classList.remove('wymiana'); });
    }, 200);
  }
  if (arkusz) {
    pokazNotatke(obecna, false);
    var inna = $('.inna');
    if (inna) {
      inna.hidden = false;
      inna.addEventListener('click', function () {
        var nast = KOLEJ_NOTATEK[(KOLEJ_NOTATEK.indexOf(obecna) + 1) % KOLEJ_NOTATEK.length];
        pokazNotatke(nast, true);
        zapiszParam('sprawa', nast);
      });
    }
  }
  // The pencil draws once, when the sheet comes into view.
  if (ruch) {
    if (arkusz && 'IntersectionObserver' in window) {
      arkusz.classList.add('czeka');
      var io = new IntersectionObserver(function (w) {
        if (!w[0].isIntersecting) return;
        arkusz.classList.remove('czeka');
        arkusz.classList.add('rysuj');
        io.disconnect();
      }, { threshold: 0.4 });
      io.observe(arkusz);
    }
  }

  /* ---------------------------------------------------------- 4. experts */
  var LINKEDIN = '<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><rect x="1.5" y="1.5" width="17" height="17" rx="1.5"/>' +
    '<path d="M6.2 8.6v5.9M9.6 14.5V8.6M9.6 11.2c0-1.6.9-2.6 2.4-2.6s2.3 1 2.3 2.6v3.3"/><circle cx="6.2" cy="5.9" r=".55"/></svg>';
  // Photo and name lead to the profile page (the photo link stays out of the tab order: the name and „Zobacz profil”
  // carry it); the LinkedIn icon opens the real profile in a new tab.
  // The three matters shown on a card, when an expert has chosen them (else: the first three in level order).
  var NAJCZESCIEJ = { 'bartek-lechowski': ['licencje', 'obsluga-klienta', 'agenci-ai'] };
  function kartaHTML(k) {
    var e = osoba(k);
    var url = profil(e);
    // the matters this expert takes first, in the order of the question levels
    var jego = NAJCZESCIEJ[e.slug] || KLUCZE_POZ.reduce(function (a, p) { return a.concat(POZIOMY[p]); }, []).filter(function (id) { return SPRAWY[id].kto[0].ekspert === e.slug; });
    return '<li class="karta" id="' + e.slug + '">' +
      '<a class="karta-foto-a" href="' + url + '" tabindex="-1" aria-hidden="true"><img class="karta-foto" src="' + foto(k, 'karta') + '" width="720" height="900" alt="' + esc(pelne(e)) + '"></a>' +
      '<div class="karta-kto"><h3 class="karta-imie"><a href="' + url + '">' + esc(pelne(e)) + '</a></h3>' +
      (e.linkedin ? '<a class="karta-in" href="' + esc(e.linkedin) + '" target="_blank" rel="noopener" aria-label="' + esc(pelne(e)) + L(' w serwisie LinkedIn">', ' on LinkedIn">') + LINKEDIN + '</a>' : '') +
      '<p class="karta-obszar">' + h(obszar(e)) + '</p></div>' +
      '<p class="karta-glos">' + L('„', '“') + esc(bezWdowy(sieroty(GLOS[k]))) + '”</p>' +
      '<ul class="karta-dowody">' + DOWODY[k].filter(Boolean).map(function (t) { return '<li>' + esc(bezWdowy(sieroty(t))) + '</li>'; }).join('') + '</ul>' +
      '<p class="karta-profil"><a href="' + url + '">' + L('Zobacz profil', 'Full profile') + '<span class="sr">: ' + esc(pelne(e)) + '</span></a></p>' +
      '<p class="karta-sprawy"><span class="karta-et">' + L('Najczęściej bierze', 'Typical questions') + '</span>' +
      jego.slice(0, 3).map(function (id) { return '<span class="nb">' + h(SPRAWY[id].etykieta) + '</span>'; }).join('<span class="sep" aria-hidden="true">' + NBSP + '· </span>') + '</p>' +
      '<div class="karta-dol">' + (najblizszy(k) ? '<p class="karta-termin"><span class="karta-et">' + L('Najbliższy termin:', 'Next free hour:') + '</span> ' + h(kiedy(najblizszy(k))) + '</p>' : '') +
      '<a class="przycisk karta-przycisk" href="' + esc(rezerwacja(e)) + '">' + L('Umów godzinę · ', 'Book an hour · ') + kwota(CENA) + L(' netto', NBSP + 'net') + '</a></div></li>';
  }
  // The last card: more experts are coming (no name, no photo).
  var WKROTCE = '<li class="karta karta-wkrotce"><div class="karta-wkrotce-ramka" aria-hidden="true"><svg viewBox="0 0 88 88" focusable="false"><circle cx="44" cy="33" r="11"/><path d="M24 74c1.8-13 9.8-20.5 20-20.5S62.2 61 64 74"/></svg></div>' +
    '<p class="karta-wkrotce-t">' + L('Wkrótce kolejni eksperci', 'More experts soon') + '</p></li>';
  var karty = $('#karty');
  if (karty) karty.innerHTML = KOLEJ.map(kartaHTML).join('') + WKROTCE;

  // The cards are a sideways row; the arrows move it by one card and go quiet at either end.
  var strzalki = $$('.karty-strzalka');
  if (karty && strzalki.length) {
    var stanStrzalek = function () {
      var maks = karty.scrollWidth - karty.clientWidth - 2;
      strzalki.forEach(function (b) {
        var w = b.getAttribute('data-kierunek') === '1';
        b.disabled = w ? karty.scrollLeft >= maks : karty.scrollLeft <= 2;
      });
    };
    strzalki.forEach(function (b) {
      b.addEventListener('click', function () {
        var k = karty.querySelector('.karta');
        var krokKarty = k ? k.getBoundingClientRect().width + (parseFloat(getComputedStyle(karty).columnGap) || 0) : karty.clientWidth * 0.8;
        karty.scrollBy({ left: Number(b.getAttribute('data-kierunek')) * krokKarty, behavior: ruch ? 'smooth' : 'auto' });
      });
    });
    var klatkaKart = 0;
    karty.addEventListener('scroll', function () { if (!klatkaKart) klatkaKart = requestAnimationFrame(function () { klatkaKart = 0; stanStrzalek(); }); }, { passive: true });
    window.addEventListener('resize', stanStrzalek);
    stanStrzalek();
  }

  // The colour version on links to the profiles is kept by motyw.js (loaded after this file).

  /* Links to a card bring it into view; placeholder links (#) stay put. */
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('a[href^="#"]');
    if (!a) return;
    var href = a.getAttribute('href');
    if (href === '#') { ev.preventDefault(); return; }
    var cel = OSOBY[href.slice(1)] && document.getElementById(href.slice(1));
    if (!cel) return;
    ev.preventDefault();
    cel.scrollIntoView({ behavior: ruch ? 'smooth' : 'auto', block: 'start' });
    try { history.replaceState(null, '', location.pathname + location.search + href); } catch (e) { /* file:// */ }
  });

  /* ---------------------------------------------------------- the house behind the page (laptop) */
  /* One tall drawing in a fixed layer. Its top starts so that the lit window stands beside the headline and
     ends so that the door and ground floor rest just above the footer at the bottom of the page: the house
     drifts up at (travel / scroll length), about a quarter of the scroll speed on a laptop.
     The layer's opacity follows the section in the middle of the screen (full on the first screen and at the end,
     strong in Pytania, faint under the reading sections), and in Pytania the level tab picks the light layer.
     Under reduced motion the house stays where it starts (no drift); without JS it stands at the top of the page;
     on phones it does not move with the scroll at all. */
  var dom = $('#dom');
  var tloDom = $('.tlo-dom');
  var stopka = $('.stopka');
  var laptop = window.matchMedia('(min-width: 761px)');
  var GEOM = null, klatka = 0, sekcja = 'pelny';
  function liczba(nazwa, zapas) { var v = parseFloat(getComputedStyle(root).getPropertyValue(nazwa)); return isNaN(v) ? zapas : v; }

  function zmierz() {
    GEOM = null;
    if (!dom || !laptop.matches) { if (dom) dom.style.transform = ''; return; }
    var vh = window.innerHeight;
    var domH = dom.offsetHeight;
    var oknoY = liczba('--okno-y', 0.42);          // the lit window's centre, share of the drawing's height
    var gora = vh * 0.56 - oknoY * domH;            // at the top of the page: the window just below mid-screen
    var dol = vh - (stopka ? stopka.offsetHeight : 0) - domH;   // at the end: the door just above the footer
    var maks = Math.max(1, document.documentElement.scrollHeight - vh);
    GEOM = { gora: gora, dol: dol, maks: maks, tempo: (gora - dol) / maks };
    root.style.setProperty('--dom-tempo', GEOM.tempo.toFixed(3));
    przesun();
  }
  function przesun() {
    klatka = 0;
    if (!GEOM) return;
    var y = ruch ? GEOM.gora - Math.min(window.scrollY, GEOM.maks) * GEOM.tempo : GEOM.gora;
    dom.style.transform = 'translate3d(0,' + y.toFixed(1) + 'px,0)';
  }
  ustawSwiatlo = function () {
    if (dom) dom.setAttribute('data-w', sekcja === 'pytania' ? swiatloPoziomu : '1');
  };
  if (dom && tloDom) {
    root.classList.add('dom-ruch');
    if (ruch) {
      window.addEventListener('scroll', function () { if (!klatka) klatka = requestAnimationFrame(przesun); }, { passive: true });
    }                                            // reduced motion: the layer stays fixed, the drawing does not drift
    // which part of the page sits in the middle of the screen
    var ROLE = { gora: 'pelny', pytania: 'pytania', koniec: 'koniec' };
    if ('IntersectionObserver' in window) {
      var io2 = new IntersectionObserver(function (wpisy) {
        wpisy.forEach(function (w) {
          if (!w.isIntersecting) return;
          sekcja = ROLE[w.target.id] || 'cichy';
          root.setAttribute('data-tlo', sekcja);
          ustawSwiatlo();
        });
      }, { rootMargin: '-50% 0px -50% 0px' });
      $$('main > section').forEach(function (sec) { io2.observe(sec); });
    }
    laptop.addEventListener && laptop.addEventListener('change', zmierz);
  }

  /* ---------------------------------------------------------- state from the URL */
  function przewinDo(el, odstep) {
    var y = el.getBoundingClientRect().top + window.scrollY - (odstep || 0);
    window.scrollTo({ top: Math.max(0, y), behavior: 'instant' });
  }
  var liStart = null;
  (function () {
    var k = KLUCZE_POZ.indexOf(P.warstwa) >= 0 ? P.warstwa : (/^[123]$/.test(P.warstwa || '') ? KLUCZE_POZ[+P.warstwa - 1] : 'ja');
    if (P.pytanie && GDZIE[P.pytanie]) { k = GDZIE[P.pytanie]; liStart = $('.pyt-w[data-sprawa="' + P.pytanie + '"]'); }
    wybierzPoziom(k, true);
    if (liStart) otworz(liStart);
  })();
  function startowy() {
    wyrownaj();
    zmierz();
    if (liStart) {
      var nag = $('.poz-tytul');
      var miesci = liStart.getBoundingClientRect().bottom - nag.getBoundingClientRect().top < window.innerHeight - 32;
      przewinDo(miesci ? nag : liStart, miesci ? 32 : 8);
    } else if (P.warstwa || location.hash === '#warstwy' || location.hash === '#pytania') {
      // on a phone the small house above the tabs is part of the view
      przewinDo(telefon.matches ? $('.poz-rycina') : $('.poz-tytul'), telefon.matches ? 16 : 40);
    } else if (P.sprawa && NOTATKI[P.sprawa]) {
      przewinDo($('.notatka-uklad'), telefon.matches ? 16 : 40);
    }
  }
  startowy();
  var czekaj;
  window.addEventListener('resize', function () {
    clearTimeout(czekaj);
    czekaj = setTimeout(function () { wyrownaj(); zmierz(); }, 120);
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { startowy(); });
  // the browser's own jump to #pytania can land after the fonts; place the view once more when the page has loaded
  if (document.readyState !== 'complete') window.addEventListener('load', function () { startowy(); });
})();
