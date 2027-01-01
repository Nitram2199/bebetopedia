import { $, $$, esc, MOIS, pluriel } from './outils.js';
import { etat, trouves } from './app.js';
import { reveler } from './page-fiche.js';
import { ouvrirObservation } from './observation.js';

const COULEURS = { vert: '#4b9a45', jaune: '#f4cf45', orange: '#e8802f', rouge: '#d9402f', brun: '#7c5b3e', noir: '#2a2421', blanc: '#fffdf5', bleu: '#5f8fc4', violet: '#7a4fb5', gris: '#9a9a94', doré: '#c89a32' };
const TAILLES = [['petit', 'Petit : moins de 15 mm', 0, 15], ['moyen', 'Moyen : 15 à 30 mm', 15, 30], ['grand', 'Grand : plus de 30 mm', 30, 999]];
const choix = { couleurs: new Set(), taille: null, type: null, mois: null }; // gardé tant que l'appli est ouverte

const convient = (i) => [...choix.couleurs].every((c) => i.couleurs.includes(c))
  && (!choix.type || i.type === choix.type)
  && (!choix.mois || i.mois.includes(choix.mois) || i.moisRares.includes(choix.mois))
  && (!choix.taille || TAILLES.some(([cle, , min, max]) => cle === choix.taille && i.taille.min < max && i.taille.max > min));

export function pageIdentifier(page) {
  const puce = (groupe, valeur, nom, actif, couleur) => `<button class="puce" data-groupe="${groupe}" data-valeur="${esc(valeur)}" aria-pressed="${actif}">${couleur ? `<i style="background:${couleur}"></i>` : ''}${esc(nom)}</button>`;
  const types = [...new Set(etat.insectes.map((i) => i.type))];
  const presentes = Object.keys(COULEURS).filter((c) => etat.insectes.some((i) => i.couleurs.includes(c)));
  const maj = (t) => t[0].toUpperCase() + t.slice(1);
  page.innerHTML = `
    <header class="entete"><h1>Identifier</h1><p>Choisis ce que tu as vu. Tu peux toucher plusieurs couleurs.</p></header>
    <section class="carte filtres">
      <h2>Couleur</h2><div class="puces">${presentes.map((c) => puce('couleurs', c, maj(c), choix.couleurs.has(c), COULEURS[c])).join('')}</div>
      <h2>Taille</h2><p class="aide">Longueur du corps, ou largeur ailes ouvertes pour les papillons.</p><div class="puces">${TAILLES.map(([c, n]) => puce('taille', c, n, choix.taille === c)).join('')}</div>
      <h2>Type</h2><div class="puces">${types.map((t) => puce('type', t, maj(t), choix.type === t)).join('')}</div>
      <label>Mois<select id="mois"><option value="">Tous les mois</option>${MOIS.map((m, k) => `<option value="${k + 1}" ${choix.mois === k + 1 ? 'selected' : ''}>${maj(m)}</option>`).join('')}</select></label>
      <button class="second" id="effacer">Effacer les filtres</button>
    </section>
    <h2 id="nombre" role="status"></h2><ul class="liste" id="resultats"></ul>
    <section class="carte"><h2>Tu ne le trouves pas ?</h2><p>Garde sa photo pour l'identifier plus tard. Ton insecte n'est peut-être pas encore dans l'appli.</p><button class="second" id="inconnu">Enregistrer un inconnu</button></section>`;

  const montrer = () => {
    const vus = trouves(), r = etat.insectes.filter(convient);
    $('#nombre', page).textContent = r.length ? pluriel(r.length, 'possibilité') : 'Aucun insecte ne correspond';
    $('#resultats', page).innerHTML = r.map((i) => `<li><a class="rangee" data-id="${i.id}" href="#/insecte/${i.id}"><img src="${esc(i.dessin)}" alt="" width="200" height="200"><span><b>${esc(i.nom)}</b><small>${esc(i.reconnaitre)}</small>${vus.has(i.id) ? '<em>Déjà trouvé</em>' : ''}</span></a></li>`).join('');
    $$('.puce', page).forEach((b) => { const v = choix[b.dataset.groupe]; b.setAttribute('aria-pressed', v instanceof Set ? v.has(b.dataset.valeur) : v === b.dataset.valeur); });
  };
  page.querySelector('.filtres').onclick = (e) => {
    const b = e.target.closest('.puce');
    if (!b) return;
    const { groupe, valeur } = b.dataset;
    if (groupe === 'couleurs') { if (!choix.couleurs.delete(valeur)) choix.couleurs.add(valeur); } else choix[groupe] = choix[groupe] === valeur ? null : valeur;
    montrer();
  };
  $('#mois', page).onchange = (e) => { choix.mois = Number(e.target.value) || null; montrer(); };
  $('#effacer', page).onclick = () => { choix.couleurs.clear(); choix.taille = choix.type = choix.mois = null; $('#mois', page).value = ''; montrer(); };
  $('#resultats', page).onclick = (e) => { const a = e.target.closest('a'); if (a) reveler(a.dataset.id); };
  $('#inconnu', page).onclick = () => ouvrirObservation(null);
  montrer();
}
