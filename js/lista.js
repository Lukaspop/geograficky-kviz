import { VAROVANI_CASU } from './konfigurace.js';
import { formatujCas } from './pomocne.js';
import { el } from './prvky.js';

export function zobrazHlasku(text, konec) {
  el.hlaska.textContent = text;
  el.hlaska.classList.toggle('konec', konec);
}

export function zobrazCas(zbyva, hraBezi) {
  el.casovac.textContent = formatujCas(zbyva);
  el.casovac.classList.toggle('dochazi', hraBezi && zbyva <= VAROVANI_CASU);
}

export function zobrazSkore(pocet, celkem) {
  el.skore.textContent = pocet + ' / ' + celkem;
  el.postup.style.width = (celkem ? (pocet / celkem) * 100 : 0) + '%';
}

export function oznacAktivniRezim(klic) {
  el.odkazyRezimu.forEach((odkaz) => {
    const aktivni = odkaz.dataset.rezim === klic;
    odkaz.classList.toggle('aktivni', aktivni);
    if (aktivni) {
      odkaz.setAttribute('aria-current', 'page');
    } else {
      odkaz.removeAttribute('aria-current');
    }
  });
}

export function nastavOvladani(stav) {
  const hraBezi = stav === 'hraje';
  el.odpoved.value = '';
  el.odpoved.disabled = !hraBezi;
  el.vzdat.disabled = !hraBezi;
  el.spustit.disabled = false;
  el.spustit.textContent = stav === 'pripraveno' ? 'Spustit hru' : 'Restartovat';

  if (stav === 'pripraveno') {
    el.odpoved.placeholder = 'Spusťte hru a pište názvy států…';
  } else if (hraBezi) {
    el.odpoved.placeholder = 'Pište názvy států…';
    el.odpoved.focus();
  } else {
    el.odpoved.placeholder = 'Hra skončila.';
  }
}

export function potvrdZasah() {
  el.odpoved.value = '';
  el.odpoved.classList.remove('zasah');
  void el.odpoved.offsetWidth;
  el.odpoved.classList.add('zasah');
  setTimeout(() => el.odpoved.classList.remove('zasah'), 400);
}
