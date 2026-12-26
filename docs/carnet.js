// Carnet de codes : PDF, et copie exacte des codes officiels dans un lien pour le téléphone.
const eur = (v) => new Intl.NumberFormat('fr-FR').format(v) + ' €';

const charger = (src) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error('image illisible')); i.src = src; });

// PDF minimal : chaque code est une image en niveaux de gris, sans compression ni flou.
export async function carnetPDF({ titre, limite, codes }) {
  const enc = (s) => Uint8Array.from([...s], (c) => { const k = c.charCodeAt(0); return k < 256 ? k : c === '€' ? 128 : c === '’' ? 146 : 32; });
  const txt = (s) => s.replace(/[\u202f\u00a0]/g, ' ').replace(/[\\()]/g, '\\$&');
  const objets = [], ajouter = (...m) => { objets.push(m.map((x) => (typeof x === 'string' ? enc(x) : x))); return objets.length; };
  ajouter(''); ajouter(''); // 1 catalogue, 2 pages
  const pol = ajouter('<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>'), pages = [], L = 360, H = 640;
  for (const [i, c] of codes.entries()) {
    const im = await charger(c.image), w = im.naturalWidth, h = im.naturalHeight, cv = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = cv.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, w, h).data, g = new Uint8Array(w * h); for (let k = 0; k < g.length; k++) g[k] = d[k * 4];
    const img = ajouter(`<</Type/XObject/Subtype/Image/Width ${w}/Height ${h}/ColorSpace/DeviceGray/BitsPerComponent 8/Length ${g.length}>>stream\n`, g, '\nendstream');
    const t = (s, taille, y) => `BT /F ${taille} Tf 30 ${y} Td (${txt(s)}) Tj ET\n`;
    const flux = enc(t(`${i + 1} sur ${codes.length}`, 34, 560) + t(titre, 15, 530) + t(limite, 10, 512) + `q 270 0 0 ${270 * h / w} 45 200 cm /I Do Q\n` + t(`${c.nb ?? c.grilles.length} grille${(c.nb ?? c.grilles.length) > 1 ? 's' : ''}, ${eur(c.mise)}`, 18, 150));
    const f = ajouter(`<</Length ${flux.length}>>stream\n`, flux, '\nendstream');
    pages.push(ajouter(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${L} ${H}]/Resources<</Font<</F ${pol} 0 R>>/XObject<</I ${img} 0 R>>>>/Contents ${f} 0 R>>`));
  }
  objets[0] = [enc('<</Type/Catalog/Pages 2 0 R>>')]; objets[1] = [enc(`<</Type/Pages/Count ${pages.length}/Kids[${pages.map((p) => p + ' 0 R').join(' ')}]>>`)];
  const m = [enc('%PDF-1.4\n')], pos = []; let t = m[0].length; const ec = (u) => { m.push(u); t += u.length; };
  objets.forEach((o, i) => { pos.push(t); ec(enc(`${i + 1} 0 obj\n`)); o.forEach(ec); ec(enc('\nendobj\n')); });
  const debut = t; ec(enc(`xref\n0 ${objets.length + 1}\n0000000000 65535 f \n${pos.map((p) => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size ${objets.length + 1}/Root 1 0 R>>\nstartxref\n${debut}\n%%EOF`));
  return new Blob(m, { type: 'application/pdf' });
}
export function telecharger(blob, nom) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }

// ---------- Lien pour téléphone : les points noirs et blancs de chaque code officiel, recopiés tels quels ----------
const b64 = (u) => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function points(src) {
  const im = await charger(src), w = im.naturalWidth, h = im.naturalHeight, cv = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = cv.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, w, h).data, noir = (a, b) => d[(b * w + a) * 4] < 128;
  let x0 = w, x1 = 0, y0 = h, y1 = 0; for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) if (noir(a, b)) { x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); }
  // Le bord droit d'un Datamatrix alterne un point sur deux : il donne le nombre de lignes.
  let n = 1; for (let b = y0 + 1; b <= y1; b++) if (noir(x1, b) !== noir(x1, b - 1)) n++;
  if (n % 2) n++;
  const px = (x1 - x0 + 1) / n, py = (y1 - y0 + (noir(x1, y0) ? 1 : 1 + px)) / n, haut = y1 + 1 - px * n;
  if (n < 10 || n > 144 || Math.abs(px - py) > 0.2) throw new Error('code non reconnu');
  const o = new Uint8Array(Math.ceil(n * n / 8)); for (let l = 0; l < n; l++) for (let c = 0; c < n; c++) if (noir(Math.floor(x0 + (c + 0.5) * px), Math.floor(haut + (l + 0.5) * px))) o[(l * n + c) >> 3] |= 128 >> ((l * n + c) & 7);
  return { n, o };
}
function dessiner({ n, o }) {
  const k = 6, m = 3, cv = Object.assign(document.createElement('canvas'), { width: (n + 2 * m) * k, height: (n + 2 * m) * k }), x = cv.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = '#000'; for (let i = 0; i < n * n; i++) if (o[i >> 3] & (128 >> (i & 7))) x.fillRect((i % n + m) * k, (Math.floor(i / n) + m) * k, k, k);
  return cv.toDataURL('image/png');
}
export async function compacter({ titre, limite, codes }) {
  const l = []; for (const c of codes) { const p = await points(c.image); l.push(`${p.n}.${c.grilles.length}.${c.mise}.${b64(p.o)}`); }
  return `${b64(new TextEncoder().encode(titre + '|' + limite))}~${l.join('~')}`;
}
export async function deplierCodes(s) {
  const oct = (t) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)), [t, ...l] = s.split('~');
  const [titre, limite] = new TextDecoder().decode(oct(t)).split('|');
  const codes = l.map((x) => { const [n, nb, mise, o] = x.split('.'), u = oct(o); if (!(+n >= 10 && +n <= 144) || u.length !== Math.ceil(n * n / 8)) throw new Error('lien incomplet'); return { nb: +nb, mise: +mise, image: dessiner({ n: +n, o: u }) }; });
  if (!codes.length) throw new Error('lien incomplet');
  return { titre, limite, codes };
}
