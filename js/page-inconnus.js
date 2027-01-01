import { $, $$, esc, dateFr, adressePhoto, ouvrirFeuille, fermerFeuille, bulle } from './outils.js';
import { enregistrer, lirePhoto } from './base.js';
import { etat, afficher, observationsDe, trouves } from './app.js';
import { ouvrirObservation, feter } from './observation.js';
import { proposer } from './identification.js';

export async function pageInconnus(page) {
  const obs = observationsDe(null);
  const photos = await Promise.all(obs.map((o) => (o.aPhoto ? lirePhoto(o.id) : null)));
  page.innerHTML = `
    <header class="entete"><h1>Insectes inconnus</h1><p>Photographie maintenant, cherche son nom plus tard.</p></header>
    <button class="principal" id="nouveau">Ajouter un inconnu</button>
    ${obs.map((o, k) => `<article class="carte obs">
      ${photos[k] ? `<img src="${adressePhoto(photos[k])}" alt="Insecte inconnu, photo du ${dateFr(o.date)}">` : ''}
      <div><h2>${dateFr(o.date)}</h2>${o.lieu ? `<p>${esc(o.lieu)}</p>` : ''}${o.note ? `<p class="note">${esc(o.note)}</p>` : ''}
      <button class="principal" data-rattacher="${esc(o.id)}">J'ai trouvé son nom</button>
      <button class="second" data-modifier="${esc(o.id)}">Modifier</button></div></article>`).join('')
      || '<section class="carte"><h2>Aucun inconnu pour le moment</h2><p>Tu croises un insecte mystérieux ? Prends sa photo ici, puis aide-toi des filtres de la page Identifier.</p></section>'}`;
  const trouver = (id) => obs.find((o) => o.id === id);
  $('#nouveau', page).onclick = () => ouvrirObservation(null);
  $$('[data-modifier]', page).forEach((b) => { b.onclick = () => ouvrirObservation(null, trouver(b.dataset.modifier)); });
  $$('[data-rattacher]', page).forEach((b) => { b.onclick = () => choisirEspece(trouver(b.dataset.rattacher)); });
}

async function choisirEspece(o) {
  const photo = o.aPhoto ? await lirePhoto(o.id) : null;
  const idees = (await proposer(photo, etat.insectes)).map((r) => r.insecteId);
  const ligne = (i) => `<li><button class="rangee" data-id="${i.id}"><img src="${esc(i.dessin)}" alt="" width="200" height="200"><span><b>${esc(i.nom)}</b><small>${esc(i.type)}</small></span></button></li>`;
  const triees = [...etat.insectes].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  const f = ouvrirFeuille(`<h2>Quel est cet insecte ?</h2>
    ${photo ? `<div id="apercu"><img src="${adressePhoto(photo)}" alt="Photo à identifier"></div>` : ''}
    ${idees.length ? `<h3>Propositions</h3><ul class="liste">${idees.map((id) => ligne(etat.insectes.find((i) => i.id === id))).join('')}</ul>` : ''}
    <label class="recherche">Chercher un nom<input id="recherche" autocomplete="off"></label>
    <p class="erreur" role="alert"></p>
    <ul class="liste" id="especes">${triees.map(ligne).join('')}</ul>
    <button class="second" id="fermer">Annuler</button>`);
  const simple = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  $('#recherche', f).oninput = (e) => {
    const q = simple(e.target.value.trim());
    $$('#especes li', f).forEach((li) => { li.hidden = !simple(li.textContent).includes(q); });
  };
  $('#fermer', f).onclick = fermerFeuille;
  $$('[data-id]', f).forEach((b) => {
    b.onclick = async () => {
      const i = etat.insectes.find((x) => x.id === b.dataset.id), premiere = !trouves().has(i.id);
      $$('button', f).forEach((x) => { x.disabled = true; });
      try { await enregistrer({ ...o, insecteId: i.id, modifieLe: Date.now() }); } catch (e) {
        console.error(e); $('.erreur', f).textContent = 'L\'enregistrement a échoué. Réessaie.';
        $$('button', f).forEach((x) => { x.disabled = false; }); return;
      }
      fermerFeuille();
      history.replaceState(null, '', '#/insecte/' + i.id);
      await afficher();
      if (premiere) feter(i); else bulle(`Ajouté à ${i.nom}`);
    };
  });
}
