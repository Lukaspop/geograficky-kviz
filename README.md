# Geografický kvíz: Státy světa

Autor: **Marek Příbrský**

Webová hra pro předmět 4IZ268 (VŠE). Hráč v časovém limitu píše názvy států a uhodnuté státy se mu vybarvují na mapě. Hraje se celý svět (195 států, 15 minut) nebo jeden kontinent s kratším limitem.

Aplikace je napsaná v čistém HTML, CSS a JavaScriptu bez knihoven a bez backendu, takže poběží na jakémkoli statickém hostingu (např. eso.vse.cz).

## Spuštění

Aplikace načítá data přes `fetch()`, proto ji nejde otevřít dvojklikem na `index.html` (adresa `file://`). Potřebuje webový server:

```bash
python3 -m http.server 6767
```

Potom stačí otevřít http://localhost:6767 v prohlížeči. Na Windows funguje i `python -m http.server 6767`, případně `npx serve -l 6767` nebo rozšíření Live Server ve VS Code.

## Rozložení stránky

Na počítači (okno širší než 1 000 px a vyšší než 600 px) zabírá aplikace přesně celou obrazovku a stránka se neposouvá: nahoře je lišta s režimy a ovládáním, vlevo mapa přes celou zbývající plochu a vpravo boční panel s rekordy, seznamem států a patičkou. Dlouhý seznam států se posouvá jen uvnitř panelu. Na menších obrazovkách se části skládají pod sebe a stránka se posouvá běžně. Řídí to media query `(min-width: 1000px) and (min-height: 600px)` na konci `css/style.css`.

## Struktura souborů

```
index.html            kostra stránky: lišta, mapa, rekordy, seznam
css/style.css         všechny styly
js/app.js             vstupní bod: načte data, napojí události, řídí adresu URL
js/konfigurace.js     herní režimy, časové limity a další konstanty
js/prvky.js           odkazy na prvky stránky (tlačítka, pole, panely)
js/data.js            stažení dat ze serveru (AJAX)
js/hra.js             herní logika: stav hry, vyhodnocování odpovědí, časovač, konec hry
js/mapa.js            SVG mapa: vložení, obarvování států, zoom, posun, popisek
js/seznam.js          abecední seznam států rozdělený podle kontinentů
js/rekordy.js         osobní rekordy v localStorage a jejich tabulka
js/lista.js           horní lišta: čas, skóre, hláška, stav tlačítek
js/pomocne.js         drobné funkce: normalizace textu, formát času, výběr států
data/staty.json       195 států s českými názvy a variantami
data/mapa.svg         mapa světa, každý stát má id podle kódu ISO
```

JavaScript je rozdělený do ES modulů (`import` / `export`). V `index.html` se načítá jen `js/app.js` přes `<script type="module">` a ten si ostatní moduly natáhne sám.

## Jak moduly spolupracují

```
app.js ──► data.js        stáhne staty.json a mapa.svg
   │
   ├────► mapa.js         vloží SVG do stránky, nastaví zoom a posun
   │
   └────► hra.js          řídí hru; při každé změně volá:
             ├── mapa.js      obarvení státu
             ├── seznam.js    překreslení seznamu
             ├── rekordy.js   uložení a zobrazení rekordu
             └── lista.js     čas, skóre, hláška, tlačítka
```

Všechny moduly sdílejí `konfigurace.js` (nastavení), `prvky.js` (prvky stránky) a `pomocne.js` (pomocné funkce).

## Průběh aplikace krok za krokem

1. **Načtení** (`app.js`, funkce `spustAplikaci`): zobrazí se indikátor načítání a `nactiData()` z `data.js` stáhne oba soubory současně (`Promise.all`). Když se to nepovede, místo mapy se zobrazí chybová hláška.
2. **Vložení mapy** (`mapa.js`, `vlozMapu`): text SVG se převede přes `DOMParser` na prvky a vloží se do stránky. Díky tomu jde každý stát obarvit přidáním CSS třídy.
3. **Výběr režimu z adresy** (`app.js`, `zpracujHash`): přečte část adresy za `#` (např. `#evropa`). Neplatná nebo chybějící hodnota se nahradí `#svet`. Funkce běží při startu i při každé události `hashchange`, takže fungují tlačítka Zpět a Vpřed i přímý odkaz na režim.
4. **Příprava režimu** (`hra.js`, `nastavRezim`): vybere státy daného kontinentu, sestaví slovník variant názvů, zešedne státy mimo režim, přiblíží mapu na kontinent a vykreslí rekordy.
5. **Start** (`hra.js`, `spustHru`): odemkne vstupní pole a spustí časovač (`setInterval` každých 250 ms). Zbývající čas se počítá z koncového okamžiku, ne odečítáním, aby se nezpožďoval.
6. **Psaní** (`hra.js`, `zpracujOdpoved`): volá se při každé události `input`, tedy bez Enteru. Text se normalizuje a hledá ve slovníku variant. Při shodě se stát uzná (`uznejStat`): pole se vymaže, stát na mapě zezelená a objeví se v seznamu.
7. **Konec** (`hra.js`, `ukonciHru`): nastane při vypršení času, po kliknutí na „Vzdát hru“, nebo když hráč uhodne všechno. Neuhodnuté státy zčervenají na mapě i v seznamu a uloží se rekord.

## Kde je co z požadavků zadání

| Požadavek | Kde v kódu |
| --- | --- |
| Asynchronní načtení dat (AJAX, `fetch`) | `js/data.js`, `nactiData` |
| Indikátor načítání | `index.html` (`#nacitani`), `css/style.css` (`.spinner`), odstraní ho `app.js` |
| SVG vložené do DOM a obarvování států | `js/mapa.js`, `vlozMapu`, `oznacUhodnuty`, `oznacChybejici` |
| Vyhodnocování při psaní (událost `input`) | `js/app.js`, `nastavUdalosti` → `js/hra.js`, `zpracujOdpoved` |
| Ignorování velikosti písmen, mezer a diakritiky | `js/pomocne.js`, `normalizuj` |
| Stát nejde započítat dvakrát | `js/hra.js`, množina `hra.uhodnute` |
| Abecední seznam podle kontinentů | `js/seznam.js`, `vykresliSeznam` (řazení `Intl.Collator('cs')`) |
| Režimy a časové limity | `js/konfigurace.js`, objekt `REZIMY` |
| Režim v adrese URL a `hashchange` | `js/app.js`, `zpracujHash` |
| Spustit / Restartovat, Vzdát hru | `js/hra.js`, `spustHru`, `vzdatHru`; texty tlačítek `js/lista.js`, `nastavOvladani` |
| Odpočet MM:SS a počítadlo skóre | `js/lista.js`, `zobrazCas`, `zobrazSkore`; formát `js/pomocne.js`, `formatujCas` |
| Zoom a posun mapy | `js/mapa.js`, `priblizNaBod`, `priblizNaStred`, `nastavPohled`, `zacniTazeni` |
| Popisek s názvem státu | `js/mapa.js`, `aktualizujPopisek` |
| Neuhodnuté státy červeně | `js/hra.js`, `ukonciHru`; barvy `css/style.css` (`.chybi`) |
| Osobní rekordy v localStorage | `js/rekordy.js`, `ulozRekord`, `vykresliRekordy` |

## Podrobnosti, na které se může někdo zeptat

### Normalizace textu

`normalizuj` v `js/pomocne.js` udělá z textu tvar, ve kterém se dá porovnávat:

1. `normalize('NFD')` rozloží písmena s diakritikou na písmeno a znaménko („č“ → „c“ + háček),
2. regulární výraz `[̀-ͯ]` znaménka odstraní,
3. převod na malá písmena,
4. všechno kromě písmen a číslic se nahradí mezerou a mezery se sloučí.

Z „ Česká  Republika “ tak vznikne „ceska republika“. Stejně se při startu režimu normalizují všechny varianty ze `staty.json` (`sestavVarianty` v `hra.js`), takže porovnání je jen vyhledání v `Map`.

### Názvy, které jsou začátkem jiného názvu

„Niger“ je začátek „Nigérie“, „Guinea“ začátek „Guinea-Bissau“. Kdyby se „niger“ uznal okamžitě, hráč by Nigérii nikdy nedopsal. Funkce `jeZacatkemDelsiVarianty` v `hra.js` takový případ pozná a stát uzná až po krátké pauze (0,9 s, konstanta `PRODLEVA_NEJEDNOZNACNE`), nebo hned po stisku Enteru (`potvrdCekajiciOdpoved`). Když hráč mezitím píše dál, čekání se zruší.

### Pravidlo pro rekord

Rekord se ukládá pro každý režim zvlášť pod klíčem `geokviz-rekordy` v `localStorage`. Lepší je výsledek s více uhodnutými státy; při stejném počtu vyhrává kratší čas. Nulový výsledek se neukládá.

### Mapa

- `data/mapa.svg` vznikla z volně dostupných dat Natural Earth (volné dílo). Je v projekci Miller, bez Antarktidy.
- Každý stát je `<path>` (nebo `<g>`) s `id` podle kódu ISO 3166-1 alpha-2, např. `id="CZ"`. Stejné kódy jsou v `staty.json` v poli `iso`, přes ně se stát z dat propojí s mapou.
- Malé státy (Vatikán, Monako, ostrovní státy) mají navíc kroužek (`.znacka`), aby byly vidět. Jeho poloměr se při zoomu přepočítává (`aktualizujZnacky`), takže na obrazovce zůstává stejně velký.
- Zoom a posun mění atribut `viewBox` u SVG, tedy výřez mapy, který se zobrazuje. Výchozí výřezy kontinentů jsou v `REZIMY` v `js/konfigurace.js`.
- Území, která nejsou v seznamu států (Kosovo, Tchaj-wan, Západní Sahara, Grónsko a jiná závislá území), jsou šedá a nedají se hádat.

### Data států

`data/staty.json` obsahuje 195 států: 193 členů OSN, Vatikán a Palestinu. Každý stát má:

- `iso`: kód, shodný s `id` v mapě,
- `nazev`: název, který se zobrazuje v seznamu,
- `kontinent`: jeden ze šesti regionů,
- `varianty`: všechny přijímané názvy a zkratky (např. pro Česko „česko“, „česká republika“, „čr“).

Zařazení do kontinentů: Rusko a Kypr patří k Evropě, Turecko a země Kavkazu k Asii, Střední Amerika a Karibik k Severní Americe.

### Kód bez komentářů

Zadání vyžaduje kód bez komentářů. Proto je kód rozdělený do malých modulů a funkcí s výstižnými českými názvy a tento soubor slouží jako jeho popis.
