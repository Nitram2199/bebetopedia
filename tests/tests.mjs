// Usage : node tests/tests.mjs parcours | hors-ligne | sauvegarde | recherche | inconnus | donnees   (Node + Playwright)
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const racine = new URL('..', import.meta.url).pathname;
const quoi = process.argv[2], captures = process.argv[3];

if (quoi === 'donnees') {
  const { insectes } = JSON.parse(fs.readFileSync(racine + 'donnees/insectes.json', 'utf8'));
  assert.equal(new Set(insectes.map((i) => i.id)).size, insectes.length, 'identifiants en double');
  for (const i of insectes) {
    for (const c of ['id', 'nom', 'latin', 'dessin', 'type', 'habitat', 'reconnaitre', 'anecdote', 'danger']) assert.ok(i[c], `${i.id} : ${c} manquant`);
    assert.match(i.id, /^[a-z0-9-]+$/);
    assert.ok(fs.existsSync(racine + i.dessin), i.dessin);
    assert.ok(['commun', 'peu commun', 'rare'].includes(i.rarete), i.rarete);
    assert.ok(i.mois.length && i.mois.every((m) => m >= 1 && m <= 12) && i.pic.every((m) => i.mois.includes(m)) && i.moisRares.every((m) => m >= 1 && m <= 12 && !i.mois.includes(m)), i.id + ' : mois');
    assert.ok(i.taille.min <= i.taille.max && i.indices.length && i.couleurs.length && i.ressemblante.nom);
    assert.ok(i.sources.length && i.sources.every((s) => s.url.startsWith('https://')), i.id + ' : sources');
  }
  console.log('donnees : OK,', insectes.length, 'insectes'); process.exit();
}

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const MIME = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
let versionSw = null;
const serveur = http.createServer((q, r) => {
  const f = racine + (new URL(q.url, 'http://x').pathname.slice(1) || 'index.html');
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  let corps = fs.readFileSync(f);
  if (versionSw && f.endsWith('sw.js')) corps = corps.toString().replace(/VERSION = '[^']+'/, `VERSION = '${versionSw}'`);
  r.writeHead(200, { 'content-type': MIME[f.split('.').pop()] ?? 'text/plain' }); r.end(corps);
}).listen(0);
await new Promise((ok) => serveur.once('listening', ok));
const site = `http://localhost:${serveur.address().port}/`;
const nav = await chromium.launch();
const ctx = await nav.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, locale: 'fr-FR', acceptDownloads: true });
const p = await ctx.newPage(); p.setDefaultTimeout(8000);
const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
const capture = async (n) => { if (captures) await p.screenshot({ path: `${captures}/${n}.png` }); };
await p.goto(site); await p.waitForSelector('.case');
// Une vraie grande photo JPEG, fabriquée dans le navigateur.
const jpeg = Buffer.from(await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 4000; c.height = 3000; const x = c.getContext('2d'); for (let i = 0; i < 4000; i++) { x.fillStyle = `hsl(${i % 360} 60% ${30 + i % 50}%)`; x.fillRect((i * 97) % 4000, (i * 61) % 3000, 140, 140); } return c.toDataURL('image/jpeg', .95).split(',')[1]; }), 'base64');
const photo = { name: 'photo.jpg', mimeType: 'image/jpeg', buffer: jpeg };
const ajouter = async (id, { avecPhoto, lieu = '', note = '' } = {}) => {
  await p.goto(site + '#/insecte/' + id); await p.click('#vu');
  if (avecPhoto) { await p.locator('[data-photo]').nth(1).setInputFiles(photo); await p.waitForSelector('#apercu img'); }
  await p.fill('[name=lieu]', lieu); await p.fill('[name=note]', note); await p.click('form .principal'); await p.waitForSelector('dialog', { state: 'hidden' });
};
const photos = () => p.evaluate(() => new Promise((ok) => { const r = indexedDB.open('bebetopedia'); r.onsuccess = () => { const q = r.result.transaction('photos').objectStore('photos').getAll(); q.onsuccess = () => { ok(q.result.map((x) => ({ id: x.id, taille: x.octets.byteLength, debut: [...new Uint8Array(x.octets).slice(0, 2)] }))); r.result.close(); }; }; }));

const inconnu = async (lieu) => {
  await p.goto(site + '#/inconnus'); await p.click('#nouveau'); await p.locator('[data-photo]').nth(1).setInputFiles(photo); await p.waitForSelector('#apercu img');
  await p.fill('[name=lieu]', lieu); await p.click('form .principal'); await p.waitForSelector('dialog', { state: 'hidden' }); await p.waitForSelector('.obs img');
};

const essais = {
  async recherche() {
    const { insectes } = JSON.parse(fs.readFileSync(racine + 'donnees/insectes.json', 'utf8'));
    await p.goto(site + '#/identifier'); await p.waitForSelector('.puce'); const ids = () => p.locator('#resultats a').evaluateAll((l) => l.map((a) => a.dataset.id));
    assert.equal((await ids()).length, insectes.length); await capture('10-identifier');
    await p.click('.puce:has-text("Rouge")'); await p.click('.puce:has-text("Noir")'); await p.click('.puce:has-text("Petit")');
    assert.deepEqual(await ids(), insectes.filter((i) => ['rouge', 'noir'].every((c) => i.couleurs.includes(c)) && i.taille.min < 15).map((i) => i.id)); assert.ok((await ids()).includes('gendarme'));
    await p.click('.puce:has-text("Punaise")'); assert.ok(!(await ids()).includes('coccinelle-sept-points')); await capture('11-resultats');
    await p.selectOption('#mois', '1'); assert.equal((await ids()).length, 0);
    await p.selectOption('#mois', '6'); await p.click('[data-id=gendarme]'); await p.waitForSelector('dl'); assert.match(await p.innerText('h1'), /Gendarme/);
    await p.click('.retour'); await p.waitForSelector('.puce'); assert.ok((await ids()).includes('gendarme') && (await ids()).length < 5); // filtres gardés
    await p.click('#effacer'); assert.equal((await ids()).length, insectes.length);
    await ajouter('citron'); await p.click('#fete button');
    for (const [mois, jour] of [[1, '2026-01-15'], [6, '2026-06-15']]) {
      const q = await ctx.newPage(); await q.clock.setFixedTime(new Date(jour + 'T12:00:00')); await q.goto(site + '#/moment'); await q.waitForSelector('.bloc');
      const vus = await q.locator('.bloc').evaluateAll((b) => b.map((x) => [x.querySelector('h2').firstChild.textContent.trim(), [...x.querySelectorAll('a')].map((a) => a.hash.split('/')[2])]));
      const attendu = insectes.filter((i) => i.mois.includes(mois)).map((i) => i.id);
      assert.deepEqual(vus.filter(([t]) => t !== 'Plus discrets').flatMap(([, l]) => l).sort(), attendu.sort());
      if (mois === 6) { assert.equal(vus[0][0], 'À trouver'); assert.deepEqual(vus[1], ['Déjà trouvés', ['citron']]); }
      if (captures) await q.screenshot({ path: `${captures}/12-mois-${mois}.png` }); await q.close();
    }
    await p.setViewportSize({ width: 320, height: 568 });
    for (const a of ['#/', '#/identifier', '#/moment', '#/inconnus', '#/carnet']) { await p.goto(site + a); await p.waitForTimeout(150); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#barre a')].every((x) => x.scrollWidth <= x.clientWidth)), a); }
    await capture('13-petit');
    if (captures) for (const id of ['lucane-cerf-volant', 'mante-religieuse', 'abeille-domestique']) { await p.setViewportSize({ width: 390, height: 844 }); await p.goto(site + '#/insecte/' + id); await p.click('#reveler'); await p.waitForSelector('dl'); await p.screenshot({ path: `${captures}/14-${id}.png`, fullPage: true }); }
  },
  async inconnus() {
    await p.goto(site + '#/inconnus'); await p.click('#nouveau'); await p.click('form .principal'); assert.match(await p.innerText('.erreur'), /photo/); await p.click('#annuler');
    await inconnu('Chemin'); await inconnu('Mare'); await capture('15-inconnus'); assert.equal(await p.locator('.obs').count(), 2);
    await p.goto(site + '#/'); await p.waitForSelector('.case'); assert.match(await p.innerText('.compteur'), /^0\//);
    for (const [lieu, n] of [['Chemin', 1], ['Mare', 2]]) {
      await p.goto(site + '#/inconnus'); await p.locator('.obs', { hasText: lieu }).locator('[data-rattacher]').click(); await p.fill('#recherche', 'deprimee'); assert.equal(await p.locator('#especes li:visible').count(), 1);
      if (n === 1) await capture('16-rattacher');
      await p.click('#especes li:visible button'); if (n === 1) await p.click('#fete button'); else assert.ok(await p.locator('#fete').isHidden());
      await p.waitForFunction((k) => document.querySelectorAll('.obs img').length === k, n); assert.match(await p.innerText('h1'), /Libellule déprimée/);
    }
    await p.goto(site + '#/inconnus'); await p.waitForSelector('#nouveau'); assert.equal(await p.locator('.obs').count(), 0); assert.equal((await photos()).length, 2);
    await p.goto(site + '#/identifier'); await p.click('#inconnu'); await p.locator('[data-photo]').nth(0).setInputFiles(photo); await p.waitForSelector('#apercu img'); await p.click('form .principal'); await p.waitForSelector('.obs img'); assert.match(p.url(), /inconnus/);
    p.on('dialog', (d) => d.accept()); await p.click('[data-modifier]'); await p.click('#supprimer'); await p.waitForFunction(() => !document.querySelector('.obs')); assert.equal((await photos()).length, 2);
  },
  async parcours() {
    const n = await p.locator('.case').count();
    assert.match(await p.innerText('.compteur'), new RegExp(`^0/${n}`)); await capture('1-collection');
    await p.click('.case >> nth=0'); await p.waitForSelector('#reveler');
    assert.ok(!(await p.innerText('main')).includes('Cétoine')); await capture('2-mystere');
    assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('.portrait img')).backgroundColor), 'rgba(0, 0, 0, 0)'); // sinon la silhouette devient un disque gris
    await p.click('#reveler'); await p.waitForSelector('dl'); assert.match(await p.innerText('main'), /Cetonia aurata/);
    await p.click('#vu'); await p.waitForTimeout(400); await capture('3-formulaire');
    assert.equal(await p.inputValue('[name=date]'), await p.evaluate(() => new Date().toLocaleDateString('sv')));
    await p.locator('[data-photo]').nth(0).setInputFiles({ name: 'x.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('faux') });
    await p.waitForFunction(() => document.querySelector('.erreur').textContent); erreurs.length = 0; // photo illisible : message clair
    await p.locator('[data-photo]').nth(0).setInputFiles(photo); await p.waitForSelector('#apercu img');
    await p.fill('[name=lieu]', '<b>Jardin</b>'); await p.fill('[name=date]', '2026-06-01'); await p.click('form .principal');
    await p.waitForSelector('#fete h2'); await p.waitForTimeout(1700); await capture('4-decouverte'); await p.click('#fete button');
    await p.waitForSelector('.obs'); assert.match(await p.innerText('.obs'), /1er juin 2026[\s\S]*<b>Jardin<\/b>/);
    const [ph] = await photos(); assert.ok(ph.taille < jpeg.length && ph.debut[0] === 255); console.log(`  photo : ${jpeg.length} -> ${ph.taille} octets`);
    assert.equal(await p.evaluate(async () => { const i = document.querySelector('.obs img'); await i.decode(); return i.naturalWidth; }), 1280);
    await capture('5-fiche');
    await ajouter('cetoine-doree', { lieu: 'Parc' }); assert.equal(await p.locator('.obs').count(), 2); assert.ok(await p.locator('#fete').isHidden());
    await p.locator('.obs', { hasText: 'Jardin' }).locator('button').click(); await p.fill('[name=lieu]', 'Forêt'); await p.click('form .principal');
    await p.waitForFunction(() => document.querySelector('main').innerText.includes('Forêt')); assert.equal((await photos()).length, 1);
    await p.locator('.obs', { hasText: 'Forêt' }).locator('button').click(); await p.click('#apercu button'); await p.click('form .principal');
    await p.waitForFunction(() => !document.querySelector('.obs img')); assert.equal((await photos()).length, 0);
    await p.reload(); await p.waitForSelector('.obs'); assert.equal(await p.locator('.obs').count(), 2);
    p.on('dialog', (d) => d.accept());
    for (const reste of [1, 0]) { await p.locator('.obs button').first().click(); await p.click('#supprimer'); await p.waitForFunction((r) => document.querySelectorAll('.obs').length === r, reste); }
    await p.click('.retour'); assert.match(await p.innerText('.compteur'), /^0\//);
    for (const id of ['rosalie-des-alpes', 'frelon-europeen']) { await p.goto(site + '#/insecte/' + id); await p.click('#reveler'); await p.waitForSelector('dl'); if (captures) await p.screenshot({ path: `${captures}/6-${id}.png`, fullPage: true }); }
    await ajouter('machaon'); await p.click('#fete button'); await p.click('.retour'); await capture('7-collection');
    await p.setViewportSize({ width: 320, height: 568 }); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await capture('8-petit');
  },
  async 'hors-ligne'() {
    await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForFunction(() => navigator.serviceWorker.controller);
    await ctx.setOffline(true); serveur.closeAllConnections(); serveur.close();
    await p.reload(); await p.waitForSelector('.case');
    assert.ok(await p.evaluate(async () => { await Promise.all([...document.images].map((i) => i.decode())); await document.fonts.ready; return document.fonts.check('16px Nunito') && document.fonts.check('16px Fraunces'); }));
    await ajouter('machaon', { avecPhoto: true, lieu: 'Sans réseau' }); await p.click('#fete button');
    await p.reload(); await p.waitForSelector('.obs img'); assert.equal((await photos()).length, 1);
    await p.goto(site + '#/carnet'); await p.waitForSelector('#exporter');
  },
  async sauvegarde() {
    await ajouter('machaon', { avecPhoto: true, lieu: 'Pré', note: 'Été, « magnifique »' }); await p.click('#fete button');
    await ajouter('cetoine-doree', { lieu: 'Parc' }); await p.click('#fete button'); await inconnu('Chemin');
    const avant = await photos();
    await p.goto(site + '#/carnet'); await p.waitForSelector('#exporter'); await capture('9-carnet'); await p.click('#exporter'); await p.waitForSelector('#telecharger');
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('#telecharger')]);
    const f = fs.readFileSync(await d.path()); assert.match(d.suggestedFilename(), /^bebetopedia-sauvegarde-\d{4}-\d\d-\d\d\.json$/);
    await p.waitForFunction(() => document.querySelector('main').innerText.includes('Dernière sauvegarde'));
    const importer = (buffer) => p.setInputFiles('#fichier', { name: 's.json', mimeType: 'application/json', buffer: Buffer.from(buffer) });
    // Fichiers abîmés : refusés, sans toucher au carnet.
    const bon = JSON.parse(f);
    for (const mauvais of ['rien', '{"format":"autre","observations":[]}', JSON.stringify({ ...bon, observations: [{ ...bon.observations[0], date: '2026-99-99' }] }), JSON.stringify({ ...bon, observations: [{ ...bon.observations[0], photo: 'data:text/html;base64,AAAA' }] })]) {
      await p.evaluate(() => { document.querySelector('#bulle').textContent = ''; }); await importer(mauvais); await p.waitForFunction(() => document.querySelector('#bulle').textContent); assert.ok(!(await p.locator('dialog').isVisible()));
    }
    erreurs.length = 0;
    // Téléphone neuf : tout effacer, puis restaurer.
    await p.evaluate(() => new Promise((ok) => { const r = indexedDB.deleteDatabase('bebetopedia'); r.onsuccess = ok; })); await p.reload(); await p.waitForSelector('#exporter');
    assert.equal((await photos()).length, 0);
    await importer(f); await p.click('#ajouter'); await p.waitForSelector('dialog', { state: 'hidden' }); assert.deepEqual(await photos(), avant);
    await importer(f); await p.click('#ajouter'); await p.waitForSelector('dialog', { state: 'hidden' }); // deux fois : pas de doublon
    await p.goto(site + '#/insecte/machaon'); await p.waitForSelector('.obs img'); assert.equal(await p.locator('.obs').count(), 1); assert.match(await p.innerText('.obs'), /Été, « magnifique »/);
    // Remplacer tout.
    await ajouter('frelon-europeen'); await p.click('#fete button'); await p.goto(site + '#/carnet'); await p.waitForSelector('#exporter'); p.on('dialog', (x) => x.accept());
    await importer(f); await p.click('#remplacer'); await p.waitForSelector('dialog', { state: 'hidden' }); await p.goto(site + '#/'); await p.waitForSelector('.case'); assert.match(await p.innerText('.compteur'), /^2\//);
    // Mise à jour de l'application : le carnet reste là.
    await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForFunction(() => navigator.serviceWorker.controller); versionSw = '99.0.0';
    await p.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update()); await Promise.all([p.waitForEvent('load'), p.click('#maj')]); await p.waitForSelector('.case');
    assert.match(await p.innerText('.compteur'), /^2\//); assert.deepEqual(await p.evaluate(() => caches.keys()), ['bebetopedia-99.0.0']);
  },
};
let code = 0;
try { await essais[quoi](); assert.deepEqual(erreurs, []); console.log(quoi, ': OK'); } catch (e) { code = 1; console.error(quoi, ': ÉCHEC', e, erreurs); await p.screenshot({ path: `/tmp/echec-${quoi}.png` }).catch(() => {}); }
await nav.close(); process.exit(code);
