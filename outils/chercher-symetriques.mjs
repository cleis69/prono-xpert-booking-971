// Deuxième recherche : systèmes invariants par un groupe de translations, bien plus rapides à trouver quand le jeu est grand.
// Usage : node outils/chercher-symetriques.mjs [secondes par système] [taille minimale] [taille maximale]
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { cpus } from 'node:os';
import { writeFileSync } from 'node:fs';
const SORTIE = new URL('../docs/systemes.js', import.meta.url);

function chercher(t, d, r, sec, taille) {
  const bases = [...Array(t).fill(3), ...Array(d).fill(2)], n = bases.length, pas = Array(n); let T = 1;
  for (let i = n - 1; i >= 0; i--) { pas[i] = T; T *= bases[i]; }
  const chiffres = (x) => bases.map((b, i) => Math.floor(x / pas[i]) % b);
  const somme2 = (a, b) => { const x = chiffres(a), y = chiffres(b); let s = 0; for (let i = 0; i < n; i++) s += ((x[i] + y[i]) % bases[i]) * pas[i]; return s; };
  const bouleZero = (k) => { const s = []; (function v(i, id, q) { s.push(id); if (q) for (let p = i; p < n; p++) for (let c = 1; c < bases[p]; c++) v(p + 1, id + c * pas[p], q - 1); })(0, 0, k); return s; };
  const Br = bouleZero(r), B1 = bouleZero(1), fin = Date.now() + sec * 1000;
  let meilleur = null, mt = taille;
  while (Date.now() < fin) {
    // Sous-groupe aléatoire engendré par 1 à 4 translations.
    let H = [0]; const gens = 1 + Math.floor(Math.random() * 4);
    for (let g = 0; g < gens; g++) { const v = Math.floor(Math.random() * T), S = new Set(H); let c = v; while (c) { for (const h of H) S.add(somme2(h, c)); c = somme2(c, v); } H = [...S]; }
    // Fermeture
    for (let ok = false; !ok;) { const S = new Set(H); for (const a of H) for (const b of H.slice(0, 12)) S.add(somme2(a, b)); ok = S.size === H.length; H = [...S]; if (H.length > 72) break; }
    const h = H.length; if (h < 2 || h > 72 || T % h) continue;
    const orb = new Int32Array(T).fill(-1), rep = [];
    for (let x = 0; x < T; x++) if (orb[x] < 0) { for (const g of H) orb[somme2(x, g)] = rep.length; rep.push(x); }
    const Q = rep.length; if (Q * h !== T) continue;
    const liste = (bz) => rep.map((x) => Int32Array.from(new Set(bz.map((z) => orb[somme2(x, z)]))));
    const B = liste(Br), V = liste(B1);
    let M = Math.floor((mt - 1) / h), code = null; if (M < 1 || M * B[0].length < Q) continue;
    const limite = Math.min(fin, Date.now() + 400 + Q * 2.5);
    while (M >= 1 && M * B[0].length >= Q) {
      const s = code ? code.slice(0, M) : Array.from({ length: M }, () => Math.floor(Math.random() * Q));
      const nb = new Int16Array(Q); for (const c of s) for (const u of B[c]) nb[u]++;
      const vides = [], pos = new Int32Array(Q).fill(-1);
      const add = (u) => { pos[u] = vides.length; vides.push(u); }, del = (u) => { const p = pos[u], l = vides.pop(); if (l !== u) { vides[p] = l; pos[l] = p; } pos[u] = -1; };
      for (let u = 0; u < Q; u++) if (!nb[u]) add(u);
      const tabou = new Int32Array(Q), couvre = new Uint8Array(Q); let it = 0;
      while (vides.length && ((it & 63) || Date.now() < limite)) {
        it++; const u = vides[Math.floor(Math.random() * vides.length)]; for (const x of B[u]) couvre[x] = 1;
        let mi = -1, mv = -1, mc = 1e9, e = 0;
        for (let i = 0; i < s.length; i++) {
          const c = s[i]; let perte = -1;
          for (const c2 of V[c]) {
            if (c2 === c || !couvre[c2]) continue;
            if (perte < 0) { perte = 0; for (const x of B[c]) if (--nb[x] === 0) perte++; }
            let g = 0; for (const x of B[c2]) if (!nb[x]) g++;
            const k = perte - g; if (tabou[c2] > it && vides.length + k > 0) continue;
            if (k < mc) { mc = k; mi = i; mv = c2; e = 1; } else if (k === mc && Math.random() * ++e < 1) { mi = i; mv = c2; }
          }
          if (perte >= 0) for (const x of B[c]) nb[x]++;
        }
        for (const x of B[u]) couvre[x] = 0;
        if (mi < 0) { mi = Math.floor(Math.random() * s.length); mv = u; }
        const c = s[mi]; s[mi] = mv; tabou[c] = it + 4 + Math.floor(Math.random() * 7);
        for (const x of B[c]) if (--nb[x] === 0) add(x);
        for (const x of B[mv]) if (nb[x]++ === 0) del(x);
      }
      if (vides.length) break;
      code = s.slice(); const complet = [...new Set(code)].flatMap((c) => H.map((g) => somme2(rep[c], g)));
      if (complet.length < mt) { mt = complet.length; meilleur = complet.sort((a, b) => a - b); }
      M--;
    }
  }
  return meilleur;
}

if (isMainThread) {
  const sec = +process.argv[2] || 30, mini = +process.argv[3] || 40, maxi = +process.argv[4] || 4400;
  const connus = (await import(SORTIE)).SYSTEMES, cas = [];
  const { coutSysteme } = await import('../docs/moteur.js');
  for (let t = 0; t <= 8; t++) for (let d = 0; d <= 12; d++) for (let r = 1; r <= 3; r++) { const T = 3 ** t * 2 ** d; if (t + d > r + 1 && T >= mini && T <= maxi) cas.push([t, d, r, T]); }
  cas.sort((a, b) => b[3] - a[3]);
  const N = Math.max(2, Math.min(cpus().length - 4, 8)); let k = 0, finis = 0; console.log(cas.length, 'systèmes');
  const ecrire = () => writeFileSync(SORTIE, '// Généré par outils/chercher-*.mjs : "triples,doubles,perte" -> grilles (triples en tête, base mixte).\nexport const SYSTEMES = ' + JSON.stringify(connus).replace(/\],"/g, '],\n"') + ';\n');
  for (let w = 0; w < N; w++) {
    const suite = (o) => { if (k >= cas.length) return o.terminate(); const [t, d, r, T] = cas[k++]; o.postMessage({ t, d, r, sec: Math.min(sec, 3 + T / 40), taille: Math.min(connus[[t, d, r]]?.length || Infinity, coutSysteme(t, d, r)) }); };
    const o = new Worker(new URL(import.meta.url));
    o.on('message', (m) => { if (m.code) { console.log(m.cle, connus[m.cle]?.length ?? '-', '->', m.code.length); connus[m.cle] = m.code; } if (++finis % 8 === 0 || finis === cas.length) ecrire(); suite(o); });
    suite(o);
  }
} else parentPort.on('message', (m) => parentPort.postMessage({ cle: `${m.t},${m.d},${m.r}`, code: chercher(m.t, m.d, m.r, m.sec, m.taille) }));
