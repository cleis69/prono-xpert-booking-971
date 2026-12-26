// Troisième recherche : méthode matricielle. Chaque match est une colonne dans un petit groupe G = Z3^a x Z2^b ;
// une grille est jouée si sa somme de colonnes tombe dans un ensemble S. Couvrir G suffit à garantir tout le jeu.
// Usage : node outils/chercher-matrices.mjs [secondes par système] [taille maximale du jeu]
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { cpus } from 'node:os';
import { writeFileSync } from 'node:fs';
const SORTIE = new URL('../docs/matrices.js', import.meta.url);
const alea = (n) => Math.floor(Math.random() * n);

function chercher(t, d, r, sec, taille) {
  const T = 3 ** t * 2 ** d, fin = Date.now() + sec * 1000; let sol = null, mt = taille;
  const formes = [];
  for (let a = 0; a <= Math.min(t, 6); a++) for (let b = 0; b <= Math.min(d, 9); b++) { const Q = 3 ** a * 2 ** b; if (Q >= 4 && Q <= 730) formes.push([a, b, Q]); }
  while (Date.now() < fin) {
    const [a, b, Q] = formes[alea(formes.length)], A = 3 ** a, B = 2 ** b, idx = T / Q;
    const Mmax = Math.ceil(mt / idx) - 1; if (Mmax < 1) continue;
    const add = (x, y) => { let s = 0, p = 1, u = x % A, v = y % A; for (let i = 0; i < a; i++) { s += ((u % 3 + v % 3) % 3) * p; u = Math.floor(u / 3); v = Math.floor(v / 3); p *= 3; } return s + A * (Math.floor(x / A) ^ Math.floor(y / A)); };
    const table = Array.from({ length: Q }, (_, x) => Int32Array.from({ length: Q }, (_, y) => add(x, y)));
    // Colonnes : identité puis tirage, améliorées pour que la boule couvre le plus possible.
    const col3 = Array.from({ length: t }, (_, i) => (i < a ? 3 ** i : 1 + alea(Math.max(1, A - 1)))), col2 = Array.from({ length: d }, (_, i) => A * (i < b ? 1 << i : 1 + alea(Math.max(1, B - 1))));
    if (a === 0) col3.fill(0); if (b === 0) col2.fill(0);
    const boule = (rr) => { let niv = Array.from({ length: rr + 1 }, () => new Uint8Array(Q)); niv[0][0] = 1; const pousser = (els) => { for (let k = rr; k > 0; k--) for (let x = 0; x < Q; x++) if (niv[k - 1][x]) for (const e of els) niv[k][table[x][e]] = 1; }; col3.forEach((c) => pousser([c, table[c][c]])); col2.forEach((c) => pousser([c])); const s = []; for (let x = 0; x < Q; x++) if (niv.some((n) => n[x])) s.push(x); return s; };
    let S = boule(r);
    for (let e = 0; e < 60 + alea(200) && S.length < Q; e++) {
      const tri = t > a && a > 0 && (d <= b || b === 0 || Math.random() < t / (t + d)), i = tri ? a + alea(t - a) : b + alea(d - b); if (!tri && (d <= b || !b)) break;
      const c = tri ? col3 : col2, v = c[i]; c[i] = tri ? 1 + alea(A - 1) : A * (1 + alea(B - 1)); const S2 = boule(r); if (S2.length >= S.length) S = S2; else c[i] = v;
    }
    if (S.length * Mmax < Q) continue;
    const neg = S.map((x) => { let y = 0, p = 1, u = x % A; for (let i = 0; i < a; i++) { y += ((3 - u % 3) % 3) * p; u = Math.floor(u / 3); p *= 3; } return y + A * Math.floor(x / A); });
    const Bx = Array.from({ length: Q }, (_, x) => Int32Array.from(S, (s) => table[x][s])), Nx = Array.from({ length: Q }, (_, x) => Int32Array.from(neg, (s) => table[x][s]));
    let M = Mmax, code = null; const lim = Math.min(fin, Date.now() + 150 + Q * 2);
    while (M >= 1 && M * S.length >= Q) {
      const s = code ? code.slice(0, M) : Array.from({ length: M }, () => alea(Q)), nb = new Int16Array(Q); for (const c of s) for (const u of Bx[c]) nb[u]++;
      let vides = Q - nb.reduce((n, v) => n + (v > 0), 0), it = 0; const tabou = new Int32Array(Q);
      while (vides && ((it & 31) || Date.now() < lim)) {
        it++; let u = alea(Q); while (nb[u]) u = (u + 1) % Q;
        let mi = -1, mv = -1, mc = 1e9, e = 0; const essais = s.length > 14 ? Array.from({ length: 14 }, () => alea(s.length)) : s.keys();
        for (const i of essais) { let perte = 0; for (const x of Bx[s[i]]) if (--nb[x] === 0) perte++;
          for (const c2 of Nx[u]) { let g = 0; for (const x of Bx[c2]) if (!nb[x]) g++; const k = perte - g; if (tabou[c2] > it && vides + k > 0) continue; if (k < mc) { mc = k; mi = i; mv = c2; e = 1; } else if (k === mc && Math.random() * ++e < 1) { mi = i; mv = c2; } }
          for (const x of Bx[s[i]]) nb[x]++; }
        if (mi < 0) continue; const c = s[mi]; s[mi] = mv; tabou[c] = it + 2 + alea(6);
        for (const x of Bx[c]) if (--nb[x] === 0) vides++; for (const x of Bx[mv]) if (nb[x]++ === 0) vides--;
      }
      if (vides) break;
      code = [...new Set(s)]; if (code.length * idx < mt) { mt = code.length * idx; sol = { a, c: [...col3, ...col2], s: code.slice().sort((x, y) => x - y), n: mt }; } M = code.length - 1;
    }
  }
  return sol;
}

if (isMainThread) {
  const sec = +process.argv[2] || 8, maxi = +process.argv[3] || 1600000, { coutSysteme } = await import('../docs/moteur.js'), connus = (await import(SORTIE)).MATRICES, cas = [];
  for (let t = 0; t <= 12; t++) for (let d = 0; d <= 13; d++) for (let r = 1; r <= 3; r++) { const T = 3 ** t * 2 ** d; if (t + d <= 13 && t + d > r + 2 && T >= 100 && T <= maxi) cas.push([t, d, r]); }
  const N = Math.max(2, Math.min(cpus().length - 4, 8)); let k = 0, finis = 0, gains = 0; console.log(cas.length, 'systèmes');
  const ecrire = () => writeFileSync(SORTIE, '// Généré par outils/chercher-matrices.mjs : "triples,doubles,perte" -> colonnes et sommes retenues.\nexport const MATRICES = ' + JSON.stringify(connus).replace(/\},"/g, '},\n"') + ';\n');
  for (let w = 0; w < N; w++) {
    const suite = (o) => { if (k >= cas.length) return o.terminate(); const [t, d, r] = cas[k++]; o.postMessage({ t, d, r, sec, taille: coutSysteme(t, d, r) }); }, o = new Worker(new URL(import.meta.url));
    o.on('message', (m) => { if (m.sol) { gains++; connus[m.cle] = m.sol; } if (++finis % 16 === 0 || finis === cas.length) ecrire(); if (finis === cas.length) console.log(gains, 'améliorés'); suite(o); }); suite(o);
  }
} else parentPort.on('message', (m) => parentPort.postMessage({ cle: `${m.t},${m.d},${m.r}`, sol: chercher(m.t, m.d, m.r, m.sec, m.taille) }));
