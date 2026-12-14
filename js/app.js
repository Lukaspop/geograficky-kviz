(function () {
  'use strict';

  const KONTINENTY = ['Evropa', 'Asie', 'Afrika', 'Severní Amerika', 'Jižní Amerika', 'Austrálie a Oceánie'];

  const REZIMY = {
    'svet': { nazev: 'Celý svět', kontinent: null, limit: 900, vyrez: null },
    'evropa': { nazev: 'Evropa', kontinent: 'Evropa', limit: 300, vyrez: [796, 145, 389, 295] },
    'asie': { nazev: 'Asie', kontinent: 'Asie', limit: 300, vyrez: [1074, 288, 694, 416] },
    'afrika': { nazev: 'Afrika', kontinent: 'Afrika', limit: 300, vyrez: [791, 415, 478, 431] },
    'severni-amerika': { nazev: 'Severní Amerika', kontinent: 'Severní Amerika', limit: 240, vyrez: [0, 113, 650, 491] },
    'jizni-amerika': { nazev: 'Jižní Amerika', kontinent: 'Jižní Amerika', limit: 180, vyrez: [418, 559, 350, 435] },
    'oceanie': { nazev: 'Austrálie a Oceánie', kontinent: 'Austrálie a Oceánie', limit: 180, vyrez: [1546, 525, 454, 416] }
  };

  const VYCHOZI_REZIM = 'svet';
  const KLIC_REKORDU = 'geokviz-rekordy';
  const PRODLEVA_NEJEDNOZNACNE = 900;
  const MAX_PRIBLIZENI = 40;

  const el = {
    mapa: document.getElementById('mapa'),
    nacitani: document.getElementById('nacitani'),
    casovac: document.getElementById('casovac'),
    skore: document.getElementById('skore'),
    odpoved: document.getElementById('odpoved'),
    spustit: document.getElementById('spustit'),
    vzdat: document.getElementById('vzdat'),
    hlaska: document.getElementById('hlaska'),
    seznam: document.getElementById('seznam'),
    rekordy: document.getElementById('rekordy'),
    popisek: document.getElementById('popisek'),
    priblizit: document.getElementById('priblizit'),
    oddalit: document.getElementById('oddalit'),
    resetZoom: document.getElementById('resetZoom'),
    odkazyRezimu: document.querySelectorAll('.rezimy a')
  };

  const razeni = new Intl.Collator('cs');

  let staty = [];
  const statyPodleIso = new Map();
  let svg = null;
  let prvkyStatu = new Map();
  let znacky = [];
  let puvodniPohled = null;
  let pohled = null;
  let tazeni = null;

  const hra = {
    rezim: null,
    stav: 'pripraveno',
    statyRezimu: [],
    isoRezimu: new Set(),
    varianty: new Map(),
    uhodnute: new Set(),
    zbyva: 0,
    zacatek: 0,
    konec: 0,
    interval: null,
    odlozeni: null,
    cekajici: null
  };

  function normalizuj(text) {
    return text
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  function formatujCas(sekundy) {
    const s = Math.max(0, Math.round(sekundy));
    const minuty = Math.floor(s / 60);
    const zbytek = s % 60;
    return String(minuty).padStart(2, '0') + ':' + String(zbytek).padStart(2, '0');
  }

  function pocetStatuRezimu(klic) {
    const kontinent = REZIMY[klic].kontinent;
    return staty.filter(function (s) { return !kontinent || s.kontinent === kontinent; }).length;
  }

  async function nactiData() {
    el.spustit.disabled = true;
    try {
      const odpovedi = await Promise.all([fetch('data/staty.json'), fetch('data/mapa.svg')]);
      odpovedi.forEach(function (odpoved) {
        if (!odpoved.ok) {
          throw new Error(odpoved.url + ' vrátil stav ' + odpoved.status);
        }
      });
      const obsah = await Promise.all([odpovedi[0].json(), odpovedi[1].text()]);
      staty = obsah[0];
      staty.forEach(function (stat) { statyPodleIso.set(stat.iso, stat); });
      vlozMapu(obsah[1]);
      el.nacitani.remove();
      nastavUdalosti();
      zpracujHash();
    } catch (chyba) {
      el.nacitani.classList.add('chyba');
      el.nacitani.textContent = 'Data se nepodařilo načíst (' + chyba.message + '). Aplikaci je potřeba spustit přes webový server, ne přímo ze souboru.';
    }
  }

  function vlozMapu(text) {
    const dokument = new DOMParser().parseFromString(text, 'image/svg+xml');
    if (dokument.querySelector('parsererror')) {
      throw new Error('soubor s mapou je poškozený');
    }
    svg = document.importNode(dokument.documentElement, true);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Politická mapa světa');
    el.mapa.appendChild(svg);

    svg.querySelectorAll('.stat').forEach(function (prvek) {
      prvkyStatu.set(prvek.id, prvek);
    });
    znacky = Array.from(svg.querySelectorAll('.znacka'));

    const hodnoty = svg.getAttribute('viewBox').trim().split(/\s+/).map(Number);
    puvodniPohled = { x: hodnoty[0], y: hodnoty[1], w: hodnoty[2], h: hodnoty[3] };
  }

  function nastavUdalosti() {
    window.addEventListener('hashchange', zpracujHash);
    window.addEventListener('resize', aktualizujZnacky);

    el.odpoved.addEventListener('input', zpracujVstup);
    el.odpoved.addEventListener('keydown', function (udalost) {
      if (udalost.key === 'Enter' && hra.cekajici) {
        const iso = hra.cekajici;
        zrusOdlozeni();
        uznejStat(iso);
      }
    });

    el.spustit.addEventListener('click', spustHru);
    el.vzdat.addEventListener('click', function () { ukonciHru('vzdani'); });

    el.priblizit.addEventListener('click', function () { priblizNaStred(0.7); });
    el.oddalit.addEventListener('click', function () { priblizNaStred(1 / 0.7); });
    el.resetZoom.addEventListener('click', zobrazVyrezRezimu);

    el.mapa.addEventListener('wheel', function (udalost) {
      udalost.preventDefault();
      priblizNaBod(udalost.deltaY < 0 ? 0.8 : 1.25, udalost.clientX, udalost.clientY);
    }, { passive: false });

    el.mapa.addEventListener('pointerdown', zacniTazeni);
    el.mapa.addEventListener('pointermove', pohybUkazatele);
    el.mapa.addEventListener('pointerup', ukonciTazeni);
    el.mapa.addEventListener('pointercancel', ukonciTazeni);
    el.mapa.addEventListener('pointerleave', skryjPopisek);
  }

  function zpracujHash() {
    let klic = decodeURIComponent(window.location.hash.slice(1)).toLowerCase();
    if (!Object.prototype.hasOwnProperty.call(REZIMY, klic)) {
      klic = VYCHOZI_REZIM;
      history.replaceState(null, '', '#' + klic);
    }
    nastavRezim(klic);
  }

  function nastavRezim(klic) {
    const rezim = REZIMY[klic];
    zastavCasovac();
    zrusOdlozeni();

    hra.rezim = klic;
    hra.stav = 'pripraveno';
    hra.uhodnute.clear();
    hra.zbyva = rezim.limit;
    hra.statyRezimu = staty.filter(function (s) { return !rezim.kontinent || s.kontinent === rezim.kontinent; });
    hra.isoRezimu = new Set(hra.statyRezimu.map(function (s) { return s.iso; }));
    hra.varianty = new Map();
    hra.statyRezimu.forEach(function (stat) {
      stat.varianty.concat(stat.nazev).forEach(function (varianta) {
        hra.varianty.set(normalizuj(varianta), stat.iso);
      });
    });

    prvkyStatu.forEach(function (prvek, iso) {
      prvek.classList.remove('uhodnuto', 'chybi');
      prvek.classList.toggle('mimo', !hra.isoRezimu.has(iso));
    });

    el.odkazyRezimu.forEach(function (odkaz) {
      const aktivni = odkaz.dataset.rezim === klic;
      odkaz.classList.toggle('aktivni', aktivni);
      if (aktivni) {
        odkaz.setAttribute('aria-current', 'page');
      } else {
        odkaz.removeAttribute('aria-current');
      }
    });

    el.odpoved.value = '';
    el.odpoved.disabled = true;
    el.odpoved.placeholder = 'Spusťte hru a pište názvy států…';
    el.spustit.textContent = 'Spustit hru';
    el.spustit.disabled = false;
    el.vzdat.disabled = true;

    document.title = rezim.nazev + ' – Geografický kvíz – Státy světa';
    zobrazHlasku('Režim ' + rezim.nazev + ': ' + hra.statyRezimu.length + ' států, časový limit ' + formatujCas(rezim.limit) + '. Hru spustíte tlačítkem „Spustit hru“.', false);

    aktualizujCasovac();
    aktualizujSkore();
    vykresliSeznam(null);
    vykresliRekordy();
    zobrazVyrezRezimu();
    skryjPopisek();
  }

  function spustHru() {
    const rezim = REZIMY[hra.rezim];
    zastavCasovac();
    zrusOdlozeni();

    hra.stav = 'hraje';
    hra.uhodnute.clear();
    hra.zbyva = rezim.limit;
    hra.zacatek = Date.now();
    hra.konec = hra.zacatek + rezim.limit * 1000;
    hra.interval = setInterval(tik, 250);

    prvkyStatu.forEach(function (prvek) {
      prvek.classList.remove('uhodnuto', 'chybi');
    });

    el.odpoved.disabled = false;
    el.odpoved.value = '';
    el.odpoved.placeholder = 'Pište názvy států…';
    el.odpoved.focus();
    el.spustit.textContent = 'Restartovat';
    el.vzdat.disabled = false;

    zobrazHlasku('Hra běží. Pište názvy států, správné odpovědi se uznávají hned při psaní.', false);
    aktualizujCasovac();
    aktualizujSkore();
    vykresliSeznam(null);
  }

  function tik() {
    hra.zbyva = Math.max(0, Math.ceil((hra.konec - Date.now()) / 1000));
    aktualizujCasovac();
    if (hra.zbyva <= 0) {
      ukonciHru('cas');
    }
  }

  function zastavCasovac() {
    if (hra.interval) {
      clearInterval(hra.interval);
      hra.interval = null;
    }
  }

  function zrusOdlozeni() {
    if (hra.odlozeni) {
      clearTimeout(hra.odlozeni);
    }
    hra.odlozeni = null;
    hra.cekajici = null;
  }

  function zpracujVstup() {
    if (hra.stav !== 'hraje') {
      return;
    }
    zrusOdlozeni();

    const text = normalizuj(el.odpoved.value);
    if (!text) {
      return;
    }
    const iso = hra.varianty.get(text);
    if (!iso || hra.uhodnute.has(iso)) {
      return;
    }

    if (jeZacatkemDelsiVarianty(text, iso)) {
      hra.cekajici = iso;
      hra.odlozeni = setTimeout(function () {
        hra.odlozeni = null;
        hra.cekajici = null;
        uznejStat(iso);
      }, PRODLEVA_NEJEDNOZNACNE);
      return;
    }

    uznejStat(iso);
  }

  function jeZacatkemDelsiVarianty(text, iso) {
    for (const [varianta, jinyIso] of hra.varianty) {
      if (hra.uhodnute.has(jinyIso) || varianta.length <= text.length || !varianta.startsWith(text)) {
        continue;
      }
      if (jinyIso !== iso || varianta.charAt(text.length) === ' ') {
        return true;
      }
    }
    return false;
  }

  function uznejStat(iso) {
    if (hra.stav !== 'hraje' || hra.uhodnute.has(iso)) {
      return;
    }
    hra.uhodnute.add(iso);
    prvkyStatu.get(iso).classList.add('uhodnuto');

    el.odpoved.value = '';
    el.odpoved.classList.remove('zasah');
    void el.odpoved.offsetWidth;
    el.odpoved.classList.add('zasah');
    setTimeout(function () { el.odpoved.classList.remove('zasah'); }, 400);

    aktualizujSkore();
    vykresliSeznam(iso);

    if (hra.uhodnute.size === hra.statyRezimu.length) {
      ukonciHru('vse');
    }
  }

  function ukonciHru(duvod) {
    if (hra.stav !== 'hraje') {
      return;
    }
    zastavCasovac();
    zrusOdlozeni();
    hra.stav = 'konec';

    const rezim = REZIMY[hra.rezim];
    const cas = Math.min(rezim.limit, Math.round((Date.now() - hra.zacatek) / 1000));
    const pocet = hra.uhodnute.size;
    const celkem = hra.statyRezimu.length;

    hra.statyRezimu.forEach(function (stat) {
      if (!hra.uhodnute.has(stat.iso)) {
        prvkyStatu.get(stat.iso).classList.add('chybi');
      }
    });

    el.odpoved.value = '';
    el.odpoved.disabled = true;
    el.odpoved.placeholder = 'Hra skončila.';
    el.vzdat.disabled = true;
    el.spustit.textContent = 'Restartovat';

    const novyRekord = ulozRekord(hra.rezim, pocet, cas);
    let zprava;
    if (duvod === 'vse') {
      zprava = 'Výborně! Uhodli jste všech ' + celkem + ' států za ' + formatujCas(cas) + '.';
    } else if (duvod === 'cas') {
      zprava = 'Čas vypršel. Uhodli jste ' + pocet + ' z ' + celkem + ' států.';
    } else {
      zprava = 'Vzdali jste to po ' + formatujCas(cas) + '. Uhodli jste ' + pocet + ' z ' + celkem + ' států.';
    }
    if (pocet < celkem) {
      zprava += ' Neuhodnuté státy jsou na mapě a v seznamu červeně.';
    }
    if (novyRekord) {
      zprava += ' Nový osobní rekord!';
    }
    zobrazHlasku(zprava, true);

    vykresliSeznam(null);
    vykresliRekordy();
  }

  function zobrazHlasku(text, konec) {
    el.hlaska.textContent = text;
    el.hlaska.classList.toggle('konec', konec);
  }

  function aktualizujCasovac() {
    el.casovac.textContent = formatujCas(hra.zbyva);
    el.casovac.classList.toggle('dochazi', hra.stav === 'hraje' && hra.zbyva <= 30);
  }

  function aktualizujSkore() {
    el.skore.textContent = hra.uhodnute.size + ' / ' + hra.statyRezimu.length;
  }

  function vykresliSeznam(noveIso) {
    const rezim = REZIMY[hra.rezim];
    const kontinenty = rezim.kontinent ? [rezim.kontinent] : KONTINENTY;
    const fragment = document.createDocumentFragment();

    kontinenty.forEach(function (kontinent) {
      const statyKontinentu = hra.statyRezimu
        .filter(function (s) { return s.kontinent === kontinent; })
        .sort(function (a, b) { return razeni.compare(a.nazev, b.nazev); });
      const pocetUhodnutych = statyKontinentu.filter(function (s) { return hra.uhodnute.has(s.iso); }).length;

      const sekce = document.createElement('section');
      sekce.className = 'kontinent';

      const nadpis = document.createElement('h3');
      nadpis.textContent = kontinent;
      const pocitadlo = document.createElement('span');
      pocitadlo.textContent = pocetUhodnutych + ' / ' + statyKontinentu.length;
      nadpis.appendChild(pocitadlo);
      sekce.appendChild(nadpis);

      const seznam = document.createElement('ul');
      statyKontinentu.forEach(function (stat) {
        const uhodnuto = hra.uhodnute.has(stat.iso);
        if (!uhodnuto && hra.stav !== 'konec') {
          return;
        }
        const polozka = document.createElement('li');
        polozka.textContent = stat.nazev;
        polozka.className = uhodnuto ? 'uhodnuto' : 'chybi';
        if (stat.iso === noveIso) {
          polozka.classList.add('nove');
        }
        seznam.appendChild(polozka);
      });
      sekce.appendChild(seznam);
      fragment.appendChild(sekce);
    });

    el.seznam.classList.toggle('jeden', kontinenty.length === 1);
    el.seznam.replaceChildren(fragment);
  }

  function nactiRekordy() {
    try {
      const data = JSON.parse(localStorage.getItem(KLIC_REKORDU));
      return data && typeof data === 'object' ? data : {};
    } catch (chyba) {
      return {};
    }
  }

  function ulozRekord(klic, pocet, cas) {
    if (pocet === 0) {
      return false;
    }
    const rekordy = nactiRekordy();
    const stary = rekordy[klic];
    if (stary && (stary.pocet > pocet || (stary.pocet === pocet && stary.cas <= cas))) {
      return false;
    }
    rekordy[klic] = { pocet: pocet, cas: cas, datum: new Date().toISOString() };
    try {
      localStorage.setItem(KLIC_REKORDU, JSON.stringify(rekordy));
    } catch (chyba) {
      return false;
    }
    return true;
  }

  function vykresliRekordy() {
    const rekordy = nactiRekordy();
    const fragment = document.createDocumentFragment();

    Object.keys(REZIMY).forEach(function (klic) {
      const radek = document.createElement('tr');
      radek.classList.toggle('aktivni', klic === hra.rezim);
      const rekord = rekordy[klic];

      const bunkaRezim = document.createElement('td');
      bunkaRezim.textContent = REZIMY[klic].nazev;
      const bunkaPocet = document.createElement('td');
      const bunkaCas = document.createElement('td');

      if (rekord) {
        bunkaPocet.textContent = rekord.pocet + ' / ' + pocetStatuRezimu(klic);
        bunkaCas.textContent = formatujCas(rekord.cas);
      } else {
        bunkaPocet.textContent = '–';
        bunkaCas.textContent = '–';
        bunkaPocet.className = 'prazdne';
        bunkaCas.className = 'prazdne';
      }

      radek.append(bunkaRezim, bunkaPocet, bunkaCas);
      fragment.appendChild(radek);
    });

    el.rekordy.replaceChildren(fragment);
  }

  function zobrazVyrezRezimu() {
    const vyrez = REZIMY[hra.rezim].vyrez;
    if (vyrez) {
      nastavPohled({ x: vyrez[0], y: vyrez[1], w: vyrez[2], h: vyrez[3] });
    } else {
      nastavPohled(Object.assign({}, puvodniPohled));
    }
  }

  function nastavPohled(novy) {
    const minSirka = puvodniPohled.w / MAX_PRIBLIZENI;
    if (novy.w < minSirka) {
      const pomer = minSirka / novy.w;
      novy.x -= (novy.w * pomer - novy.w) / 2;
      novy.y -= (novy.h * pomer - novy.h) / 2;
      novy.w *= pomer;
      novy.h *= pomer;
    }
    novy.x = Math.min(Math.max(novy.x, puvodniPohled.x - novy.w / 2), puvodniPohled.x + puvodniPohled.w - novy.w / 2);
    novy.y = Math.min(Math.max(novy.y, puvodniPohled.y - novy.h / 2), puvodniPohled.y + puvodniPohled.h - novy.h / 2);
    pohled = novy;
    svg.setAttribute('viewBox', [novy.x, novy.y, novy.w, novy.h].map(function (v) { return v.toFixed(2); }).join(' '));
    aktualizujZnacky();
  }

  function aktualizujZnacky() {
    const matice = svg && svg.getScreenCTM();
    if (!matice || !matice.a) {
      return;
    }
    const polomer = (3.5 / matice.a).toFixed(3);
    znacky.forEach(function (znacka) {
      znacka.setAttribute('r', polomer);
    });
  }

  function priblizNaBod(faktor, klientX, klientY) {
    const matice = svg.getScreenCTM();
    if (!matice) {
      return;
    }
    const bod = new DOMPoint(klientX, klientY).matrixTransform(matice.inverse());
    let f = faktor;
    if (f > 1) {
      f = Math.min(f, Math.max(1, (puvodniPohled.w * 1.2) / pohled.w), Math.max(1, (puvodniPohled.h * 1.2) / pohled.h));
    }
    nastavPohled({
      x: bod.x - (bod.x - pohled.x) * f,
      y: bod.y - (bod.y - pohled.y) * f,
      w: pohled.w * f,
      h: pohled.h * f
    });
  }

  function priblizNaStred(faktor) {
    const obdelnik = svg.getBoundingClientRect();
    priblizNaBod(faktor, obdelnik.left + obdelnik.width / 2, obdelnik.top + obdelnik.height / 2);
  }

  function zacniTazeni(udalost) {
    if (udalost.button !== 0) {
      return;
    }
    const matice = svg.getScreenCTM();
    if (!matice) {
      return;
    }
    tazeni = {
      id: udalost.pointerId,
      x: udalost.clientX,
      y: udalost.clientY,
      pohled: Object.assign({}, pohled),
      meritko: matice.a,
      posunuto: false
    };
  }

  function pohybUkazatele(udalost) {
    if (tazeni && udalost.pointerId === tazeni.id) {
      const dx = udalost.clientX - tazeni.x;
      const dy = udalost.clientY - tazeni.y;
      if (!tazeni.posunuto && Math.hypot(dx, dy) > 4) {
        tazeni.posunuto = true;
        el.mapa.classList.add('tazeni');
        el.mapa.setPointerCapture(tazeni.id);
        skryjPopisek();
      }
      if (tazeni.posunuto) {
        nastavPohled({
          x: tazeni.pohled.x - dx / tazeni.meritko,
          y: tazeni.pohled.y - dy / tazeni.meritko,
          w: tazeni.pohled.w,
          h: tazeni.pohled.h
        });
        return;
      }
    }
    aktualizujPopisek(udalost);
  }

  function ukonciTazeni(udalost) {
    if (!tazeni || udalost.pointerId !== tazeni.id) {
      return;
    }
    if (el.mapa.hasPointerCapture(tazeni.id)) {
      el.mapa.releasePointerCapture(tazeni.id);
    }
    el.mapa.classList.remove('tazeni');
    tazeni = null;
  }

  function aktualizujPopisek(udalost) {
    const cil = udalost.target instanceof Element ? udalost.target.closest('.stat') : null;
    if (!cil || !(cil.classList.contains('uhodnuto') || cil.classList.contains('chybi'))) {
      skryjPopisek();
      return;
    }
    const stat = statyPodleIso.get(cil.id);
    if (!stat) {
      skryjPopisek();
      return;
    }
    const panel = el.mapa.parentElement.getBoundingClientRect();
    el.popisek.textContent = stat.nazev;
    el.popisek.style.left = (udalost.clientX - panel.left) + 'px';
    el.popisek.style.top = (udalost.clientY - panel.top) + 'px';
    el.popisek.hidden = false;
  }

  function skryjPopisek() {
    el.popisek.hidden = true;
  }

  nactiData();
})();
