// Relance couvrir.c sur chaque système encore plus cher que la référence. Usage : node rattraper.mjs <binaire> <manuel.txt> <secondes> <tours>
import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { coutSysteme, oublierPlans, ajouterBloc } from '../docs/moteur.js';
import { MATRICES } from '../docs/matrices.js';
const [, , bin, manuel, sec, tours, mise = '0'] = process.argv, F = new URL('../docs/matrices.js', import.meta.url);
const refs = []; let r = 0;
for (const x of readFileSync(manuel, 'utf8').split('\n')) { const g = /^G N-(\d)/.exec(x); if (g) { r = +g[1]; continue; } if (/3\.11\.1\.2 Réd/.test(x) && r) break; const c = x.trim().split(/\s+/).map(Number); if (!r || c.length < 2 || c.some(isNaN)) continue; c.slice(1).forEach((v, t) => { if (t + c[0] > r && v <= 3000) refs.push([t, c[0], r, v]); }); }
const ecrire = () => { writeFileSync(F.pathname + '.tmp', '// Généré par outils/ : "triples,doubles,perte" -> colonnes et sommes retenues.\nexport const MATRICES = ' + JSON.stringify(MATRICES).replace(/\},"/g, '},\n"') + ';\n'); renameSync(F.pathname + '.tmp', F.pathname); };
for (let k = 0; k < +tours; k++) {
  const but = (x) => x[3] - +mise, q = refs.filter((x) => coutSysteme(x[0], x[1], x[2]) > but(x)).sort((a, b) => a[3] - b[3]); console.log('tour', k, 'à rattraper', q.length);
  await Promise.all(Array.from({ length: 10 }, async (_, w) => { for (;;) {
    const x = q.shift(); if (!x) return; const [t, d, p] = x, c0 = coutSysteme(t, d, p); if (c0 <= but(x)) continue;
    let s = ''; await new Promise((ok) => { const e = spawn(bin, [t, d, p, c0, but(x), sec, k * 1000 + w + (Date.now() % 9973) * 7].map(String)); e.stdout.on('data', (z) => { s += z; }); e.on('close', ok); });
    const l = s.trim().split('\n').pop(); if (!l) continue; const m = JSON.parse(l); if (m.n >= coutSysteme(t, d, p)) continue;
    MATRICES[m.cle] = { a: m.a, c: m.c, s: m.s, n: m.n }; ajouterBloc(m.cle, MATRICES[m.cle]); oublierPlans(); ecrire(); console.log(m.cle, c0, '->', m.n, 'réf', x[3]);
  } }));
}
console.log('fini', refs.filter((x) => coutSysteme(x[0], x[1], x[2]) > x[3]).length, 'au-dessus');
