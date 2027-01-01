import { $, bulle, libererPhotos, fermerFeuille } from './outils.js';
import { lireObservations, lireReglage } from './base.js';
import { pageCollection } from './page-collection.js';
import { pageFiche } from './page-fiche.js';
import { pageCarnet } from './page-carnet.js';

// L'état partagé par toutes les pages.
export const etat = { insectes: [], observations: [], nomsVisibles: false, derniereSauvegarde: 0, installation: null };
export const observationsDe = (id) => etat.observations.filter((o) => o.insecteId === id)
  .sort((a, b) => b.date.localeCompare(a.date) || b.creeLe - a.creeLe);
export const trouves = () => new Set(etat.observations.map((o) => o.insecteId));

const ICONES = {
  collection: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="2.5"/><rect x="13" y="3" width="8" height="8" rx="2.5"/><rect x="3" y="13" width="8" height="8" rx="2.5"/><rect x="13" y="13" width="8" height="8" rx="2.5"/></svg>',
  carnet: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 2h11a3 3 0 0 1 3 3v14a3 3 0 0 1-3 3H7V2ZM3 4a2 2 0 0 1 2-2v20a2 2 0 0 1-2-2V4Z"/></svg>',
};
function menu(actif) {
  const lien = (cle, adresse, nom) => `<a href="${adresse}" ${actif === cle ? 'aria-current="page"' : ''}>${ICONES[cle]}<span>${nom}</span></a>`;
  $('#barre').className = '';
  $('#barre').innerHTML = lien('collection', '#/', 'Collection') + lien('carnet', '#/carnet', 'Mon carnet');
}

const positions = new Map();
let adresseActuelle = null;
let numero = 0;

export async function afficher() {
  const moi = ++numero;
  const adresse = location.hash || '#/';
  const change = adresse !== adresseActuelle;
  if (change && adresseActuelle) positions.set(adresseActuelle, scrollY);
  etat.observations = await lireObservations();
  if (moi !== numero) return;
  libererPhotos();
  const page = $('#page');
  const fiche = /^#\/insecte\/([a-z0-9-]+)$/.exec(adresse);
  const insecte = fiche && etat.insectes.find((i) => i.id === fiche[1]);
  if (insecte) await pageFiche(page, insecte);
  else if (adresse === '#/carnet') { menu('carnet'); pageCarnet(page); } else { menu('collection'); pageCollection(page); }
  if (change) {
    if (adresseActuelle !== null) page.focus({ preventScroll: true });
    scrollTo(0, insecte ? 0 : positions.get(adresse) ?? 0);
  }
  adresseActuelle = adresse;
}

function proposerMiseAJour(sw) {
  if ($('#maj')) return;
  const b = document.createElement('button');
  b.id = 'maj'; b.textContent = 'Nouvelle version disponible : toucher pour l\'installer';
  b.onclick = () => {
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
    sw.postMessage('installer');
  };
  document.body.append(b);
}
async function horsLigne() {
  if (!('serviceWorker' in navigator)) return;
  const r = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
  if (r.waiting && navigator.serviceWorker.controller) proposerMiseAJour(r.waiting);
  r.addEventListener('updatefound', () => {
    const sw = r.installing;
    sw.addEventListener('statechange', () => {
      if (sw.state === 'installed' && navigator.serviceWorker.controller) proposerMiseAJour(sw);
    });
  });
}

addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); etat.installation = e; if (location.hash === '#/carnet') afficher(); });
addEventListener('appinstalled', () => { etat.installation = null; });
addEventListener('hashchange', () => { if ($('#feuille').open) fermerFeuille(); afficher().catch(panne); });

function panne(e) {
  console.error(e);
  $('#page').innerHTML = '<section class="carte"><h1>Oups…</h1><p>Le carnet n\'a pas pu s\'ouvrir. Ferme l\'application puis rouvre-la. Si tu navigues en mode privé, utilise une fenêtre normale.</p></section>';
}

try {
  const r = await fetch('donnees/insectes.json');
  if (!r.ok) throw new Error('insectes.json : ' + r.status);
  etat.insectes = (await r.json()).insectes;
  etat.nomsVisibles = (await lireReglage('nomsVisibles')) ?? false;
  etat.derniereSauvegarde = (await lireReglage('derniereSauvegarde')) ?? 0;
  await afficher();
} catch (e) { panne(e); }
horsLigne().catch((e) => { console.error(e); bulle('Le mode hors ligne n\'est pas encore prêt.'); });
