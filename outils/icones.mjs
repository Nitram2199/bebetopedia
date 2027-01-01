// Fabrique les icônes PNG à partir du dessin de la cétoine. Usage : node outils/icones.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const racine = new URL('..', import.meta.url).pathname;
// Pattes et reflets dorés épaissis pour rester lisibles en petit.
const dessin = readFileSync(racine + 'dessins/cetoine-doree.svg', 'utf8')
  .replace('stroke="#3a5130" stroke-width="7"', 'stroke="#2f4a2b" stroke-width="10"')
  .replace('stroke="#f3dd76" stroke-width="5"', 'stroke="#ffd94f" stroke-width="8"').replace('opacity=".65"', 'opacity=".9"');
const src = 'data:image/svg+xml;base64,' + Buffer.from(dessin).toString('base64');
const b = await chromium.launch();
const faire = async (nom, t, part) => {
  const p = await b.newPage({ viewport: { width: t, height: t } });
  await p.setContent(`<body style="margin:0;height:100vh;display:grid;place-items:center;background:radial-gradient(#fffbea,#f4e6c1)"><img src="${src}" style="width:${part}%">`);
  await p.screenshot({ path: `${racine}icones/${nom}.png` }); await p.close();
};
await Promise.all([...[32, 152, 167, 180, 192, 512].map((t) => faire('icone-' + t, t, t === 32 ? 104 : 92)), ...[192, 512].map((t) => faire('icone-masque-' + t, t, 70))]);
await b.close();
