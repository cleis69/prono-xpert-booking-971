// Fabrique l'extension Chrome à partir de docs/assistant.js. Usage : node outils/extension.mjs
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { assistant } from '../docs/assistant.js';
const R = new URL('..', import.meta.url).pathname, D = R + 'extension/', SITE = 'https://cleis69.github.io';
mkdirSync(D, { recursive: true });
writeFileSync(D + 'manifest.json', JSON.stringify({
  manifest_version: 3, name: 'PRONO XPERT BOOKING 971', version: '1.0.0', minimum_chrome_version: '111',
  description: 'Coche vos grilles sur Parions Sport et ramène vos codes dans PRONO XPERT. Vous validez vous-même.',
  icons: { 128: 'icone-128.png' },
  content_scripts: [
    { matches: [SITE + '/prono-xpert-booking-971/*'], js: ['present.js'], run_at: 'document_start', world: 'MAIN' },
    { matches: ['https://www.pointdevente.parionssport.fdj.fr/grilles/*'], js: ['remplir.js'], run_at: 'document_idle', world: 'MAIN' },
  ],
}, null, 2));
writeFileSync(D + 'present.js', "document.documentElement.dataset.pronox = '1';\n");
writeFileSync(D + 'remplir.js', `// Ne fait rien si la page n'a pas été ouverte par PRONO XPERT.\nif (location.hash.startsWith('#pronox=')) (${assistant.toString()})(${JSON.stringify(SITE)});\n`);
execFileSync('sips', ['-z', '128', '128', R + 'docs/icone-180.png', '--out', D + 'icone-128.png'], { stdio: 'ignore' });
rmSync(R + 'docs/pronoxpert-extension.zip', { force: true });
execFileSync('zip', ['-rqX', R + 'docs/pronoxpert-extension.zip', 'extension', '-x', '*.DS_Store'], { cwd: R });
