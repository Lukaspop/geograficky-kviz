export const KONTINENTY = ['Evropa', 'Asie', 'Afrika', 'Severní Amerika', 'Jižní Amerika', 'Austrálie a Oceánie'];

export const REZIMY = {
  'svet': { nazev: 'Celý svět', kontinent: null, limit: 900, vyrez: null },
  'evropa': { nazev: 'Evropa', kontinent: 'Evropa', limit: 300, vyrez: [796, 145, 389, 295] },
  'asie': { nazev: 'Asie', kontinent: 'Asie', limit: 300, vyrez: [1074, 288, 694, 416] },
  'afrika': { nazev: 'Afrika', kontinent: 'Afrika', limit: 300, vyrez: [791, 415, 478, 431] },
  'severni-amerika': { nazev: 'Severní Amerika', kontinent: 'Severní Amerika', limit: 240, vyrez: [0, 113, 650, 491] },
  'jizni-amerika': { nazev: 'Jižní Amerika', kontinent: 'Jižní Amerika', limit: 180, vyrez: [418, 559, 350, 435] },
  'oceanie': { nazev: 'Austrálie a Oceánie', kontinent: 'Austrálie a Oceánie', limit: 180, vyrez: [1546, 525, 454, 416] }
};

export const VYCHOZI_REZIM = 'svet';
export const KLIC_REKORDU = 'geokviz-rekordy';
export const PRODLEVA_NEJEDNOZNACNE = 900;
export const MAX_PRIBLIZENI = 40;
export const VAROVANI_CASU = 30;
