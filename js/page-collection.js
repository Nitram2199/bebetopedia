import { esc, pluriel } from './outils.js';
import { etat, trouves } from './app.js';

export const aSauvegarder = () => etat.observations.filter((o) => o.modifieLe > etat.derniereSauvegarde).length;

export function caseInsecte(i, vus) {
  const vu = vus.has(i.id), k = etat.insectes.indexOf(i) + 1;
  const nom = vu || etat.nomsVisibles ? esc(i.nom) : '? ? ?';
  return `<li><a class="case ${vu ? 'vu' : ''}" href="#/insecte/${i.id}" aria-label="${vu ? esc(i.nom) + ', trouvé' : (etat.nomsVisibles ? esc(i.nom) : 'Insecte mystère ' + k) + ', pas encore trouvé'}">
    <small>${String(k).padStart(2, '0')}</small><img src="${esc(i.dessin)}" alt="" width="200" height="200"><span>${nom}</span></a></li>`;
}

export function pageCollection(page) {
  const vus = trouves();
  const total = etat.insectes.length;
  const n = etat.insectes.filter((i) => vus.has(i.id)).length;
  const attente = aSauvegarder();
  const cases = etat.insectes.map((i) => caseInsecte(i, vus)).join('');
  page.innerHTML = `
    <header class="entete"><h1>Bebetopedia</h1>
      <p class="compteur"><strong>${n}/${total}</strong> ${n > 1 ? 'insectes trouvés' : 'insecte trouvé'}</p>
      <div class="progression" role="progressbar" aria-label="Insectes trouvés" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${n}"><i style="width:${total ? (n / total) * 100 : 0}%"></i></div>
    </header>
    ${attente >= 5 ? `<a class="rappel dore" href="#/carnet"><b>Pense à ta sauvegarde</b> ${pluriel(attente, 'observation')} à mettre à l'abri.</a>` : ''}
    <ul class="grille">${cases}</ul>
    <p class="rappel"><b>On observe, on ne capture pas.</b> Regarde, photographie, puis laisse l'insecte tranquille. Certaines espèces sont protégées par la loi.</p>`;
}
