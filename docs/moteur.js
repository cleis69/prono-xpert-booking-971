// Moteur de grilles : aucune dépendance, utilisable dans la page, dans un worker et dans les tests.
// Un pronostic de match est un masque : 1 -> 1, N -> 2, 2 -> 4 (1N = 3, 12 = 5, N2 = 6, 1N2 = 7).

import { SYSTEMES } from './systemes.js';
import { MATRICES } from './matrices.js';

export const SIGNES = ['1', 'N', '2'];
export const nbBits = (m) => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1);
export const bitsDe = (m) => [1, 2, 4].filter((b) => m & b);
export const texteMasque = (m) => SIGNES.filter((_, i) => m & (1 << i)).join('') || '-';

// Règlement FDJ : nombre maximal de triples selon le nombre de doubles d'une grille.
const TRIPLES_MAX = {
  7: [3, 2, 1, 1, 0],
  8: [3, 2, 2, 1, 0, 0],
  12: [5, 4, 4, 3, 2, 2, 1, 0, 0],
  15: [6, 5, 4, 4, 3, 2, 2, 1, 1, 0],
};
// Part des mises par rang (70 % des mises sont redistribuées).
export const RANGS = { 7: [0.45, 0.55], 8: [0.45, 0.55], 12: [0.4, 0.2, 0.2, 0.2], 15: [0.4, 0.2, 0.2, 0.2] };
export const GRILLES_PAR_CODE = 8;
export const MISE_MAX_PAR_CODE = 4000;

export function grilleAutorisee(grille) {
  let d = 0, t = 0;
  for (const m of grille) { const k = nbBits(m); if (k === 0) return false; if (k === 2) d++; if (k === 3) t++; }
  const table = TRIPLES_MAX[grille.length];
  return !!table && d < table.length && t <= table[d];
}
export const mise = (grille) => grille.reduce((p, m) => p * nbBits(m), 1);

// ---------- Boules de Hamming en numération à base mixte ----------
function geometrie(bases) {
  const n = bases.length, pas = new Array(n);
  let taille = 1;
  for (let i = n - 1; i >= 0; i--) { pas[i] = taille; taille *= bases[i]; }
  return { bases, pas, taille, n };
}
function tailleBoule(bases, r) {
  const c = [1, ...new Array(r).fill(0)];
  for (const b of bases) for (let k = r; k > 0; k--) c[k] += c[k - 1] * (b - 1);
  return c.reduce((a, b) => a + b, 0);
}
function boule(g, idx, r, sortie) {
  let n = 0;
  const { bases, pas } = g;
  (function visiter(i, id, reste) {
    sortie[n++] = id;
    if (!reste) return;
    for (let p = i; p < bases.length; p++) {
      const c = Math.floor(idx / pas[p]) % bases[p];
      for (let v = 0; v < bases[p]; v++) if (v !== c) visiter(p + 1, id + (v - c) * pas[p], reste - 1);
    }
  })(0, idx, r);
  return n;
}
function hasard(graine) {
  let a = graine >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------- Systèmes construits (garantis, instantanés, sans condition) ----------
// Produits de blocs trouvés hors ligne (systemes.js), complétés par des matchs joués en entier.
const lireBloc = (cle) => { const [t, d, r] = cle.split(',').map(Number); return { t, d, r }; };
const BLOCS = [...Object.entries(SYSTEMES).map(([cle, code]) => ({ ...lireBloc(cle), code, n: code.length })), ...Object.entries(MATRICES).map(([cle, m]) => ({ ...lireBloc(cle), m, n: m.n }))];
// Déplie un système matriciel : on garde les grilles dont la somme des colonnes est retenue.
function deplier(b) {
  if (b.code) return b.code;
  const { a, c, s } = b.m, A = 3 ** a, garde = new Set(s), code = [];
  const plus = (x, y) => { let z = 0, p = 1, u = x % A, v = y % A; for (let i = 0; i < a; i++) { z += (((u % 3) + (v % 3)) % 3) * p; u = Math.floor(u / 3); v = Math.floor(v / 3); p *= 3; } return z + A * (Math.floor(x / A) ^ Math.floor(y / A)); };
  (function aller(i, x, som) { if (i === c.length) { if (garde.has(som)) code.push(x); return; } let q = som; const base = i < b.t ? 3 : 2; for (let v = 0; v < base; v++) { aller(i + 1, x * base + v, q); q = plus(q, c[i]); } })(0, 0, 0);
  return (b.code = code);
}
const memo = new Map();
function planSysteme(t, d, r) {
  const cle = t * 1000 + d * 10 + r;
  if (memo.has(cle)) return memo.get(cle);
  let m = { cout: Infinity };
  if (t + d <= r) m = { cout: 1, fin: true };
  else {
    const essai = (bloc) => { const c = bloc.n * planSysteme(t - bloc.t, d - bloc.d, r - bloc.r).cout; if (c < m.cout) m = { cout: c, bloc }; };
    for (const b of BLOCS) if (b.t <= t && b.d <= d && b.r <= r) essai(b);
    if (t) essai({ t: 1, d: 0, r: 0, n: 3, code: [0, 1, 2] });
    if (d) essai({ t: 0, d: 1, r: 0, n: 2, code: [0, 1] });
    if (r && t) essai({ t: 1, d: 0, r: 1, n: 1, code: [0] });
    if (r && d) essai({ t: 0, d: 1, r: 1, n: 1, code: [0] });
    // Un double peut occuper la place d'un triple : la garantie est conservée.
    if (d && t < 13) { const c = planSysteme(t + 1, d - 1, r).cout; if (c < m.cout) m = { cout: c, remplace: true }; }
  }
  memo.set(cle, m);
  return m;
}
export const coutSysteme = (t, d, r) => planSysteme(t, d, r).cout;
function construire(g, r) {
  const T = [], D = [];
  g.bases.forEach((b, i) => (b === 3 ? T : D).push(i));
  let mots = [0];
  for (;;) {
    const p = planSysteme(T.length, D.length, r);
    if (p.fin) return [...new Set(mots)];
    if (p.remplace) { T.push(D.pop()); continue; }
    const { t, d } = p.bloc, pos = [...T.splice(0, t), ...D.splice(0, d)];
    r -= p.bloc.r;
    const decales = deplier(p.bloc).map((x) => { let s = 0; for (let i = pos.length - 1; i >= 0; i--) { const b = i < t ? 3 : 2, v = x % b; s += (v < g.bases[pos[i]] ? v : 0) * g.pas[pos[i]]; x = Math.floor(x / b); } return s; });
    mots = mots.flatMap((m) => decales.map((s) => m + s));
  }
}

// ---------- Couverture gloutonne puis amélioration ----------
function glouton(g, r, univers, dansU, candidat, cible, budget, rnd, melange) {
  const { taille } = g, tampon = new Int32Array(tailleBoule(g.bases, r));
  const gain = new Int32Array(taille), couvert = new Uint8Array(taille);
  for (const u of univers) { const n = boule(g, u, r, tampon); for (let i = 0; i < n; i++) gain[tampon[i]]++; }
  const seaux = [];
  const poser = (c) => { const v = gain[c]; if (v > 0) (seaux[v] ||= []).push(c); };
  const ordre = [];
  for (let c = taille - 1; c >= 0; c--) if (candidat(c)) ordre.push(c);
  if (melange) for (let i = ordre.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ordre[i], ordre[j]] = [ordre[j], ordre[i]]; }
  ordre.forEach(poser);
  const choix = [], but = Math.ceil(univers.length * cible - 1e-9), voisins = new Int32Array(tampon.length);
  let couverts = 0, haut = seaux.length - 1;
  while (couverts < but && choix.length < budget && haut > 0) {
    const s = seaux[haut];
    if (!s || !s.length) { haut--; continue; }
    const c = s.pop();
    if (gain[c] !== haut) { poser(c); continue; }
    choix.push(c);
    const n = boule(g, c, r, voisins);
    for (let i = 0; i < n; i++) {
      const u = voisins[i];
      if (!dansU[u] || couvert[u]) continue;
      couvert[u] = 1; couverts++;
      const q = boule(g, u, r, tampon);
      for (let j = 0; j < q; j++) gain[tampon[j]]--;
    }
  }
  return { choix, couverts };
}

function ameliorer(g, r, depart, univers, dansU, candidat, rnd, fin, progres) {
  const { taille } = g, B = tailleBoule(g.bases, r), a = new Int32Array(B), b = new Int32Array(B);
  const nb = new Int32Array(taille), gain = new Int32Array(taille);
  let sol = depart.slice();
  const ajouter = (c, s) => { const n = boule(g, c, r, a); for (let i = 0; i < n; i++) nb[a[i]] += s; };
  sol.forEach((c) => ajouter(c, 1));
  let tours = 0;
  while (Date.now() < fin && sol.length > 1) {
    tours++;
    const avant = sol.slice(), centre = univers[Math.floor(rnd() * univers.length)];
    const dist = (c) => { let x = 0; for (let p = 0; p < g.n; p++) if (Math.floor(c / g.pas[p]) % g.bases[p] !== Math.floor(centre / g.pas[p]) % g.bases[p]) x++; return x; };
    const retirer = Math.max(2, Math.min(sol.length, 3 + Math.floor(rnd() * Math.min(14, sol.length * 0.35))));
    const tries = sol.map((c) => [dist(c) + rnd() * 0.9, c]).sort((x, y) => x[0] - y[0]);
    const otes = tries.slice(0, retirer).map((x) => x[1]);
    sol = tries.slice(retirer).map((x) => x[1]);
    otes.forEach((c) => ajouter(c, -1));
    // Grilles à recouvrir : voisines de ce qui vient d'être retiré.
    const vides = new Set();
    for (const c of otes) { const n = boule(g, c, r, a); for (let i = 0; i < n; i++) if (dansU[a[i]] && !nb[a[i]]) vides.add(a[i]); }
    const touches = new Set();
    for (const u of vides) { const n = boule(g, u, r, a); for (let i = 0; i < n; i++) if (candidat(a[i])) { gain[a[i]]++; touches.add(a[i]); } }
    const remis = [];
    while (vides.size && remis.length <= retirer) {
      let mieux = -1, val = 0, ex = 0;
      for (const c of touches) { const v = gain[c]; if (v > val) { val = v; mieux = c; ex = 1; } else if (v === val && v && rnd() * ++ex < 1) mieux = c; }
      remis.push(mieux); sol.push(mieux);
      const n = boule(g, mieux, r, b);
      for (let i = 0; i < n; i++) { nb[b[i]]++; if (vides.delete(b[i])) { const q = boule(g, b[i], r, a); for (let j = 0; j < q; j++) gain[a[j]]--; } }
    }
    for (const c of touches) gain[c] = 0;
    if (vides.size || sol.length > avant.length) {
      remis.forEach((c) => ajouter(c, -1)); otes.forEach((c) => ajouter(c, 1)); sol = avant;
    } else {
      // Une grille est inutile si tout ce qu'elle couvre l'est déjà par d'autres.
      for (let i = sol.length - 1; i >= 0; i--) {
        const n = boule(g, sol[i], r, a); let utile = false;
        for (let j = 0; j < n && !utile; j++) if (dansU[a[j]] && nb[a[j]] === 1) utile = true;
        if (!utile) { ajouter(sol[i], -1); sol.splice(i, 1); }
      }
      if (sol.length < avant.length && progres) progres(sol.length);
    }
  }
  return { sol, tours };
}

// ---------- Regroupement en grilles multiples, sans changer les combinaisons jouées ----------
export function regrouper(grilles, essais = 6, graine = 1) {
  if (!grilles.length) return [];
  const n = grilles[0].length, rnd = hasard(graine);
  let meilleur = null;
  for (let e = 0; e < essais; e++) {
    const ordre = [...Array(n).keys()];
    if (e) ordre.sort(() => rnd() - 0.5);
    let liste = grilles.map((g) => g.slice()), change = true;
    while (change) {
      change = false;
      for (const p of ordre) {
        const groupes = new Map();
        for (const g of liste) { const v = g[p]; g[p] = 0; const k = g.join(''); g[p] = v; const t = groupes.get(k); if (t) t.push(g); else groupes.set(k, [g]); }
        if (groupes.size === liste.length) continue;
        const suite = [];
        for (const t of groupes.values()) {
          t.sort((x, y) => nbBits(y[p]) - nbBits(x[p]));
          while (t.length) {
            let g = t.shift();
            for (let i = 0; i < t.length;) {
              if (!(g[p] & t[i][p])) {
                const f = g.slice(); f[p] |= t[i][p];
                if (grilleAutorisee(f)) { g = f; t.splice(i, 1); change = true; continue; }
              }
              i++;
            }
            suite.push(g);
          }
        }
        liste = suite;
      }
    }
    if (!meilleur || liste.length < meilleur.length) meilleur = liste;
  }
  return meilleur.sort((x, y) => mise(y) - mise(x) || (x.join('') < y.join('') ? -1 : 1));
}

export function lots(grilles) {
  const res = []; let c = [], m = 0;
  for (const g of grilles) {
    const x = mise(g);
    if (c.length === GRILLES_PAR_CODE || (c.length && m + x > MISE_MAX_PAR_CODE)) { res.push(c); c = []; m = 0; }
    c.push(g); m += x;
  }
  if (c.length) res.push(c);
  return res;
}

// ---------- Rapport estimé du 1er rang pour 1 € (hors cagnotte) ----------
// Gagnants attendus = mises x probabilité ; part = mises x 70 % x part du rang. Les mises s'annulent.
export function rapportEstime(signes, pct, n = signes.length) {
  let p = 1;
  for (let i = 0; i < n; i++) p *= Math.max(0.5, pct[i][signes[i] >> 1]) / 100; // 1,2,4 -> 0,1,2
  return (0.7 * RANGS[n][0]) / p;
}

function respecte(signes, f, pct, favoris) {
  const c = [0, 0, 0]; let s = 0;
  for (let i = 0; i < signes.length; i++) { c[signes[i] >> 1]++; if (favoris && !(favoris[i] & signes[i])) s++; }
  for (let k = 0; k < 3; k++) { const b = f.signes?.[k]; if (b && (c[k] < b[0] || c[k] > b[1])) return false; }
  if (f.surprises && favoris && (s < f.surprises[0] || s > f.surprises[1])) return false;
  if (pct && f.rapport && (f.rapport[0] || f.rapport[1])) {
    const v = rapportEstime(signes, pct);
    if (v < (f.rapport[0] || 0) || (f.rapport[1] && v > f.rapport[1])) return false;
  }
  return true;
}
export const favorisDe = (pct) => pct?.every((x) => x[0] + x[1] + x[2] > 0) ? pct.map((p) => 1 << p.indexOf(Math.max(...p))) : null;

export const LIMITE_COMBINAISONS = 1600000, LIMITE_COUVERTURE = 160000, LIMITE_GRILLES = 20000;

/** @param o {pronos:number[], pct, filtres, perte:0..3, fixes:0..n, couverture:0..1, budget, strict, temps, graine} */
export function calculer(o, progres) {
  const { pronos, perte = 0, filtres = {}, couverture = 1, temps = 600, graine = 7 } = o;
  const n = pronos.length;
  if (!pronos.every(Boolean)) return { erreur: 'incomplet', manque: pronos.filter((m) => !m).length };
  const pct = favorisDe(o.pct) ? o.pct : null, favoris = favorisDe(o.pct);
  const total = mise(pronos);
  const actif = !!((filtres.signes || []).some((b) => b && (b[0] > 0 || b[1] < n)) || (favoris && filtres.surprises && (filtres.surprises[0] > 0 || filtres.surprises[1] < n)) || (pct && filtres.rapport && (filtres.rapport[0] || filtres.rapport[1])));
  if (actif && total > LIMITE_COMBINAISONS) return { erreur: 'trop', total };

  // Matchs gardés complets dans chaque grille : doubles d'abord, car ils coûtent moins cher.
  const variables = pronos.map((m, i) => i).filter((i) => nbBits(pronos[i]) > 1);
  const fixes = [...variables].sort((a, b) => nbBits(pronos[a]) - nbBits(pronos[b]) || b - a).slice(0, perte ? o.fixes || 0 : 0);
  const base = pronos.map((m, i) => (nbBits(m) === 1 || fixes.includes(i) ? m : bitsDe(m)[0]));
  if (fixes.length && !grilleAutorisee(base)) return { erreur: 'fixes' };
  const libres = variables.filter((i) => !fixes.includes(i));
  const g = geometrie(libres.map((i) => nbBits(pronos[i])));
  const vals = libres.map((i) => bitsDe(pronos[i]));
  const versGrille = (idx) => { const x = base.slice(); libres.forEach((m, p) => { x[m] = vals[p][Math.floor(idx / g.pas[p]) % g.bases[p]]; }); return x; };

  // Univers : combinaisons retenues par les conditions, vues sur les matchs libres.
  let retenues = total, dansU = null, univers = null;
  if (actif) {
    dansU = new Uint8Array(g.taille); univers = []; retenues = 0;
    const fx = fixes.map((i) => bitsDe(pronos[i]));
    const parcourir = (x, k, idx) => {
      if (k === fixes.length) { if (respecte(x, filtres, pct, favoris)) { retenues++; if (!dansU[idx]) { dansU[idx] = 1; univers.push(idx); } } return; }
      for (const b of fx[k]) { x[fixes[k]] = b; parcourir(x, k + 1, idx); }
    };
    for (let idx = 0; idx < g.taille; idx++) parcourir(versGrille(idx), 0, idx);
    if (!retenues) return { erreur: 'vide', total };
  }
  const infos = { total, retenues, actif, fixes };

  let choix, taux = 1;
  const budget = o.budget > 0 ? Math.max(1, Math.floor(o.budget / mise(base))) : Infinity;
  if (perte === 0) {
    const nb = actif ? univers.length : g.taille;
    if (nb > LIMITE_GRILLES && budget > LIMITE_GRILLES) return { erreur: 'trop', total: nb };
    if (budget < nb) {
      // Budget trop court pour tout jouer : les combinaisons les plus probables d'abord.
      if (g.taille > LIMITE_COMBINAISONS) return { erreur: 'trop', total: nb };
      const tous = univers || Array.from({ length: g.taille }, (_, i) => i);
      choix = pct ? tous.map((i) => [rapportEstime(versGrille(i), pct), i]).sort((a, b) => a[0] - b[0]).slice(0, budget).map((x) => x[1]) : tous.slice(0, budget);
      taux = choix.length / nb;
    } else choix = univers || Array.from({ length: g.taille }, (_, i) => i);
  } else {
    const plan = planSysteme(g.bases.filter((b) => b === 3).length, g.bases.filter((b) => b === 2).length, perte).cout;
    if (g.taille > LIMITE_COUVERTURE) {
      if (actif || couverture < 1 || budget < plan) return { erreur: 'couverture', total: g.taille };
      if (plan > LIMITE_GRILLES) return { erreur: 'trop', total: plan };
      choix = construire(g, perte);
    } else {
      if (!univers) { univers = Array.from({ length: g.taille }, (_, i) => i); dansU = new Uint8Array(g.taille).fill(1); }
      const rnd = hasard(graine), candidat = o.strict && actif ? (c) => dansU[c] === 1 : () => true;
      const fin = Date.now() + temps;
      let r1 = glouton(g, perte, univers, dansU, candidat, couverture, budget, rnd, false);
      const complet = couverture >= 1 && budget === Infinity;
      for (let k = 0; k < 8 && Date.now() < fin - temps * 0.6; k++) {
        const r2 = glouton(g, perte, univers, dansU, candidat, couverture, budget, rnd, true);
        if (r2.choix.length < r1.choix.length || (r2.choix.length === r1.choix.length && r2.couverts > r1.couverts)) r1 = r2;
      }
      choix = r1.choix; taux = r1.couverts / univers.length;
      if (complet || (couverture >= 1 && budget >= plan)) {
        if (!actif && plan < choix.length) choix = construire(g, perte);
        if (o.depart && o.depart.length < choix.length) choix = o.depart;
        choix = ameliorer(g, perte, choix, univers, dansU, candidat, rnd, fin, progres).sol;
        taux = 1;
      }
    }
  }
  const brutes = choix.map(versGrille);
  const grilles = regrouper(brutes, brutes.length > 4000 ? 2 : 6);
  return { ...infos, grilles, choix, taux, mise: grilles.reduce((s, x) => s + mise(x), 0), codes: lots(grilles).length };
}

/** Nombre de grilles unitaires gagnantes par rang pour un résultat (masque par match ; 7 = match annulé). */
export function depouiller(grilles, resultat) {
  const n = resultat.length, rangs = RANGS[n].length, t = new Array(rangs).fill(0);
  for (const g of grilles) {
    let f = [1, ...new Array(rangs - 1).fill(0)];
    for (let i = 0; i < n; i++) {
      const k = nbBits(g[i]), bon = resultat[i] === 7 ? k : (g[i] & resultat[i] ? 1 : 0), faux = k - bon;
      f = f.map((v, e) => v * bon + (e ? f[e - 1] * faux : 0));
    }
    f.forEach((v, e) => { t[e] += v; });
  }
  return t;
}

export function chancePronostic(pronos, pct) {
  if (!favorisDe(pct)) return null;
  return pronos.reduce((p, m, i) => p * [0, 1, 2].reduce((s, k) => s + (m & (1 << k) ? pct[i][k] : 0), 0) / 100, 1);
}

/** Lit des grilles écrites en 1/N/2, une par ligne ; matchs collés, ou séparés par , ; espace ou tabulation. */
export function lireGrilles(texte, n) {
  const ok = [], erreurs = [];
  texte.split(/\r?\n/).forEach((ligne, i) => {
    const l = ligne.trim().toUpperCase().replace(/X/g, 'N');
    if (!l) return;
    const morceaux = /[,;\s]/.test(l) ? l.split(/[,;\s]+/).filter(Boolean) : l.split('');
    const g = morceaux.map((s) => (/^[1N2]{1,3}$/.test(s) ? [...s].reduce((m, c) => m | (1 << SIGNES.indexOf(c)), 0) : 0));
    if (g.length === n && grilleAutorisee(g)) ok.push(g); else erreurs.push(i + 1);
  });
  return { ok, erreurs };
}
export const ecrireGrilles = (gr) => gr.map((g) => g.map(texteMasque).join(';')).join('\n');
// Pour les outils de recherche : ajoute un système trouvé et refait les plans.
export const ajouterBloc = (cle, m) => BLOCS.push({ ...lireBloc(cle), m, n: m.n });
export const oublierPlans = () => memo.clear();
