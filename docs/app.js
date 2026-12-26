import { nbBits, texteMasque, SIGNES, RANGS, mise, lots, depouiller, chancePronostic, favorisDe, lireGrilles, ecrireGrilles, grilleAutorisee, LIMITE_GRILLES, coutSysteme } from './moteur.js';
import { lienAssistant } from './assistant.js';
import { carnetPDF, telecharger, compacter, deplierCodes } from './carnet.js';
import qrcode from './vendor/qrcode.mjs';

const $ = (id) => document.getElementById(id);
const el = (nom, props = {}, ...enfants) => { const e = Object.assign(document.createElement(nom), props); e.append(...enfants); return e; };
const nf = new Intl.NumberFormat('fr-FR'), euros = (v) => nf.format(Math.round(v)) + ' €';
const pl = (n, mot) => `${nf.format(n)} ${mot}${n > 1 ? 's' : ''}`;
const heure = (d, zone, o) => new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: zone, ...o }).format(new Date(d));
const ICI = 'America/Guadeloupe', LONG = { weekday: 'long', day: 'numeric', month: 'long' };
const quand = (d) => `${heure(d, ICI, LONG)} en Guadeloupe (${heure(d, 'Europe/Paris')} à Paris)`;
const court = (d) => heure(d, ICI, { weekday: 'short', day: 'numeric' });
const FDJ = 'https://www.pointdevente.parionssport.fdj.fr';
const garder = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const lire = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };

let tirages = [], T = null, E = null, R = null, worker = null, minuterie = 0;
const neuf = (n) => ({ pronos: Array(n).fill(0), perte: 1, objectif: 'totale', couverture: 80, budget: 50, fixes: 0, strict: false, signes: [[0, n], [0, n], [0, n]], surprises: [0, n], rapport: [0, 0], manuel: null, resultat: Array(n).fill(0) });
const pct = () => T.matchs.map((m) => m.pct);
const sauver = () => garder('jeu-' + T.lien + T.id, E);
const grilles = () => E.manuel || R?.grilles || [];

async function charger() {
  try {
    const lireFDJ = async (statut) => {
      const r = await fetch(`${FDJ}/v2/loto-sport/grids?status=${statut}&offset=0&limit=10`); if (!r.ok) throw new Error('réponse ' + r.status);
      return (await r.json()).grids.filter((g) => !g.drawCancelled).map((g) => ({
        id: g.internalDrawNumber, numero: g.gridNumber, ouverte: statut === 'open', nom: g.product.label, lien: g.product.deeplink, debut: g.startValidationDate, fin: g.endValidationDate, cagnotte: g.jackpot?.amount || 0, n: g.events.length,
        matchs: g.events.map((e) => ({ a: e.opponents[0], b: e.opponents[1], hc: e.handicap, pct: e.outcomes.map((o) => o.percentagePlayed) })),
      }));
    };
    tirages = (await Promise.all([lireFDJ('open'), lireFDJ('next')])).flat().filter((g) => RANGS[g.n] && new Date(g.fin) > new Date()).sort((a, b) => b.ouverte - a.ouverte || b.n - a.n);
    if (!tirages.length) throw new Error('Aucune grille en ce moment');
    $('tirages').replaceChildren(...tirages.map((g) => { const b = el('button', { onclick: () => choisir(g) }, el('b', { textContent: `${g.nom} n° ${g.numero}` }), el('span', { textContent: g.cagnotte ? `${euros(g.cagnotte)} à gagner` : g.ouverte ? `jusqu’à ${court(g.fin)}` : 'bientôt' })); b.dataset.id = g.lien + g.id; return b; }));
    const dernier = lire('dernier'); choisir(tirages.find((g) => g.lien + g.id === dernier) || tirages[0]);
    $('attente').hidden = true; $('atelier').hidden = $('quai').hidden = false;
  } catch (e) {
    $('attente').replaceChildren(el('p', { textContent: `Impossible de lire les grilles Parions Sport (${e.message}).` }), el('button', { className: 'principal', textContent: 'Réessayer', onclick: () => location.reload() }));
  }
}

function choisir(t) {
  T = t; E = { ...neuf(t.n), ...(lire('jeu-' + t.lien + t.id) || {}) }; R = null; garder('dernier', t.lien + t.id);
  document.querySelectorAll('#tirages button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === t.lien + t.id));
  $('titre').textContent = `${t.nom} n° ${t.numero}`;
  $('cloture').textContent = t.ouverte ? `À valider avant ${quand(t.fin)}` : `Ouvre ${quand(t.debut)}`;
  dessinerMatchs(); dessinerReglages(); recalculer();
}

function dessinerMatchs() {
  const p = pct(), connus = favorisDe(p);
  $('favoris').hidden = !connus; $('note-pct').hidden = !connus;
  $('matchs').replaceChildren(...T.matchs.map((m, i) => {
    const cases = el('div', { className: 'cases', role: 'group' }); cases.setAttribute('aria-label', `${m.a} contre ${m.b}`);
    SIGNES.forEach((s, k) => {
      const c = el('input', { type: 'checkbox', checked: !!(E.pronos[i] & (1 << k)) });
      c.setAttribute('aria-label', [`Victoire ${m.a}`, 'Nul', `Victoire ${m.b}`][k]);
      c.onchange = () => { E.pronos[i] ^= 1 << k; E.manuel = null; recalculer(); };
      const boite = el('i', { textContent: s });
      cases.append(el('label', { className: 'case' }, c, boite, el('span', { textContent: connus ? p[i][k] + ' %' : '' })));
    });
    const hc = m.hc ? el('small', { textContent: `handicap ${m.hc > 0 ? '+' : ''}${m.hc}` }) : '';
    return el('div', { className: 'match' }, el('span', { className: 'num', textContent: i + 1 }), el('div', { className: 'eq a' }, m.a, hc), cases, el('div', { className: 'eq', textContent: m.b }));
  }));
}

const PERTES = ['N', 'N-1', 'N-2', 'N-3'];
function dessinerReglages() {
  const n = T.n;
  $('garantie').replaceChildren(...PERTES.map((t, i) => {
    const c = el('input', { type: 'radio', name: 'g', checked: E.perte === i, onchange: () => { E.perte = i; E.manuel = null; if (!i && E.objectif === 'partielle') E.objectif = 'totale'; dessinerReglages(); recalculer(); document.querySelectorAll('#garantie input')[i].focus(); } });
    const bons = n - i, prix = el('em'); prix.dataset.perte = i;
    return el('label', {}, c, el('b', { textContent: t }), el('span', { textContent: bons > n - RANGS[n].length ? `${bons} bons sur ${n} assurés` : `${bons} sur ${n}, rang non gagnant` }), prix);
  }));
  $('objectif').value = E.objectif; $('objectif').options[1].hidden = $('objectif').options[1].disabled = !E.perte; $('objectif').options[0].textContent = E.perte ? 'Garantie à 100 %' : 'Tout jouer';
  $('l-couverture').hidden = !(E.perte && E.objectif === 'partielle'); $('l-budget').hidden = E.objectif !== 'budget';
  $('couverture').value = E.couverture; $('budget').value = E.budget; $('l-fixes').hidden = !E.perte;
  $('fixes').textContent = E.fixes; $('fixes-moins').disabled = !E.fixes; $('strict').checked = E.strict; $('l-strict').hidden = !E.perte;
  const ligne = (nom, val, max, pose) => { const f = (j) => { const c = el('input', { type: 'number', min: 0, max, value: val[j] || (j && max > 99 ? '' : val[j]) }); c.setAttribute('aria-label', `${nom}, ${j ? 'maximum' : 'minimum'}`); c.oninput = () => { val[j] = c.value === '' ? (j && max <= 99 ? max : 0) : Math.max(0, +c.value); pose(); }; return c; }; return el('div', { className: 'cond' }, el('span', { textContent: nom }), f(0), f(1)); };
  const maj = () => { E.manuel = null; compterConditions(); recalculer(); };
  const f = favorisDe(pct());
  $('champs-conditions').replaceChildren(...['Nombre de 1', 'Nombre de N', 'Nombre de 2'].map((t, k) => ligne(t, E.signes[k], n, maj)), ...(f ? [ligne('Surprises (hors favori)', E.surprises, n, maj), ligne('Gain estimé pour 1 €', E.rapport, 1e8, maj)] : []));
  compterConditions();
}
function afficherPrix() {
  const complet = E.pronos.every(Boolean), t = E.pronos.filter((m) => nbBits(m) === 3).length, d = E.pronos.filter((m) => nbBits(m) === 2).length;
  document.querySelectorAll('#garantie em').forEach((e) => { const i = +e.dataset.perte; e.textContent = !complet ? '' : i === E.perte && R?.mise && !E.manuel ? euros(R.mise) : euros(coutSysteme(t, d, i)); });
}
function compterConditions() {
  const nb = [...E.signes, E.surprises].filter((b) => b[0] > 0 || b[1] < T.n).length + (E.rapport[0] || E.rapport[1] ? 1 : 0);
  $('nb-conditions').textContent = nb ? `(${nb} active${nb > 1 ? 's' : ''})` : ''; $('sans-conditions').hidden = !nb;
}

// ---------- Calcul ----------
function recalculer(temps = 600, depart) {
  sauver(); clearTimeout(minuterie); worker?.terminate(); worker = null;
  $('quai').classList.add('calcul'); $('codes').disabled = true; $('mieux').textContent = temps > 1000 ? 'Recherche en cours…' : 'Chercher moins cher';
  if (temps > 1000) $('mieux').disabled = true;
  minuterie = setTimeout(() => {
    worker = new Worker(new URL('calcul.worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => { if (data.fini) { R = data.fini; worker.terminate(); worker = null; afficher(); } else $('q-grilles').textContent = nf.format(data.progres); };
    worker.onerror = () => { R = { erreur: 'panne' }; afficher(); };
    worker.postMessage({ pronos: E.pronos, pct: pct(), perte: E.perte, fixes: E.fixes, strict: E.strict, filtres: { signes: E.signes, surprises: E.surprises, rapport: E.rapport }, couverture: E.objectif === 'partielle' ? Math.min(99, Math.max(10, E.couverture)) / 100 : 1, budget: E.objectif === 'budget' ? Math.max(1, E.budget) : 0, temps, depart, graine: Date.now() % 1e6 });
  }, depart ? 0 : 90);
}

const ERREURS = {
  incomplet: () => `Il reste ${pl(R.manque, 'match')} à cocher.`,
  vide: () => 'Aucune combinaison ne respecte vos conditions. Élargissez-en une.',
  trop: () => `${nf.format(R.total)} combinaisons : c’est trop. Retirez un double ou un triple, ou choisissez une garantie plus basse.`,
  couverture: () => 'Ce jeu est trop grand pour des conditions, un budget ou une garantie partielle. Retirez un double ou un triple, ou ajoutez des matchs complets.',
  fixes: () => 'La FDJ n’accepte pas autant de matchs complets dans une grille. Diminuez leur nombre.',
  panne: () => 'Le calcul s’est arrêté. Modifiez un réglage pour le relancer.',
};
function afficher() {
  const g = grilles(), bilan = [], ph = (t, c = '') => bilan.push(el('p', { textContent: t, className: c }));
  const total = g.reduce((s, x) => s + mise(x), 0), nl = lots(g).length;
  $('quai').classList.remove('calcul'); $('mieux').textContent = 'Chercher moins cher';
  if (E.manuel) ph('Grilles modifiées à la main : la garantie calculée ne s’applique plus.');
  else if (R?.erreur) { ph(ERREURS[R.erreur](), R.erreur === 'incomplet' ? '' : 'erreur'); }
  else if (R) {
    ph(R.actif ? `${nf.format(R.retenues)} combinaisons sur ${nf.format(R.total)} respectent vos conditions.${E.perte ? ' La garantie vaut si elles sont respectées elles aussi.' : ''}` : `${pl(R.total, 'combinaison')} dans votre pronostic.`);
    if (E.perte && R.taux === 1) ph(`Si vos ${T.n} pronostics sont bons, vous avez au moins une grille à ${T.n - E.perte} sur ${T.n}.`);
    if (R.taux < 1) ph(E.perte ? `Garantie ${PERTES[E.perte]} tenue dans ${nf.format(Math.floor(R.taux * 1000) / 10)} % des cas.` : `Ce budget joue ${nf.format(Math.floor(R.taux * 1000) / 10)} % de vos combinaisons, les plus jouées d’abord.`);
    if (R.mise < R.total) ph(`${euros(R.mise)} au lieu de ${euros(R.total)}.`);
    if (R.fixes.length) ph(`Complets dans chaque grille : match${R.fixes.length > 1 ? 's' : ''} ${[...R.fixes].sort((a, b) => a - b).map((i) => i + 1).join(', ')}.`);
    const c = chancePronostic(E.pronos, pct()); if (c) ph(`D’après la répartition des joueurs, votre pronostic a environ 1 chance sur ${nf.format(Math.max(1, Math.round(1 / c)))} d’être entièrement bon.`);
  }
  $('bilan').replaceChildren(...bilan);
  $('q-mise').textContent = euros(total); $('q-grilles').textContent = nf.format(g.length); $('q-codes').textContent = nf.format(nl);
  $('codes').disabled = !g.length || !T.ouverte; $('codes-texte').textContent = T.ouverte ? 'Obtenir mes codes' : 'Pas encore ouverte';
  $('mieux').disabled = !(R?.choix && E.perte && !E.manuel && E.objectif === 'totale' && R.choix.length > 1); $('mieux').hidden = !E.perte;
  $('fixes-plus').disabled = E.fixes >= E.pronos.filter((m) => nbBits(m) > 1).length;
  $('recalculer').hidden = !E.manuel;
  afficherPrix(); dessinerTable();
}

const MAX_COL = 240;
function dessinerTable() {
  const g = grilles(); $('section-grilles').hidden = !g.length && !E.pronos.every(Boolean); if (!g.length) { $('table').replaceChildren(); $('gains').textContent = ''; return; }
  const ordre = lots(g).flatMap((l, i) => l.map((x, j) => ({ x, premier: j === 0 && i > 0 }))), vus = ordre.slice(0, MAX_COL);
  const tete = el('tr', {}, el('th', { className: 'fixe', textContent: 'Match' }), el('th', { className: 'res', textContent: 'Résultat' }), ...vus.map(({ premier }, i) => { const b = el('button', { className: 'oter', textContent: '×', onclick: () => { E.manuel = ordre.map((o) => o.x).filter((_, j) => j !== i); if (!E.manuel.length) E.manuel = null; sauver(); afficher(); } }); b.setAttribute('aria-label', `Retirer la grille ${i + 1}`); return el('th', { className: premier ? 'lot' : '' }, String(i + 1), b); }));
  const lignes = T.matchs.map((m, i) => {
    const s = el('select', {}, ...[[0, '?'], [1, '1'], [2, 'N'], [4, '2'], [7, 'annulé']].map(([v, t]) => el('option', { value: v, textContent: t }))); s.value = E.resultat[i]; s.setAttribute('aria-label', `Résultat ${m.a} contre ${m.b}`);
    s.onchange = () => { E.resultat[i] = +s.value; sauver(); dessinerTable(); $('table').querySelectorAll('select')[i].focus(); };
    return el('tr', {}, el('td', { className: 'fixe', textContent: `${i + 1}  ${m.a} · ${m.b}`, title: `${m.a} · ${m.b}` }), el('td', { className: 'res' }, s), ...vus.map(({ x, premier }) => el('td', { className: `v${nbBits(x[i])}${premier ? ' lot' : ''}${E.resultat[i] && !(x[i] & E.resultat[i]) ? ' faux' : ''}`, textContent: texteMasque(x[i]) })));
  });
  const pos = [$('table').scrollLeft, $('table').scrollTop];
  $('table').replaceChildren(el('table', {}, el('thead', {}, tete), el('tbody', {}, ...lignes))); [$('table').scrollLeft, $('table').scrollTop] = pos;
  const plus = g.length > MAX_COL ? ` Les ${MAX_COL} premières sont affichées, toutes sont jouées.` : '';
  if (E.resultat.every(Boolean)) { const r = depouiller(g, E.resultat); const l = r.map((v, k) => v && `${nf.format(v)} à ${T.n - k} sur ${T.n}`).filter(Boolean); $('gains').textContent = (l.length ? `Avec ces résultats, grilles gagnantes : ${l.join(', ')}.` : 'Avec ces résultats, aucune grille gagnante.') + plus; }
  else $('gains').textContent = 'Choisissez un résultat par match pour voir ce que vos grilles auraient donné.' + plus;
}

// ---------- Codes ----------
const cleCodes = () => 'codes-' + T.lien + T.id;
const signature = (l) => l.map((g) => (Array.isArray(g) ? g.join('') : g)).sort().join();
const vue = (v) => ['etapes', 'recus'].forEach((x) => { $(x).hidden = x !== v; });
const surMac = /Mac|iPhone|iPad/.test(navigator.platform), surMobile = matchMedia('(pointer:coarse) and (max-width:900px)').matches;
function ouvrirCodes(refaire) {
  const g = grilles(), c = lire(cleCodes()), l = lots(g);
  $('qr-tel').hidden = true;
  if (!refaire && c && signature(c.flatMap((x) => x.grilles)) === signature(g)) { montrerCodes(c); vue('recus'); }
  else {
    $('recap-codes').textContent = `${pl(g.length, 'grille')} pour ${euros(g.reduce((s, x) => s + mise(x), 0))}, soit ${pl(l.length, 'code')} à scanner.`;
    $('nb-clics').textContent = l.length > 1 ? `Un clic par code : ${l.length} en tout, car un code contient 8 grilles au plus.` : 'Les cases sont déjà cochées.';
    const pret = document.documentElement.dataset.pronox === '1';
    $('sur-mobile').hidden = !surMobile; $('attente-codes').hidden = !pret; $('a-installer').hidden = pret || surMobile; $('sans-rien').hidden = pret || !['lotofoot7', 'lotofoot15'].includes(`${T.lien}`); $('t-codes').textContent = pret ? 'Vos codes à scanner' : 'Première utilisation';
    if (pret) window.open(adresseFDJ(), '_blank'); $('raccourci').textContent = surMac ? '⌘ + ⇧ + B' : 'Ctrl + Maj + B'; vue('etapes');
  }
  if (!$('d-codes').open) $('d-codes').showModal();
}
function montrerCodes(c) {
  $('t-codes').textContent = 'Vos codes à scanner';
  $('etat-recus').textContent = `${pl(c.length, 'code')} officiel${c.length > 1 ? 's' : ''} Parions Sport, vérifié${c.length > 1 ? 's' : ''} : ${euros(c.reduce((s, x) => s + x.mise, 0))} à payer au bureau de tabac. Rien n’est joué avant que le buraliste vous remette le reçu.`;
  $('planche').replaceChildren(...c.map((x, i) => el('figure', {}, el('img', { src: x.image, alt: `Code ${i + 1}` }), el('figcaption', { textContent: `${i + 1} sur ${c.length} · ${pl(x.grilles.length, 'grille')} · ${euros(x.mise)}` }))));
}
$('codes').onclick = () => ouvrirCodes();
$('refaire').onclick = () => ouvrirCodes(true);
$('favori').href = lienAssistant(location.origin);
$('favori').onclick = (e) => { e.preventDefault(); $('favori').textContent = 'Glissez-moi dans la barre de favoris'; };
const adresseFDJ = () => {
  const sport = T.lien.replace(/^loto([a-z]+)(\d+)$/, 'loto-$1'), nb = T.lien.match(/\d+$/)[0];
  const h = lots(grilles()).map((l) => l.map((g) => g.join('')).join(',')).join('-');
  return `${FDJ}/grilles/${sport}/${sport}-${nb}/${T.id}#pronox=${T.id}.${T.n}.${h}`;
};
$('recharger').onclick = () => location.reload();
$('ouvrir').onclick = $('rouvrir').onclick = () => window.open(adresseFDJ(), '_blank');
window.addEventListener('message', ({ origin, data }) => {
  if (origin === FDJ && data?.type === 'pronox-codes') recevoir(data);
});
function recevoir(data) {
  const t = tirages.find((x) => String(x.id) === String(data.id) && x.n === data.codes?.[0]?.grilles?.[0]?.length);
  if (!t || !data.codes.every((c) => /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(c.image) && c.grilles.every((g) => /^[1-7]+$/.test(g)) && Number.isFinite(c.mise))) return;
  if (t !== T) choisir(t);
  Object.keys(localStorage).filter((k) => k.startsWith('codes-') && !tirages.some((x) => k === 'codes-' + x.lien + x.id)).forEach((k) => localStorage.removeItem(k));
  garder(cleCodes(), data.codes);
  // Les codes reçus sont montrés même si un calcul est en cours.
  E.manuel = data.codes.flatMap((c) => c.grilles.map((g) => [...g].map(Number)));
  if (R?.grilles && signature(R.grilles) === signature(E.manuel)) E.manuel = null;
  sauver(); afficher(); montrerCodes(data.codes); vue('recus'); if (!$('d-codes').open) $('d-codes').showModal();
}
const infosCarnet = () => ({ titre: `${T.nom} n° ${T.numero}`, limite: `Avant ${quand(T.fin)}`, codes: lire(cleCodes()) });
$('pdf').onclick = async () => telecharger(await carnetPDF(infosCarnet()), `codes-${T.lien}-${T.numero}.pdf`);
$('telephone').onclick = async () => {
  const i = infosCarnet(), nom = `codes-${T.lien}-${T.numero}.pdf`;
  $('qr-image').replaceChildren(); $('qr-tel').hidden = false;
  try {
    const lien = `${location.origin}${location.pathname}#codes=${await compacter(i)}`;
    if (lien.length <= 1700) {
      const q = qrcode(0, 'L'); q.addData(lien); q.make(); $('qr-image').innerHTML = q.createSvgTag({ scalable: true, margin: 3 }); $('qr-image').dataset.url = lien;
      $('qr-texte').textContent = 'Scannez ce grand code avec l’appareil photo du téléphone : tous vos codes s’y affichent, un par écran. Enregistrez-y le PDF pour les garder même sans réseau.';
      return;
    }
  } catch { /* image inattendue : on passe par le PDF */ }
  const f = new File([await carnetPDF(i)], nom, { type: 'application/pdf' });
  if (navigator.canShare?.({ files: [f] })) { $('qr-texte').textContent = 'Choisissez comment envoyer le PDF : AirDrop, e-mail, messages.'; navigator.share({ files: [f], title: i.titre }).catch(() => {}); }
  else { telecharger(f, nom); $('qr-texte').textContent = 'Le PDF est enregistré sur cet ordinateur. Envoyez-le sur votre téléphone par e-mail ou WhatsApp.'; }
};

// ---------- Codes affichés sur le téléphone ----------
function afficherMobile(i) {
  document.querySelector('.tete').hidden = $('attente').hidden = document.querySelector('.jeu').hidden = true; document.body.style.paddingBottom = 0; $('mobile').hidden = false; document.title = i.titre;
  const pdf = el('button', { className: 'principal', textContent: 'Enregistrer le PDF' }), nom = 'codes-loto-foot.pdf';
  pdf.onclick = async () => { const f = new File([await carnetPDF(i)], nom, { type: 'application/pdf' }); if (navigator.canShare?.({ files: [f] })) navigator.share({ files: [f] }).catch(() => {}); else telecharger(f, nom); };
  $('mobile').replaceChildren(el('header', {}, el('h1', { textContent: i.titre }), el('p', { textContent: `${i.limite}. ${pl(i.codes.length, 'code')}, ${euros(i.codes.reduce((s, c) => s + c.mise, 0))} à payer.` }), pdf),
    ...i.codes.map((c, k) => el('article', {}, el('b', { textContent: `${k + 1} sur ${i.codes.length}` }), el('img', { src: c.image, alt: `Code ${k + 1}` }), el('p', { textContent: `${pl(c.nb ?? c.grilles.length, 'grille')}, ${euros(c.mise)}` }), el('label', {}, el('input', { type: 'checkbox' }), 'Scanné'))));
}

// ---------- Commandes ----------
$('favoris').onclick = () => { E.pronos = favorisDe(pct()); E.manuel = null; dessinerMatchs(); recalculer(); };
$('effacer').onclick = () => { E.pronos = Array(T.n).fill(0); E.manuel = null; E.fixes = 0; dessinerMatchs(); dessinerReglages(); recalculer(); };
$('objectif').onchange = (e) => { E.objectif = e.target.value; E.manuel = null; dessinerReglages(); recalculer(); };
$('couverture').oninput = (e) => { E.couverture = +e.target.value || 80; E.manuel = null; recalculer(); };
$('budget').oninput = (e) => { E.budget = +e.target.value || 1; E.manuel = null; recalculer(); };
$('fixes-plus').onclick = () => { E.fixes++; E.manuel = null; dessinerReglages(); recalculer(); };
$('fixes-moins').onclick = () => { E.fixes--; E.manuel = null; dessinerReglages(); recalculer(); };
$('strict').onchange = (e) => { E.strict = e.target.checked; E.manuel = null; recalculer(); };
$('sans-conditions').onclick = () => { const n = neuf(T.n); Object.assign(E, { signes: n.signes, surprises: n.surprises, rapport: n.rapport, strict: false, manuel: null }); dessinerReglages(); recalculer(); };
$('mieux').onclick = () => recalculer(12000, R.choix);
$('recalculer').onclick = () => { E.manuel = null; recalculer(); };
$('exporter').onclick = () => telecharger(new Blob([ecrireGrilles(grilles())], { type: 'text/csv' }), `grilles-${T.lien}-${T.numero}.csv`);
$('importer').onclick = () => { $('ex-import').textContent = Array.from({ length: T.n }, (_, i) => ['1', '1N', '2'][i % 3]).join(';'); $('err-import').textContent = ''; $('d-import').showModal(); };
$('ok-import').onclick = () => { const { ok, erreurs } = lireGrilles($('texte-import').value, T.n); if (erreurs.length || !ok.length) { $('err-import').textContent = ok.length || erreurs.length ? `Ligne${erreurs.length > 1 ? 's' : ''} ${erreurs.slice(0, 8).join(', ')} à corriger : il faut ${T.n} matchs et une combinaison acceptée par la FDJ.` : 'Collez au moins une grille.'; return; } if (ok.length > LIMITE_GRILLES) return; E.manuel = ok; sauver(); $('d-import').close(); afficher(); };
document.querySelectorAll('[data-ferme]').forEach((b) => { b.onclick = () => b.closest('dialog').close(); });
addEventListener('hashchange', () => { if (location.hash.startsWith('#codes=')) location.reload(); });
if (location.hash.startsWith('#codes=')) deplierCodes(location.hash.slice(7)).then(afficherMobile, () => { $('attente').replaceChildren(el('p', { textContent: 'Ce lien est incomplet. Scannez à nouveau le code affiché sur l’ordinateur.' })); });
else charger();
