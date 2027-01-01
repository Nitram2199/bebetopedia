import { $, bulle, libererPhotos, fermerFeuille } from './outils.js';
import { lireObservations, lireReglage } from './base.js';
import { pageCollection } from './page-collection.js';
import { pageFiche } from './page-fiche.js';
import { pageCarnet } from './page-carnet.js';
import { pageIdentifier } from './page-identifier.js';
import { pageMoment } from './page-moment.js';
import { pageInconnus } from './page-inconnus.js';

// L'état partagé par toutes les pages.
export const etat = { insectes: [], observations: [], nomsVisibles: false, derniereSauvegarde: 0, installation: null, dansAppli: false };
export const observationsDe = (id) => etat.observations.filter((o) => o.insecteId === id)
  .sort((a, b) => b.date.localeCompare(a.date) || b.creeLe - a.creeLe);
export const trouves = () => new Set(etat.observations.map((o) => o.insecteId));

const ICONES = {
  collection: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="2.5"/><rect x="13" y="3" width="8" height="8" rx="2.5"/><rect x="3" y="13" width="8" height="8" rx="2.5"/><rect x="13" y="13" width="8" height="8" rx="2.5"/></svg>',
  identifier: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 2a8 8 0 1 0 4.9 14.3l4.9 4.9 1.9-1.9-4.9-4.9A8 8 0 0 0 10 2Zm0 2.8a5.2 5.2 0 1 1 0 10.4 5.2 5.2 0 0 1 0-10.4Z"/></svg>',
  moment: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 1.5h2.5V4h5V1.5H17V4h1a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h1V1.5ZM5.5 10v9c0 .3.2.5.5.5h12c.3 0 .5-.2.5-.5v-9h-13Z"/></svg>',
  inconnus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-1.4 14.4h2.8v2.7h-2.8v-2.7Zm1.5-11.5c2.5 0 4.2 1.5 4.2 3.7 0 1.7-.9 2.6-1.8 3.3-.8.6-1.1.9-1.1 1.7v.9h-2.7v-1.2c0-1.7.9-2.5 1.8-3.2.7-.5 1-.8 1-1.4 0-.7-.6-1.2-1.5-1.2-1 0-1.6.6-1.7 1.6H7.6c.1-2.6 1.9-4.2 4.5-4.2Z"/></svg>',
  carnet: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 2h11a3 3 0 0 1 3 3v14a3 3 0 0 1-3 3H7V2ZM3 4a2 2 0 0 1 2-2v20a2 2 0 0 1-2-2V4Z"/></svg>',
};
function menu(actif) {
  const lien = (cle, adresse, nom) => `<a href="${adresse}" ${actif === cle ? 'aria-current="page"' : ''}>${ICONES[cle]}<span>${nom}</span></a>`;
  $('#barre').className = '';
  $('#barre').innerHTML = lien('collection', '#/', 'Collection') + lien('identifier', '#/identifier', 'Identifier') + lien('moment', '#/moment', 'Ce mois-ci')
    + lien('inconnus', '#/inconnus', 'Inconnus') + lien('carnet', '#/carnet', 'Carnet');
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
  else {
    const pages = { carnet: pageCarnet, identifier: pageIdentifier, moment: pageMoment, inconnus: pageInconnus };
    const cle = adresse.slice(2) in pages ? adresse.slice(2) : 'collection';
    menu(cle);
    await (pages[cle] ?? pageCollection)(page);
  }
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
addEventListener('hashchange', () => { etat.dansAppli = true; if ($('#feuille').open) fermerFeuille(); afficher().catch(panne); });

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
