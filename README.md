# Atlante — Board UI/UX

Board privata di Michael Ferrari per guardare le 24 sezioni, le 99 tecniche e i 4 Style DNA dell'archivio. Le pagine non vanno indicizzate (`noindex, nofollow`).

## Archivio

La fonte è `archivio/`: token, `style-dna.json`, `sezioni.json` con gli snippet e `tecniche.json`. La build copia la cartella in `dist/archivio`.

## Locale

```bash
npm install
npm run build
npm run preview
```

La base è `./`, quindi l'anteprima locale e GitHub Pages usano gli stessi percorsi relativi.

## Signature

`#signature` affianca le viste esistenti. Tre prototipi isolati — Coreografia nativa, Regia cinetica, Superficie viva — cambiano brand solo con i token CSS e i `data-slot`. I numeri della tabella «Benchmark misurati» stanno in `public/signature/benchmark.json`.

## Pagine

Il workflow `.github/workflows/pages.yml` pubblica `dist/` su GitHub Pages quando un commit arriva su `main`. Questa board non va pubblicata a mano da un branch di lavoro.
