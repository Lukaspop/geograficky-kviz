import { REZIMY, VYCHOZI_REZIM } from './konfigurace.js';
import { el } from './prvky.js';
import { nactiData } from './data.js';
import { nastavOvladaniMapy, vlozMapu } from './mapa.js';
import { nastavRezim, nastavStaty, potvrdCekajiciOdpoved, spustHru, vzdatHru, zpracujOdpoved } from './hra.js';

async function spustAplikaci() {
  el.spustit.disabled = true;
  try {
    const { staty, mapa } = await nactiData();
    vlozMapu(mapa, staty);
    nastavStaty(staty);
    el.nacitani.remove();
    nastavUdalosti();
    zpracujHash();
  } catch (chyba) {
    el.nacitani.classList.add('chyba');
    el.nacitani.textContent = 'Data se nepodařilo načíst (' + chyba.message + '). Aplikaci je potřeba spustit přes webový server, ne přímo ze souboru.';
  }
}

function nastavUdalosti() {
  window.addEventListener('hashchange', zpracujHash);

  el.odpoved.addEventListener('input', () => zpracujOdpoved(el.odpoved.value));
  el.odpoved.addEventListener('keydown', (udalost) => {
    if (udalost.key === 'Enter') {
      potvrdCekajiciOdpoved();
    }
  });

  el.spustit.addEventListener('click', spustHru);
  el.vzdat.addEventListener('click', vzdatHru);

  nastavOvladaniMapy();
}

function zpracujHash() {
  let klic = decodeURIComponent(window.location.hash.slice(1)).toLowerCase();
  if (!Object.hasOwn(REZIMY, klic)) {
    klic = VYCHOZI_REZIM;
    history.replaceState(null, '', '#' + klic);
  }
  nastavRezim(klic);
}

spustAplikaci();
