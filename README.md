# PRONO XPERT BOOKING 971

Site : https://cleis69.github.io/prono-xpert-booking-971/

Prépare des grilles Loto Foot 7, 8, 12, 15 et Loto Rugby 7 : toutes les combinaisons, réduites avec garantie N, N-1, N-2 ou N-3, puis des codes officiels à scanner au point de vente.

## Obtenir les codes
1. Une seule fois : installer l'extension Chrome proposée par le site (dossier `extension/`).
2. Cocher les pronostics, choisir la garantie, cliquer sur « Obtenir mes codes » : la page officielle s'ouvre, déjà remplie.
3. Vérifier et cliquer sur « Valider mes grilles ». Les codes reviennent dans le site, contrôlés un par un, et s'envoient sur le téléphone.

Sans extension, un favori fait la même chose avec un clic de plus.

Un code contient 8 grilles au plus. Chaque code est émis et signé par le site officiel : ce logiciel n'en fabrique pas. Rien n'est joué avant le paiement au point de vente.

Jeu interdit aux moins de 18 ans. Projet personnel, sans lien avec FDJ, Parions Sport ou Pronosoft.

## Fichiers
- `docs/` : le site (aucun serveur, aucune donnée envoyée ; tout reste dans le navigateur)
- `docs/moteur.js` : combinaisons, garanties, conditions, regroupement, dépouillement
- `docs/systemes.js`, `docs/matrices.js` : systèmes réduits calculés par `outils/`
- `docs/assistant.js` : remplit la page officielle (favori et extension) ; à revoir si Parions Sport change sa page, puis `node outils/extension.mjs`
- `outils/couvrir.c`, `outils/rattraper.mjs` : recherche des systèmes réduits
- `tests/` : `node --test tests/`
- Aperçu local : `python3 -m http.server 4715 --directory docs`

Police Archivo (SIL OFL). QR codes : qrcode-generator de Kazuhiko Arase (MIT).
