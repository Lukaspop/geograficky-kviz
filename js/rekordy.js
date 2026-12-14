import { KLIC_REKORDU, REZIMY } from './konfigurace.js';
import { formatujCas, vyberStatyRezimu } from './pomocne.js';
import { el } from './prvky.js';

function nactiRekordy() {
  try {
    const data = JSON.parse(localStorage.getItem(KLIC_REKORDU));
    return data && typeof data === 'object' ? data : {};
  } catch (chyba) {
    return {};
  }
}

export function ulozRekord(klicRezimu, pocet, cas) {
  if (pocet === 0) {
    return false;
  }
  const rekordy = nactiRekordy();
  const stary = rekordy[klicRezimu];
  if (stary && (stary.pocet > pocet || (stary.pocet === pocet && stary.cas <= cas))) {
    return false;
  }
  rekordy[klicRezimu] = { pocet, cas, datum: new Date().toISOString() };
  try {
    localStorage.setItem(KLIC_REKORDU, JSON.stringify(rekordy));
  } catch (chyba) {
    return false;
  }
  return true;
}

export function vykresliRekordy(aktivniRezim, staty) {
  const rekordy = nactiRekordy();
  const fragment = document.createDocumentFragment();

  Object.entries(REZIMY).forEach(([klic, rezim]) => {
    const radek = document.createElement('tr');
    radek.classList.toggle('aktivni', klic === aktivniRezim);
    const rekord = rekordy[klic];

    const bunkaRezim = document.createElement('td');
    bunkaRezim.textContent = rezim.nazev;
    const bunkaPocet = document.createElement('td');
    const bunkaCas = document.createElement('td');

    if (rekord) {
      bunkaPocet.textContent = rekord.pocet + ' / ' + vyberStatyRezimu(staty, rezim).length;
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
