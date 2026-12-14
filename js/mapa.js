import { MAX_PRIBLIZENI } from './konfigurace.js';
import { el } from './prvky.js';

let svg = null;
const prvkyStatu = new Map();
const nazvyStatu = new Map();
let znacky = [];
let puvodniPohled = null;
let pohled = null;
let aktualniVyrez = null;
let tazeni = null;

export function vlozMapu(text, staty) {
  const dokument = new DOMParser().parseFromString(text, 'image/svg+xml');
  if (dokument.querySelector('parsererror')) {
    throw new Error('soubor s mapou je poškozený');
  }
  svg = document.importNode(dokument.documentElement, true);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Politická mapa světa');
  el.mapa.appendChild(svg);

  svg.querySelectorAll('.stat').forEach((prvek) => prvkyStatu.set(prvek.id, prvek));
  staty.forEach((stat) => nazvyStatu.set(stat.iso, stat.nazev));
  znacky = Array.from(svg.querySelectorAll('.znacka'));

  const [x, y, w, h] = svg.getAttribute('viewBox').trim().split(/\s+/).map(Number);
  puvodniPohled = { x, y, w, h };
}

export function nastavOvladaniMapy() {
  window.addEventListener('resize', aktualizujZnacky);

  el.priblizit.addEventListener('click', () => priblizNaStred(0.7));
  el.oddalit.addEventListener('click', () => priblizNaStred(1 / 0.7));
  el.resetZoom.addEventListener('click', zobrazVychoziVyrez);

  el.mapa.addEventListener('wheel', (udalost) => {
    udalost.preventDefault();
    priblizNaBod(udalost.deltaY < 0 ? 0.8 : 1.25, udalost.clientX, udalost.clientY);
  }, { passive: false });

  el.mapa.addEventListener('pointerdown', zacniTazeni);
  el.mapa.addEventListener('pointermove', pohybUkazatele);
  el.mapa.addEventListener('pointerup', ukonciTazeni);
  el.mapa.addEventListener('pointercancel', ukonciTazeni);
  el.mapa.addEventListener('pointerleave', skryjPopisek);
}

export function pripravMapuRezimu(isoRezimu, vyrez) {
  prvkyStatu.forEach((prvek, iso) => {
    prvek.classList.remove('uhodnuto', 'chybi');
    prvek.classList.toggle('mimo', !isoRezimu.has(iso));
  });
  aktualniVyrez = vyrez;
  zobrazVychoziVyrez();
  skryjPopisek();
}

export function vycistiVysledky() {
  prvkyStatu.forEach((prvek) => prvek.classList.remove('uhodnuto', 'chybi'));
}

export function oznacUhodnuty(iso) {
  prvkyStatu.get(iso).classList.add('uhodnuto');
}

export function oznacChybejici(iso) {
  prvkyStatu.get(iso).classList.add('chybi');
}

function zobrazVychoziVyrez() {
  if (aktualniVyrez) {
    const [x, y, w, h] = aktualniVyrez;
    nastavPohled({ x, y, w, h });
  } else {
    nastavPohled({ ...puvodniPohled });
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
  svg.setAttribute('viewBox', [novy.x, novy.y, novy.w, novy.h].map((v) => v.toFixed(2)).join(' '));
  aktualizujZnacky();
}

function aktualizujZnacky() {
  const matice = svg && svg.getScreenCTM();
  if (!matice || !matice.a) {
    return;
  }
  const polomer = (3.5 / matice.a).toFixed(3);
  znacky.forEach((znacka) => znacka.setAttribute('r', polomer));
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
    pohled: { ...pohled },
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
  const odhaleny = cil && (cil.classList.contains('uhodnuto') || cil.classList.contains('chybi'));
  if (!odhaleny || !nazvyStatu.has(cil.id)) {
    skryjPopisek();
    return;
  }
  const panel = el.mapa.parentElement.getBoundingClientRect();
  el.popisek.textContent = nazvyStatu.get(cil.id);
  el.popisek.style.left = (udalost.clientX - panel.left) + 'px';
  el.popisek.style.top = (udalost.clientY - panel.top) + 'px';
  el.popisek.hidden = false;
}

function skryjPopisek() {
  el.popisek.hidden = true;
}
