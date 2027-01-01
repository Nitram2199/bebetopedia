import { MOIS } from './outils.js';
import { etat, trouves } from './app.js';
import { caseInsecte } from './page-collection.js';

export function pageMoment(page) {
  const m = new Date().getMonth() + 1, vus = trouves();
  const parPic = (a, b) => b.pic.includes(m) - a.pic.includes(m);
  const visibles = etat.insectes.filter((i) => i.mois.includes(m)).sort(parPic);
  const discrets = etat.insectes.filter((i) => i.moisRares.includes(m)).sort((a, b) => vus.has(a.id) - vus.has(b.id));
  const bloc = (titre, liste, aide = '') => (liste.length ? `<section class="bloc"><h2>${titre} <span class="nombre">${liste.length}</span></h2>${aide ? `<p>${aide}</p>` : ''}<ul class="grille">${liste.map((i) => caseInsecte(i, vus)).join('')}</ul></section>` : '');
  const manquants = visibles.filter((i) => !vus.has(i.id));
  page.innerHTML = `
    <header class="entete"><h1>En ${MOIS[m - 1]}</h1><p>Les insectes à chercher en ce moment.</p></header>
    ${visibles.length + discrets.length ? '' : '<p class="rappel">Aucun insecte de la collection n\'est visible ce mois-ci.</p>'}
    ${visibles.length && !manquants.length ? '<p class="rappel dore"><b>Bravo !</b> Tu as trouvé tous les insectes bien visibles ce mois-ci.</p>' : ''}
    ${!visibles.length && discrets.length ? '<p class="rappel">La plupart des insectes se cachent en cette saison. Quelques-uns sortent quand il fait doux.</p>' : ''}
    ${bloc('À trouver', manquants)}
    ${bloc('Déjà trouvés', visibles.filter((i) => vus.has(i.id)))}
    ${bloc('Plus discrets', discrets, 'Possibles ce mois-ci, mais plus rares ou seulement par temps doux.')}
    <p class="rappel">Ces mois valent pour l'ensemble de la France. Ils changent un peu selon la région et la météo.</p>`;
}
