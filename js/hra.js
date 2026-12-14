import { KONTINENTY, PRODLEVA_NEJEDNOZNACNE, REZIMY } from './konfigurace.js';
import { formatujCas, normalizuj, vyberStatyRezimu } from './pomocne.js';
import { oznacChybejici, oznacUhodnuty, pripravMapuRezimu, vycistiVysledky } from './mapa.js';
import { vykresliSeznam } from './seznam.js';
import { ulozRekord, vykresliRekordy } from './rekordy.js';
import { nastavOvladani, oznacAktivniRezim, potvrdZasah, zobrazCas, zobrazHlasku, zobrazSkore } from './lista.js';

let vsechnyStaty = [];

const hra = {
  rezim: null,
  stav: 'pripraveno',
  statyRezimu: [],
  varianty: new Map(),
  uhodnute: new Set(),
  zbyva: 0,
  zacatek: 0,
  konec: 0,
  interval: null,
  odlozeni: null,
  cekajici: null
};

export function nastavStaty(staty) {
  vsechnyStaty = staty;
}

export function nastavRezim(klic) {
  const rezim = REZIMY[klic];
  zastavCasovac();
  zrusOdlozeni();

  hra.rezim = klic;
  hra.stav = 'pripraveno';
  hra.uhodnute.clear();
  hra.zbyva = rezim.limit;
  hra.statyRezimu = vyberStatyRezimu(vsechnyStaty, rezim);
  hra.varianty = sestavVarianty(hra.statyRezimu);

  const isoRezimu = new Set(hra.statyRezimu.map((stat) => stat.iso));
  pripravMapuRezimu(isoRezimu, rezim.vyrez);
  oznacAktivniRezim(klic);
  nastavOvladani(hra.stav);

  document.title = 'Geografický kvíz: ' + rezim.nazev;
  zobrazHlasku('Režim ' + rezim.nazev + ': ' + hra.statyRezimu.length + ' států, časový limit ' + formatujCas(rezim.limit) + '. Hru spustíte tlačítkem „Spustit hru“.', false);
  obnovZobrazeni(null);
  vykresliRekordy(hra.rezim, vsechnyStaty);
}

export function spustHru() {
  const rezim = REZIMY[hra.rezim];
  zastavCasovac();
  zrusOdlozeni();

  hra.stav = 'hraje';
  hra.uhodnute.clear();
  hra.zbyva = rezim.limit;
  hra.zacatek = Date.now();
  hra.konec = hra.zacatek + rezim.limit * 1000;
  hra.interval = setInterval(tik, 250);

  vycistiVysledky();
  nastavOvladani(hra.stav);
  zobrazHlasku('Hra běží. Pište názvy států, správné odpovědi se uznávají hned při psaní.', false);
  obnovZobrazeni(null);
}

export function zpracujOdpoved(napsanyText) {
  if (hra.stav !== 'hraje') {
    return;
  }
  zrusOdlozeni();

  const text = normalizuj(napsanyText);
  const iso = hra.varianty.get(text);
  if (!text || !iso || hra.uhodnute.has(iso)) {
    return;
  }

  if (jeZacatkemDelsiVarianty(text, iso)) {
    hra.cekajici = iso;
    hra.odlozeni = setTimeout(() => {
      hra.odlozeni = null;
      hra.cekajici = null;
      uznejStat(iso);
    }, PRODLEVA_NEJEDNOZNACNE);
    return;
  }

  uznejStat(iso);
}

export function potvrdCekajiciOdpoved() {
  if (hra.cekajici) {
    const iso = hra.cekajici;
    zrusOdlozeni();
    uznejStat(iso);
  }
}

export function vzdatHru() {
  ukonciHru('vzdani');
}

function sestavVarianty(staty) {
  const varianty = new Map();
  staty.forEach((stat) => {
    stat.varianty.concat(stat.nazev).forEach((varianta) => {
      varianty.set(normalizuj(varianta), stat.iso);
    });
  });
  return varianty;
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
  oznacUhodnuty(iso);
  potvrdZasah();
  obnovZobrazeni(iso);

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

  hra.statyRezimu
    .filter((stat) => !hra.uhodnute.has(stat.iso))
    .forEach((stat) => oznacChybejici(stat.iso));

  nastavOvladani(hra.stav);
  const novyRekord = ulozRekord(hra.rezim, pocet, cas);
  zobrazHlasku(sestavZaverecnouZpravu(duvod, pocet, celkem, cas, novyRekord), true);
  obnovZobrazeni(null);
  vykresliRekordy(hra.rezim, vsechnyStaty);
}

function sestavZaverecnouZpravu(duvod, pocet, celkem, cas, novyRekord) {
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
  return zprava;
}

function obnovZobrazeni(noveIso) {
  const rezim = REZIMY[hra.rezim];
  zobrazCas(hra.zbyva, hra.stav === 'hraje');
  zobrazSkore(hra.uhodnute.size, hra.statyRezimu.length);
  vykresliSeznam({
    kontinenty: rezim.kontinent ? [rezim.kontinent] : KONTINENTY,
    statyRezimu: hra.statyRezimu,
    uhodnute: hra.uhodnute,
    ukazatChybejici: hra.stav === 'konec',
    noveIso
  });
}

function tik() {
  hra.zbyva = Math.max(0, Math.ceil((hra.konec - Date.now()) / 1000));
  zobrazCas(hra.zbyva, true);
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
