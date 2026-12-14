import { el } from './prvky.js';

const razeni = new Intl.Collator('cs');

export function vykresliSeznam({ kontinenty, statyRezimu, uhodnute, ukazatChybejici, noveIso }) {
  const fragment = document.createDocumentFragment();

  kontinenty.forEach((kontinent) => {
    const statyKontinentu = statyRezimu
      .filter((stat) => stat.kontinent === kontinent)
      .sort((a, b) => razeni.compare(a.nazev, b.nazev));
    const pocetUhodnutych = statyKontinentu.filter((stat) => uhodnute.has(stat.iso)).length;

    const sekce = document.createElement('section');
    sekce.className = 'kontinent';
    sekce.dataset.kontinent = kontinent;

    const nadpis = document.createElement('h3');
    nadpis.textContent = kontinent;
    const pocitadlo = document.createElement('span');
    pocitadlo.textContent = pocetUhodnutych + ' / ' + statyKontinentu.length;
    nadpis.appendChild(pocitadlo);
    sekce.appendChild(nadpis);

    const seznam = document.createElement('ul');
    statyKontinentu.forEach((stat) => {
      const uhodnuto = uhodnute.has(stat.iso);
      if (!uhodnuto && !ukazatChybejici) {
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
