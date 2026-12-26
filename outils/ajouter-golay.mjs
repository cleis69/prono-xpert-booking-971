// Code de Golay ternaire (parfait) : 11 triples, 2 erreurs, 729 grilles. Vérifie la couverture avant d'écrire.
import { writeFileSync } from 'node:fs';
import { MATRICES } from '../docs/matrices.js';
const A = ['11122 0', '11210 2', '12101 2', '12012 1', '10221 1'].map((l) => [...l.replace(' ', '')].map(Number));
const col = [0, 1, 2, 3, 4].map((i) => 3 ** i); for (let j = 0; j < 6; j++) col.push(A.reduce((s, l, i) => s + l[j] * 3 ** i, 0));
const plus = (x, y) => { let s = 0; for (let p = 1; p < 243; p *= 3) s += ((Math.floor(x / p) % 3 + Math.floor(y / p) % 3) % 3) * p; return s; };
const u = [0]; for (const c of col) u.push(c, plus(c, c));
const vus = new Set(u.flatMap((x) => u.map((y) => plus(x, y)))); if (vus.size !== 243) throw new Error('couverture incomplète : ' + vus.size);
MATRICES['11,0,2'] = { a: 5, c: col, s: [0], n: 729 };
writeFileSync(new URL('../docs/matrices.js', import.meta.url), '// Généré par outils/chercher-matrices.mjs et ajouter-golay.mjs : "triples,doubles,perte" -> colonnes et sommes retenues.\nexport const MATRICES = ' + JSON.stringify(MATRICES).replace(/\},"/g, '},\n"') + ';\n');
console.log('Golay vérifié');
