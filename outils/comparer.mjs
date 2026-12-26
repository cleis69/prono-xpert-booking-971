// Compare nos systèmes au tableau « grilles simples » du manuel PronoFoot Expert Plus (texte extrait du PDF en argument).
import { readFileSync } from 'node:fs';
import { coutSysteme } from '../docs/moteur.js';
const l = readFileSync(process.argv[2], 'utf8').split('\n'); let r = 0; const res = { mieux: [], egal: 0, moins: [] };
for (const x of l) { const g = /^G N-(\d)/.exec(x); if (g) { r = +g[1]; continue; } if (/3\.11\.1\.2 Réd/.test(x) && r) break; const c = x.trim().split(/\s+/).map(Number); if (!r || c.length < 2 || c.some(isNaN)) continue;
  const d = c[0]; c.slice(1).forEach((v, t) => { if (t + d <= r || v > 3000) return; const n = coutSysteme(t, d, r); const o = [`${t}T${d}D N-${r}`, n, v]; if (n < v) res.mieux.push(o); else if (n === v) res.egal++; else res.moins.push(o); }); }
console.log('mieux', res.mieux.length, '| égal', res.egal, '| moins bien', res.moins.length);
console.log('mieux :', res.mieux.map((o) => o.join(' ')).join(', ')); console.log('moins bien :', res.moins.map((o) => o.join(' ')).join(', '));
