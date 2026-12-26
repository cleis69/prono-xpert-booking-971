// Assistant exécuté sur le site officiel Parions Sport, dans le navigateur du joueur (favori « Remplir mes grilles »).
// Il coche les cases à la place du joueur ; c'est le site officiel qui émet chaque code.
// La fonction doit rester autonome : elle est convertie en texte pour créer le favori.
export function assistant(APP) {
  const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
  const jusqua = async (f, ms, quoi) => { const t = Date.now(); for (;;) { const v = f(); if (v) return v; if (Date.now() - t > ms) throw new Error(quoi); await attendre(60); } };
  if (location.hostname !== 'www.pointdevente.parionssport.fdj.fr') { alert('Ouvrez d’abord la grille depuis PRONO XPERT, puis cliquez sur ce favori.'); return; }
  if (window.__pronox) return;
  const m = /#pronox=(\d+)\.(\d+)\.([1-7,\-]+)$/.exec(location.hash);
  if (!m) { alert('Aucune grille reçue. Dans PRONO XPERT, cliquez sur « Ouvrir Parions Sport », puis sur ce favori.'); return; }
  window.__pronox = true;
  const id = m[1], n = +m[2], lots = m[3].split('-').map((l) => l.split(','));
  const chemin = location.pathname;

  const boite = document.createElement('div');
  boite.style.cssText = 'position:fixed;z-index:2147483647;left:24px;bottom:24px;width:360px;padding:22px;border-radius:14px;background:#0a2a52;color:#fff;font:500 17px/1.45 system-ui,sans-serif;box-shadow:0 12px 40px rgba(0,0,0,.35)';
  document.body.append(boite);
  const dire = (titre, texte) => { boite.replaceChildren(); const a = document.createElement('div'), b = document.createElement('div'); a.style.cssText = 'font-weight:700;font-size:21px;margin-bottom:4px'; a.textContent = titre; b.textContent = texte; boite.append(a, b); };
  const bouton = (t, f) => { const b = document.createElement('button'); b.textContent = t; b.style.cssText = 'margin:14px 8px 0 0;padding:10px 14px;border:0;border-radius:8px;background:#8ee02f;color:#0a2a52;font:700 14px system-ui;cursor:pointer'; b.onclick = f; boite.append(b); };

  const panier = () => { try { return JSON.parse(localStorage.getItem('CartContainer')) || []; } catch { return []; } };
  const uid = (p) => p.cart && p.cart.uid;
  const relire = (p) => p.details.grids.map((g) => g.grid.map((e) => (e.one ? 1 : 0) + (e.n ? 2 : 0) + (e.two ? 4 : 0)).join(''));
  const cases = () => [...document.querySelectorAll('app-grid-outcomes input[type=checkbox]')];
  const plus = () => [...document.querySelectorAll('.grid__nav-btn')].find((b) => b.textContent.trim() === '+');
  const valeur = (g) => [...g].reduce((p, c) => p * [0, 1, 1, 2, 1, 2, 2, 3][c], 1);

  (async () => {
    const codes = [];
    for (let i = 0; i < lots.length; i++) {
      const lot = lots[i];
      dire(`Code ${i + 1} sur ${lots.length}`, `Remplissage de ${lot.length} grille${lot.length > 1 ? 's' : ''}. Un instant.`);
      if (location.pathname !== chemin) {
        const lien = await jusqua(() => [...document.querySelectorAll('a')].find((a) => a.getAttribute('href') === chemin), 8000, 'La grille n’est plus proposée sur le site.');
        lien.click();
      }
      await jusqua(() => location.pathname === chemin && cases().length === n * 3 && !cases().some((c) => c.checked), 30000, 'La page de la grille ne se présente pas comme prévu. Rechargez-la, puis relancez le favori.');
      await attendre(250);
      for (let k = 0; k < lot.length; k++) {
        if (k) { const b = plus(); if (!b) throw new Error('Impossible d’ajouter une grille.'); b.click(); await jusqua(() => cases().length === (k + 1) * n * 3, 4000, 'La grille suivante ne s’est pas ouverte.'); }
        const c = cases().slice(k * n * 3);
        for (let j = 0; j < n; j++) for (let s = 0; s < 3; s++) if (((+lot[k][j] >> s) & 1) !== +c[j * 3 + s].checked) c[j * 3 + s].click();
        await attendre(40);
      }
      const avant = new Set(panier().map(uid));
      const valider = await jusqua(() => { const b = document.querySelector('.lotofoot-grid__footer-btn'); return b && !b.disabled && b; }, 4000, 'Le site refuse ces grilles (bouton Valider inactif).');
      // Le joueur vérifie et valide lui-même : l'assistant ne fait que cocher.
      valider.scrollIntoView({ block: 'center' });
      document.addEventListener('click', () => setTimeout(() => { if (valider.isConnected) valider.scrollIntoView({ block: 'center' }); }, 500), { once: true }); // après le bandeau de cookies
      valider.style.outline = '6px solid #8ee02f'; valider.style.outlineOffset = '4px';
      dire(lots.length > 1 ? `Code ${i + 1} sur ${lots.length} : à vous` : 'À vous de valider', `Les ${lot.length > 1 ? lot.length + ' grilles sont remplies' : 'cases sont cochées'}. Cliquez sur « Valider mes grilles ».`);
      const recu = await jusqua(() => panier().find((p) => uid(p) && !avant.has(uid(p)) && p.imgData), 1800000, 'Aucun code reçu. Relancez le favori pour reprendre.');
      valider.style.outline = '';
      const lu = relire(recu), total = lot.reduce((s, g) => s + valeur(g), 0);
      if (lu.join() !== lot.join() || recu.details.total !== total) throw new Error(`Le code ${i + 1} ne correspond pas à vos grilles. Ne l’utilisez pas.`);
      codes.push({ image: recu.imgData, grilles: lu, mise: total });
      await attendre(500);
    }
    const envoi = { type: 'pronox-codes', id, codes };
    const transmettre = () => { if (window.opener) { window.opener.postMessage(envoi, APP); return true; } return false; };
    const ok = transmettre();
    dire(codes.length > 1 ? `${codes.length} codes prêts et vérifiés` : 'Code prêt et vérifié', ok ? 'Ils sont dans PRONO XPERT. Cet onglet se ferme.' : 'PRONO XPERT n’est plus ouvert. Vos codes restent dans « Mes QR codes » sur cette page.');
    if (ok) { bouton('Fermer cet onglet', () => window.close()); setTimeout(() => window.close(), 1500); }
  })().catch((e) => { dire('Arrêt', e.message); bouton('Fermer', () => { boite.remove(); }); }).finally(() => { window.__pronox = false; });
}
export const lienAssistant = (origine) => `javascript:${encodeURIComponent(`(${assistant.toString()})(${JSON.stringify(origine)})`)}`;
