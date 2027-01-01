// Rend l'application utilisable sans réseau.
// À CHAQUE MISE À JOUR : changer VERSION. Les dessins cités dans insectes.json sont ajoutés tout seuls.
// Ce fichier ne touche jamais aux observations ni aux photos (elles sont dans IndexedDB).
const VERSION = '1.0.0';
const PREFIXE = 'bebetopedia-';
const CACHE = PREFIXE + VERSION;
const DONNEES = 'donnees/insectes.json';
const FICHIERS = [
  './', 'index.html', 'style.css', 'manifest.webmanifest',
  'js/app.js', 'js/base.js', 'js/outils.js', 'js/photos.js', 'js/sauvegarde.js',
  'js/page-collection.js', 'js/page-fiche.js', 'js/page-carnet.js', 'js/observation.js', 'js/identification.js',
  'js/page-identifier.js', 'js/page-moment.js', 'js/page-inconnus.js',
  'polices/fraunces.woff2', 'polices/nunito.woff2',
  'icones/icone-32.png', 'icones/icone-180.png', 'icones/icone-192.png', 'icones/icone-512.png',
];
const frais = (f) => new Request(f, { cache: 'reload' });

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  const reponse = await fetch(frais(DONNEES));
  if (!reponse.ok) throw new Error('Liste des insectes introuvable');
  const { insectes } = await reponse.clone().json();
  await cache.put(DONNEES, reponse);
  await cache.addAll([...FICHIERS, ...insectes.map((i) => i.dessin)].map(frais));
})()));

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  // On n'efface que NOS anciennes versions : d'autres applis partagent la même adresse.
  for (const nom of await caches.keys()) if (nom.startsWith(PREFIXE) && nom !== CACHE) await caches.delete(nom);
  await self.clients.claim();
})()));

self.addEventListener('message', (e) => { if (e.data === 'installer') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const trouve = await cache.match(e.request, { ignoreSearch: true })
      || (e.request.mode === 'navigate' && await cache.match('index.html'));
    return trouve || fetch(e.request);
  })());
});
