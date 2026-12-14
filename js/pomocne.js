export function normalizuj(text) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function formatujCas(sekundy) {
  const s = Math.max(0, Math.round(sekundy));
  const minuty = Math.floor(s / 60);
  const zbytek = s % 60;
  return String(minuty).padStart(2, '0') + ':' + String(zbytek).padStart(2, '0');
}

export function vyberStatyRezimu(staty, rezim) {
  return staty.filter((stat) => !rezim.kontinent || stat.kontinent === rezim.kontinent);
}
