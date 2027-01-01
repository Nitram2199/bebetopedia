import { $, pluriel, bulle, ouvrirFeuille, fermerFeuille, dateFr } from './outils.js';
import { ecrireReglage } from './base.js';
import { etat, afficher } from './app.js';
import { creerFichier, lireFichier, restaurer, FichierInvalide } from './sauvegarde.js';
import { aSauvegarder } from './page-collection.js';

const estInstallee = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const taille = (o) => (o > 1e6 ? (o / 1e6).toFixed(1).replace('.', ',') + ' Mo' : Math.ceil(o / 1e3) + ' Ko');
const jour = (t) => { const d = new Date(t); return dateFr(`${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`); };

export function pageCarnet(page) {
  const n = aSauvegarder();
  page.innerHTML = `
    <header class="entete"><h1>Mon carnet</h1></header>
    ${estInstallee() ? '' : `<section class="carte"><h2>Installer sur mon téléphone</h2>
      ${etat.installation ? '<button class="principal" id="installer">Installer Bebetopedia</button>' : `
      <p><b>iPhone :</b> dans Safari, touche Partager, puis « Sur l'écran d'accueil ».</p>
      <p><b>Android :</b> dans Chrome, touche les trois points, puis « Ajouter à l'écran d'accueil » ou « Installer l'application ».</p>`}</section>`}
    <section class="carte"><h2>Sauvegarde</h2>
      <p>Ton carnet est rangé seulement dans ce téléphone. Garde une copie ailleurs, par exemple dans tes fichiers en ligne.</p>
      <p><b>${etat.derniereSauvegarde ? 'Dernière sauvegarde : ' + jour(etat.derniereSauvegarde) : 'Aucune sauvegarde pour le moment.'}</b>${n ? `<br>${pluriel(n, 'observation')} à mettre à l'abri.` : ''}</p>
      <button class="principal" id="exporter">Préparer ma sauvegarde</button>
      <label class="second">Restaurer une sauvegarde<input type="file" id="fichier" accept=".json,application/json"></label>
    </section>
    <section class="carte"><h2>Affichage</h2>
      <label class="bascule"><input type="checkbox" id="noms" ${etat.nomsVisibles ? 'checked' : ''}> Montrer les noms des insectes pas encore trouvés</label></section>
    <section class="carte"><h2>Bien observer</h2>
      <p>On regarde, on photographie, on ne capture pas, surtout les espèces protégées. Ne touche pas aux nids et remets en place les pierres et le bois mort.</p>
      <p>Les fiches ne remplacent pas l'avis d'un spécialiste. Leurs sources sont indiquées en bas de chacune.</p></section>
    <p class="rappel">Aucun compte, aucun suivi : rien n'est envoyé sur Internet.</p>`;

  $('#noms').onchange = async (e) => { etat.nomsVisibles = e.target.checked; await ecrireReglage('nomsVisibles', etat.nomsVisibles); };
  const installer = $('#installer');
  if (installer) installer.onclick = async () => { const p = etat.installation; etat.installation = null; await p.prompt(); afficher(); };

  const exporter = $('#exporter');
  exporter.onclick = async () => {
    exporter.disabled = true; exporter.textContent = 'Je rassemble tes photos…';
    const debut = Date.now();
    try { proposerFichier(await creerFichier(), debut); } catch (e) { console.error(e); bulle('La sauvegarde n\'a pas pu être créée. Réessaie.'); }
    exporter.disabled = false; exporter.textContent = 'Préparer ma sauvegarde';
  };
  $('#fichier').onchange = async (e) => {
    const fichier = e.target.files[0];
    e.target.value = '';
    if (!fichier) return;
    try { proposerImport(await lireFichier(fichier)); } catch (err) {
      console.error(err);
      bulle(err instanceof FichierInvalide ? err.message : 'Ce fichier n\'a pas pu être lu.');
    }
  };
}

function proposerFichier({ fichier, observations, photos }, debut) {
  const partage = navigator.canShare?.({ files: [fichier] });
  const f = ouvrirFeuille(`<h2>Ta sauvegarde est prête</h2><p>${pluriel(observations, 'observation')}, ${pluriel(photos, 'photo')}, ${taille(fichier.size)}.</p>
    ${partage ? '<button class="principal" id="partager">Enregistrer ou envoyer</button>' : ''}<button class="${partage ? 'second' : 'principal'}" id="telecharger">Télécharger le fichier</button><button class="second" id="fermer">Fermer</button>`);
  const fini = async () => {
    etat.derniereSauvegarde = debut;
    await ecrireReglage('derniereSauvegarde', debut);
    fermerFeuille(); await afficher(); bulle('Vérifie que le fichier est bien rangé.');
  };
  $('#fermer', f).onclick = fermerFeuille;
  if (partage) $('#partager', f).onclick = async () => {
    try { await navigator.share({ files: [fichier] }); } catch (e) { if (e.name !== 'AbortError') bulle('Le partage a échoué. Essaie « Télécharger ».'); return; }
    await fini();
  };
  $('#telecharger', f).onclick = async () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(fichier); a.download = fichier.name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    await fini();
  };
}

function proposerImport({ elements, photos }) {
  const actuel = etat.observations.length;
  const f = ouvrirFeuille(`<h2>Restaurer</h2><p>Ce fichier contient ${pluriel(elements.length, 'observation')} et ${pluriel(photos, 'photo')}.</p>
    <button class="principal" id="ajouter">Ajouter à mon carnet</button><p class="aide">Rien n'est effacé. Conseillé.</p>
    ${actuel ? `<button class="danger" id="remplacer">Remplacer tout mon carnet</button><p class="aide">Efface ${actuel > 1 ? `les ${actuel} observations actuelles` : 'l\'observation actuelle'}.</p>` : ''}
    <button class="second" id="fermer">Annuler</button><p class="erreur" role="alert"></p>`);
  const lancer = async (tout) => {
    f.querySelectorAll('button').forEach((b) => { b.disabled = true; });
    try {
      const n = await restaurer(elements, tout);
      fermerFeuille(); await afficher(); bulle(n ? `${pluriel(n, 'observation')} : restauration réussie` : 'Ton carnet contenait déjà tout.');
    } catch (e) {
      console.error(e);
      $('.erreur', f).textContent = 'La restauration a échoué. Ton carnet n\'a pas été modifié.';
      f.querySelectorAll('button').forEach((b) => { b.disabled = false; });
    }
  };
  $('#fermer', f).onclick = fermerFeuille;
  $('#ajouter', f).onclick = () => lancer(false);
  if (actuel) $('#remplacer', f).onclick = () => { if (confirm('Effacer tout le carnet actuel et le remplacer par ce fichier ?')) lancer(true); };
}
