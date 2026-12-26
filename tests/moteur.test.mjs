import test from 'node:test';
import assert from 'node:assert/strict';
import { calculer, regrouper, lots, depouiller, mise, grilleAutorisee, lireGrilles, ecrireGrilles, bitsDe, nbBits, rapportEstime } from '../docs/moteur.js';

const jeu = (t, d, n = 15) => [...Array(t).fill(7), ...Array(d).fill(3), ...Array(n - t - d).fill(1)];
function* simples(g, i = 0, x = []) { if (i === g.length) { yield x.slice(); return; } for (const b of bitsDe(g[i])) { x[i] = b; yield* simples(g, i + 1, x); } }
// Vérification indépendante du moteur : pire résultat possible dans le pronostic.
function pireErreur(pronos, grilles, garde = () => true) {
  let pire = 0;
  for (const res of simples(pronos)) {
    if (!garde(res)) continue;
    let m = 99;
    for (const g of grilles) { let e = 0; for (let i = 0; i < g.length; i++) if (!(g[i] & res[i])) e++; if (e < m) m = e; }
    if (m > pire) pire = m;
  }
  return pire;
}

// Références : tableaux « grilles simples » du manuel PronoFoot Expert Plus.
const REF = [[4, 0, 1, 9], [0, 7, 1, 16], [3, 3, 1, 24], [5, 0, 1, 27], [6, 0, 1, 73], [2, 5, 1, 36], [4, 2, 1, 36], [4, 4, 1, 128], [0, 9, 1, 62], [5, 0, 2, 8], [4, 4, 2, 24], [6, 0, 2, 17], [3, 5, 2, 23], [4, 4, 3, 10], [6, 0, 3, 6], [7, 0, 1, 186]];
for (const [t, d, p, ref] of REF) test(`${t} triples ${d} doubles N-${p}`, () => {
  const pronos = jeu(t, d), r = calculer({ pronos, perte: p, temps: 800 });
  const brutes = r.choix.length;
  console.log(`   ${t}T ${d}D N-${p} : ${brutes} grilles (référence ${ref})`);
  assert.equal(pireErreur(pronos, r.grilles) <= p, true);
  assert.ok(brutes <= Math.ceil(ref * 1.08), `${brutes} > ${ref}`);
  assert.equal(r.mise, brutes);
});

test('sans réduction : tout est joué une seule fois, grilles autorisées', () => {
  for (const [t, d, n] of [[4, 3, 7], [3, 6, 12], [2, 8, 15], [6, 2, 15], [2, 3, 8]]) {
    const pronos = jeu(t, d, n), r = calculer({ pronos });
    assert.equal(r.mise, mise(pronos));
    assert.ok(r.grilles.every(grilleAutorisee));
    const vus = new Set(); for (const g of r.grilles) for (const s of simples(g)) vus.add(s.join(''));
    assert.equal(vus.size, mise(pronos));
  }
});

test('conditions + garantie + matchs complets', () => {
  const pronos = [7, 7, 7, 3, 3, 6, 5, 1, 1, 4, 2, 1], filtres = { signes: [[3, 6], [2, 5], [0, 12]] };
  const garde = (x) => { const c = (b) => x.filter((v) => v === b).length; return c(1) >= 3 && c(1) <= 6 && c(2) >= 2 && c(2) <= 5; };
  for (const perte of [0, 1, 2]) for (const fixes of [0, 2]) for (const strict of [false, true]) {
    const r = calculer({ pronos, filtres, perte, fixes, strict, temps: 300 });
    assert.ok(r.retenues < r.total);
    assert.ok(pireErreur(pronos, r.grilles, garde) <= perte);
    if (!fixes && strict) for (const g of r.grilles) for (const s of simples(g)) assert.ok(garde(s));
  }
});

test('couverture partielle et budget', () => {
  const pronos = jeu(6, 0);
  const a = calculer({ pronos, perte: 1, couverture: 0.5, temps: 200 }); assert.ok(a.taux >= 0.5 && a.mise < 60);
  const b = calculer({ pronos, perte: 1, budget: 30, temps: 200 }); assert.ok(b.mise <= 30 && b.taux > 0.3 && b.taux < 1);
  const c = calculer({ pronos, perte: 0, budget: 50 }); assert.equal(c.mise, 50);
});

test('lots de 8 grilles, 4 000 € au plus', () => {
  assert.deepEqual(lots(Array(17).fill([7])).map((x) => x.length), [8, 8, 1]);
  const grosses = Array(8).fill(jeu(6, 0)); assert.deepEqual(lots(grosses).map((l) => l.length), [5, 3]);
});

test('dépouillement comparé au comptage direct', () => {
  const pronos = jeu(3, 4, 12), r = calculer({ pronos, perte: 1, temps: 200 });
  const res = [1, 2, 4, 1, 2, 1, 2, 1, 1, 1, 1, 4], att = [0, 0, 0, 0];
  for (const g of r.grilles) for (const s of simples(g)) { const e = s.filter((v, i) => v !== res[i]).length; if (e < 4) att[e]++; }
  assert.deepEqual(depouiller(r.grilles, res), att);
});

test('import / export', () => {
  const g = [[1, 2, 4, 3, 5, 6, 1]]; assert.deepEqual(lireGrilles(ecrireGrilles(g), 7).ok, g);
  assert.deepEqual(lireGrilles('1N21N21\n1N2', 7), { ok: [[1, 2, 4, 1, 2, 4, 1]], erreurs: [2] });
});
test('rapport estimé', () => { assert.ok(Math.abs(rapportEstime([1, 1, 1, 1, 1, 1, 1], Array(7).fill([50, 25, 25])) - 0.315 * 128) < 1e-9); });
