export async function nactiData() {
  const odpovedi = await Promise.all([fetch('data/staty.json'), fetch('data/mapa.svg')]);
  odpovedi.forEach((odpoved) => {
    if (!odpoved.ok) {
      throw new Error(odpoved.url + ' vrátil stav ' + odpoved.status);
    }
  });
  const [staty, mapa] = await Promise.all([odpovedi[0].json(), odpovedi[1].text()]);
  return { staty, mapa };
}
