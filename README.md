# PRONO XPERT BOOKING 971

Site : https://cleis69.github.io/prono-xpert-booking-971/

Prépare des grilles Loto Foot 7, 8, 12, 15 et Loto Rugby 7 : toutes les combinaisons, réduites avec garantie N, N-1, N-2 ou N-3, puis des codes officiels à scanner au point de vente.

## Obtenir les codes
1. Cocher les pronostics, choisir la garantie, cliquer sur « Obtenir mes codes ».
2. La première fois, glisser « Remplir mes grilles » dans la barre de favoris (sur ordinateur).
3. Ouvrir Parions Sport, cliquer sur le favori : les cases se cochent. Le joueur vérifie puis valide lui-même.
4. Les codes reviennent dans le site, contrôlés un par un, et s'envoient sur le téléphone par un QR code ou un PDF.

Un code contient 8 grilles au plus. Chaque code est émis et signé par le site officiel : ce logiciel n'en fabrique pas. Rien n'est joué avant le paiement au point de vente.

Jeu interdit aux moins de 18 ans. Projet personnel, sans lien avec FDJ, Parions Sport ou Pronosoft.

## Fichiers
- `docs/` : le site (aucun serveur, aucune donnée envoyée ; tout reste dans le navigateur)
- `docs/moteur.js` : combinaisons, garanties, conditions, regroupement, dépouillement
- `docs/systemes.js`, `docs/matrices.js` : systèmes réduits calculés par `outils/`
- `docs/assistant.js` : le favori ; à revoir si Parions Sport change sa page
- `tests/` : `node --test tests/`
- Aperçu local : `python3 -m http.server 4715 --directory docs`

Police Archivo (SIL OFL). QR codes : qrcode-generator de Kazuhiko Arase (MIT).
