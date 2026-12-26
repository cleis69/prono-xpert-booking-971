import test from 'node:test';
import assert from 'node:assert/strict';
import { SYSTEMES } from '../docs/systemes.js';
import { MATRICES } from '../docs/matrices.js';
import { calculer } from '../docs/moteur.js';
// Chaque système est redéroulé et on compte, pour chaque résultat possible, la grille la plus proche.
function couvre(t, d, r, mots) {
  const bases = [...Array(t).fill(3), ...Array(d).fill(2)], n = bases.length, pas = Array(n); let T = 1; for (let i = n - 1; i >= 0; i--) { pas[i] = T; T *= bases[i]; }
  const vu = new Uint8Array(T); let reste = T;
  const aller = (x, i, q) => { if (!vu[x]) { vu[x] = 1; reste--; } if (q) for (let p = i; p < n; p++) { const v = Math.floor(x / pas[p]) % bases[p]; for (let c = 0; c < bases[p]; c++) if (c !== v) aller(x + (c - v) * pas[p], p + 1, q - 1); } };
  for (const m of mots) aller(m, 0, r); return reste;
}
test('tous les systèmes de la première recherche tiennent leur garantie', () => {
  for (const [cle, code] of Object.entries(SYSTEMES)) { const [t, d, r] = cle.split(',').map(Number); assert.equal(couvre(t, d, r, code), 0, cle); }
});
test('tous les systèmes matriciels tiennent leur garantie', () => {
  for (const [cle, m] of Object.entries(MATRICES)) {
    const [t, d, r] = cle.split(',').map(Number), A = 3 ** m.a, plus = (x, y) => { let s = 0; for (let p = 1; p < A; p *= 3) s += ((Math.floor(x % A / p) % 3 + Math.floor(y % A / p) % 3) % 3) * p; return s + A * (Math.floor(x / A) ^ Math.floor(y / A)); };
    let l = [[0, 0]]; m.c.forEach((c, i) => { const b = i < t ? 3 : 2, s = []; for (const [x, som] of l) { let q = som; for (let v = 0; v < b; v++) { s.push([x * b + v, q]); q = plus(q, c); } } l = s; });
    const S = new Set(m.s), mots = l.filter((e) => S.has(e[1])).map((e) => e[0]); assert.equal(mots.length, m.n, cle); assert.equal(couvre(t, d, r, mots), 0, cle);
  }
});
test('gros jeux composés : garantie tenue de bout en bout', () => {
  for (const [t, d, r] of [[9, 1, 2], [6, 4, 1], [5, 5, 2], [8, 2, 3], [3, 9, 2], [2, 9, 1]]) {
    const pronos = [...Array(t).fill(7), ...Array(d).fill(3), ...Array(15 - t - d).fill(1)], g = calculer({ pronos, perte: r, temps: 200 }).grilles;
    const ind = (b) => [1, 2, 4].indexOf(b), mots = [];
    for (const x of g) (function dev(i, s) { if (i === t + d) return mots.push(s); for (const b of [1, 2, 4]) if (x[i] & b) dev(i + 1, s * (i < t ? 3 : 2) + ind(b)); })(0, 0);
    assert.equal(couvre(t, d, r, mots), 0, `${t}T${d}D N-${r}`);
  }
});
