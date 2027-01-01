import { $, $$, esc, MOIS, dateFr, adressePhoto, pluriel } from './outils.js';
import { lirePhoto } from './base.js';
import { etat, observationsDe } from './app.js';
import { ouvrirObservation } from './observation.js';

const reveles = new Set(); // fiches ouvertes avant la découverte, oubliées à la fermeture
export const reveler = (id) => reveles.add(id);

function calendrier(i) {
  const moisActuel = new Date().getMonth() + 1;
  return `<ol class="mois">${MOIS.map((nom, k) => {
    const m = k + 1, la = i.mois.includes(m), pic = i.pic.includes(m), peu = i.moisRares.includes(m);
    return `<li class="${la ? 'la' : ''} ${peu ? 'peu' : ''} ${pic ? 'pic' : ''} ${m === moisActuel ? 'actuel' : ''}"><span aria-hidden="true">${nom[0].toUpperCase()}</span><span class="invisible">${nom} : ${pic ? 'très présent' : la ? 'présent' : peu ? 'rare' : 'absent'}</span></li>`;
  }).join('')}</ol>`;
}

const ligne = (titre, contenu) => `<div><dt>${titre}</dt><dd>${contenu}</dd></div>`;

function ficheComplete(i) {
  return `
    <section class="carte"><dl>
      ${ligne('Taille', esc(i.taille.texte))}
      ${ligne('Mois de présence', calendrier(i) + `<small>${[i.pic.length && 'En doré : les meilleurs mois.', i.moisRares.length && 'En vert pâle : plus rare.', i.moisNote && esc(i.moisNote)].filter(Boolean).join(' ')}</small>`)}
      ${ligne('Habitat', esc(i.habitat))}
      ${ligne('Pour le reconnaître', esc(i.reconnaitre))}
      ${ligne('À ne pas confondre', `<b>${esc(i.ressemblante.nom)}</b><br>${esc(i.ressemblante.difference)}`)}
      ${ligne('Piqûre', esc(i.danger))}
      ${ligne('Protection', esc(i.protection.texte))}
    </dl></section>
    <section class="carte anecdote"><h2>Le savais-tu ?</h2><p>${esc(i.anecdote)}</p></section>
    <details class="carte"><summary>Sources et points à confirmer</summary>
      <ul>${i.sources.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.nom)}</a></li>`).join('')}</ul>
      ${i.aConfirmer.length ? `<p><b>À confirmer</b></p><ul>${i.aConfirmer.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
    </details>`;
}

const mystere = (i) => `
  <section class="carte"><h2>Indices</h2><ul class="indices">${i.indices.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
  <button class="second" id="reveler">Voir la fiche complète</button></section>`;

export async function pageFiche(page, i) {
  const obs = observationsDe(i.id);
  const photos = await Promise.all(obs.map((o) => (o.aPhoto ? lirePhoto(o.id) : null)));
  const vu = obs.length > 0, ouvert = vu || reveles.has(i.id);
  page.innerHTML = `
    <header class="portrait ${vu ? 'vu' : ''} ${ouvert ? 'ouvert' : ''}">
      <div class="rond"><img src="${esc(i.dessin)}" alt="${ouvert ? 'Dessin : ' + esc(i.nom) : 'Silhouette mystère'}" width="200" height="200"></div>
      <h1>${ouvert ? esc(i.nom) : 'Insecte mystère'}</h1>
      ${ouvert ? `<p class="latin" lang="la">${esc(i.latin)}</p>` : '<p>Pas encore trouvé</p>'}
      ${ouvert ? `<p class="etiquettes"><span class="etiquette ${i.rarete.replace(' ', '-')}">${esc(i.rarete)}</span>${i.pique ? '<span class="etiquette pique">pique</span>' : ''}${i.protection.nationale ? '<span class="etiquette protege">protégé</span>' : ''}${i.protection.regionale ? `<span class="etiquette protege">protégé en ${esc(i.protection.regionale)}</span>` : ''}</p>` : ''}
    </header>
    ${i.protection.nationale ? '<p class="rappel dore"><b>Espèce protégée.</b> Observe sans toucher, sans capturer et sans déranger.</p>' : ''}
    ${ouvert && i.protection.regionale ? `<p class="rappel dore"><b>Protégé en ${esc(i.protection.regionale)}.</b> Partout, observe sans toucher ni capturer.</p>` : ''}
    ${ouvert ? ficheComplete(i) : mystere(i)}
    ${vu ? `<section class="observations"><h2>${pluriel(obs.length, 'observation')}</h2>${obs.map((o, k) => `
      <article class="carte obs">
        ${photos[k] ? `<img src="${adressePhoto(photos[k])}" alt="Photo du ${dateFr(o.date)}">` : ''}
        <div><h3>${dateFr(o.date)}</h3>${o.lieu ? `<p>${esc(o.lieu)}</p>` : ''}${o.note ? `<p class="note">${esc(o.note)}</p>` : ''}
        <button class="second petit" data-obs="${esc(o.id)}">Modifier</button></div>
      </article>`).join('')}</section>` : ''}
    <p class="rappel">On observe, on ne capture pas.</p>`;
  $('#barre').className = 'action';
  $('#barre').innerHTML = `<a class="retour" href="#/" aria-label="Retour"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4 7 12l8 8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></a><button id="vu">Je l'ai vu !</button>`;
  $('#vu').onclick = () => ouvrirObservation(i);
  $$('[data-obs]', page).forEach((b) => { b.onclick = () => ouvrirObservation(i, obs.find((o) => o.id === b.dataset.obs)); });
  $('#barre .retour').onclick = (e) => { if (etat.dansAppli) { e.preventDefault(); history.back(); } };
  const bouton = $('#reveler', page);
  if (bouton) bouton.onclick = () => { reveles.add(i.id); pageFiche(page, i); scrollTo(0, 0); page.focus({ preventScroll: true }); };
}
