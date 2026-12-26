// Recherche hors ligne de systèmes réduits (recherche tabou), enregistrés dans public/systemes.js.
// Usage : node outils/chercher-systemes.mjs [secondes par système]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { cpus } from 'node:os';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const SORTIE = new URL('../docs/systemes.js', import.meta.url);

function chercher(t, d, r, sec, depart) {
  const bases = [...Array(t).fill(3), ...Array(d).fill(2)], n = bases.length, pas = Array(n); let T = 1;
  for (let i = n - 1; i >= 0; i--) { pas[i] = T; T *= bases[i]; }
  const dig = Array.from({ length: T }, (_, x) => bases.map((b, i) => Math.floor(x / pas[i]) % b));
  const boule = (x, r) => { const s = []; (function v(i, id, k) { s.push(id); if (k) for (let p = i; p < n; p++) for (let c = 0; c < bases[p]; c++) if (c !== dig[x][p]) v(p + 1, id + (c - dig[x][p]) * pas[p], k - 1); })(0, x, r); return s; };
  const B = Array.from({ length: T }, (_, x) => Int32Array.from(boule(x, r))), V = Array.from({ length: T }, (_, x) => Int32Array.from(boule(x, 1)));
  const dist = (a, b) => { let e = 0; for (let i = 0; i < n; i++) if (dig[a][i] !== dig[b][i]) e++; return e; };
  const fin = Date.now() + sec * 1000;
  let best = depart;
  if (!best) { // glouton
    const c = new Uint8Array(T); let reste = T; best = [];
    while (reste) { let m = -1, g = 0, e = 0; for (let x = 0; x < T; x++) { let k = 0; for (const u of B[x]) if (!c[u]) k++; if (k > g || (k === g && Math.random() * ++e < 1)) { if (k > g) e = 1; g = k; m = x; } } best.push(m); for (const u of B[m]) if (!c[u]) { c[u] = 1; reste--; } }
  }
  const borne = Math.ceil(T / B[0].length);
  while (best.length > borne && Date.now() < fin) {
    const code = best.slice(); code.splice(Math.floor(Math.random() * code.length), 1);
    const nb = new Int16Array(T); for (const c of code) for (const u of B[c]) nb[u]++;
    let vides = []; const pos = new Int32Array(T).fill(-1);
    const addV = (u) => { pos[u] = vides.length; vides.push(u); }, delV = (u) => { const p = pos[u], l = vides.pop(); if (l !== u) { vides[p] = l; pos[l] = p; } pos[u] = -1; };
    for (let u = 0; u < T; u++) if (!nb[u]) addV(u);
    const tabou = new Int32Array(T); let it = 0;
    while (vides.length && ((it & 255) || Date.now() < fin)) {
      it++;
      const u = vides[Math.floor(Math.random() * vides.length)];
      let mv = null, mc = 1e9, e = 0;
      for (let i = 0; i < code.length; i++) {
        const c = code[i]; if (dist(c, u) > r + 1) continue;
        let perte = 0; for (const x of B[c]) if (--nb[x] === 0) perte++;
        for (const c2 of V[c]) {
          if (c2 === c || dist(c2, u) > r) continue;
          let g = 0; for (const x of B[c2]) if (!nb[x]) g++;
          const cout = perte - g;
          if (tabou[c2] > it && vides.length + cout > 0) continue;
          if (cout < mc) { mc = cout; mv = [i, c2]; e = 1; } else if (cout === mc && Math.random() * ++e < 1) mv = [i, c2];
        }
        for (const x of B[c]) nb[x]++;
      }
      if (!mv) continue;
      const c = code[mv[0]]; code[mv[0]] = mv[1]; tabou[c] = it + 5 + Math.floor(Math.random() * 8);
      for (const x of B[c]) if (--nb[x] === 0) addV(x);
      for (const x of B[mv[1]]) if (nb[x]++ === 0) delV(x);
    }
    if (vides.length) break;
    best = code;
  }
  return best.sort((a, b) => a - b);
}

if (isMainThread) {
  const sec = +process.argv[2] || 20, cas = [];
  const connus = existsSync(SORTIE) ? (await import(SORTIE)).SYSTEMES : {};
  for (let t = 0; t <= 7; t++) for (let d = 0; d <= 11; d++) for (let r = 1; r <= 3; r++) {
    const T = 3 ** t * 2 ** d; if (t + d > r + 1 && T <= 2200) cas.push([t, d, r, T]);
  }
  cas.sort((a, b) => b[3] - a[3]);
  const N = Math.max(2, Math.min(cpus().length - 4, 8)); let k = 0, finis = 0;
  console.log(cas.length, 'systèmes,', N, 'fils');
  const ecrire = () => writeFileSync(SORTIE, '// Généré par outils/chercher-systemes.mjs : "triples,doubles,perte" -> grilles (triples en tête, base mixte).\nexport const SYSTEMES = ' + JSON.stringify(connus).replace(/\],"/g, '],\n"') + ';\n');
  for (let w = 0; w < N; w++) {
    const suite = (ouv) => { if (k >= cas.length) { ouv.terminate(); return; } const [t, d, r, T] = cas[k++]; ouv.postMessage({ t, d, r, sec: Math.min(sec, 2 + T / 12), depart: connus[[t, d, r]] }); };
    const ouv = new Worker(new URL(import.meta.url));
    ouv.on('message', (m) => { if (!connus[m.cle] || m.code.length < connus[m.cle].length) connus[m.cle] = m.code; if (++finis % 10 === 0 || finis === cas.length) { ecrire(); console.log(finis); } suite(ouv); });
    suite(ouv);
  }
} else parentPort.on('message', (m) => parentPort.postMessage({ cle: `${m.t},${m.d},${m.r}`, code: chercher(m.t, m.d, m.r, m.sec, m.depart) }));
