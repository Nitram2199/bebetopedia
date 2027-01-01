// Le formulaire « Je l'ai vu ! », pour ajouter ou modifier une observation.
// Avec insecte = null, il enregistre un insecte inconnu : la photo est alors obligatoire.
import { $, esc, aujourdhui, bulle, nouvelId, ouvrirFeuille, fermerFeuille, adressePhoto } from './outils.js';
import { enregistrer, supprimer, lirePhoto } from './base.js';
import { compresser } from './photos.js';
import { etat, afficher, observationsDe } from './app.js';

export async function ouvrirObservation(insecte, existante) {
  const ancienne = existante?.aPhoto ? await lirePhoto(existante.id) : null;
  let photo; // undefined : inchangée ; null : enlevée ; objet : nouvelle photo
  let occupe = false;
  const protege = insecte?.protection.nationale;
  const f = ouvrirFeuille(`
    <form>
      <h2>${existante ? 'Modifier mon observation' : insecte ? 'Je l\'ai vu !' : 'Insecte inconnu'}</h2>
      <p class="rappel ${protege ? 'dore' : ''}">${protege ? '<b>Espèce protégée :</b> pas de capture, pas de dérangement.' : 'On observe sans capturer.'}</p>
      <fieldset><legend>Photo ${insecte ? '(facultative)' : ''}</legend>
        <div id="apercu"></div>
        <div class="duo">
          <label class="second">Appareil photo<input type="file" accept="image/*" capture="environment" data-photo></label>
          <label class="second">Galerie<input type="file" accept="image/*" data-photo></label>
        </div>
      </fieldset>
      <label>Date<input type="date" name="date" required max="${aujourdhui()}" value="${existante?.date ?? aujourdhui()}"></label>
      <label>Lieu (facultatif)<input name="lieu" maxlength="200" autocomplete="off" placeholder="Ex. : jardin de mamie" value="${esc(existante?.lieu)}"></label>
      <label>Note (facultative)<textarea name="note" rows="3" maxlength="2000" placeholder="Ce que tu as remarqué">${esc(existante?.note)}</textarea></label>
      <p class="erreur" role="alert"></p>
      <button class="principal" type="submit">Enregistrer</button>
      <button class="second" type="button" id="annuler">Annuler</button>
      ${existante ? '<button class="danger" type="button" id="supprimer">Supprimer cette observation</button>' : ''}
    </form>`);
  const form = $('form', f), erreur = $('.erreur', f), valider = $('.principal', f);

  const montrer = (p) => {
    $('#apercu', f).innerHTML = p ? `<img src="${adressePhoto(p)}" alt="Photo choisie"><button type="button" class="second petit">Enlever la photo</button>` : '';
    const b = $('#apercu button', f);
    if (b) b.onclick = () => { photo = ancienne ? null : undefined; montrer(null); };
  };
  montrer(ancienne);

  f.querySelectorAll('[data-photo]').forEach((champ) => {
    champ.onchange = async () => {
      const fichier = champ.files[0];
      champ.value = '';
      if (!fichier) return;
      occupe = valider.disabled = true; erreur.textContent = ''; valider.textContent = 'Je prépare la photo…';
      try {
        const p = await compresser(fichier);
        if (!form.isConnected) return;
        photo = p; montrer(p);
      } catch (e) {
        console.error(e);
        erreur.textContent = 'Cette photo ne peut pas être lue. Essaie-en une autre, au format JPEG ou PNG.';
      } finally { occupe = valider.disabled = false; valider.textContent = 'Enregistrer'; }
    };
  });

  form.onsubmit = async (e) => {
    e.preventDefault();
    if (occupe) return;
    if (!insecte && !(photo ?? (photo === undefined && ancienne))) { erreur.textContent = 'Ajoute une photo pour pouvoir l\'identifier plus tard.'; return; }
    occupe = valider.disabled = true;
    const premiere = insecte && !existante && observationsDe(insecte.id).length === 0;
    const maintenant = Date.now();
    const o = {
      id: existante?.id ?? nouvelId(), insecteId: insecte?.id ?? null,
      date: form.elements.date.value, lieu: form.elements.lieu.value.trim(), note: form.elements.note.value.trim(),
      aPhoto: photo === undefined ? !!ancienne : !!photo,
      creeLe: existante?.creeLe ?? maintenant, modifieLe: maintenant,
    };
    try {
      await enregistrer(o, photo);
    } catch (err) {
      console.error(err);
      erreur.textContent = err?.name === 'QuotaExceededError' ? 'Ton téléphone n\'a plus assez de place. Libère de l\'espace, puis réessaie.' : 'L\'enregistrement a échoué. Réessaie.';
      occupe = valider.disabled = false;
      return;
    }
    fermerFeuille();
    navigator.storage?.persist?.().catch(() => {}); // demande au téléphone de ne pas effacer le carnet
    if (!insecte && location.hash !== '#/inconnus') { location.hash = '#/inconnus'; bulle('Insecte inconnu enregistré'); return; }
    await afficher();
    if (premiere) { scrollTo(0, 0); feter(insecte); } else bulle(existante ? 'Observation modifiée' : 'Nouvelle observation ajoutée');
  };
  $('#annuler', f).onclick = fermerFeuille;
  if (existante) $('#supprimer', f).onclick = async () => {
    const derniere = insecte && observationsDe(insecte.id).length === 1;
    if (!confirm('Supprimer cette observation et sa photo ?' + (derniere ? ' L\'insecte redeviendra une silhouette.' : ''))) return;
    try { await supprimer(existante.id); } catch (e) { console.error(e); erreur.textContent = 'La suppression a échoué. Réessaie.'; return; }
    fermerFeuille(); await afficher(); bulle('Observation supprimée');
  };
}

// Petite animation de découverte.
export function feter(i) {
  const zone = $('#fete');
  const n = new Set(etat.observations.map((o) => o.insecteId));
  const eclats = Array.from({ length: 14 }, (_, k) => `<i style="--a:${(k * 360) / 14}deg;--d:${(k % 3) * 0.08}s"></i>`).join('');
  zone.innerHTML = `<div role="dialog" aria-modal="true" aria-labelledby="fete-titre"><div class="medaillon">${eclats}<img src="${esc(i.dessin)}" alt="" width="200" height="200"></div>
    <p>Nouvelle découverte</p><h2 id="fete-titre">${esc(i.nom)}</h2><p>${etat.insectes.filter((x) => n.has(x.id)).length}/${etat.insectes.length} dans ta collection</p><button class="principal">Super !</button></div>`;
  zone.hidden = false;
  const fermer = () => { zone.hidden = true; zone.innerHTML = ''; removeEventListener('hashchange', fermer); $('#page').focus({ preventScroll: true }); };
  addEventListener('hashchange', fermer);
  zone.onkeydown = (e) => { if (e.key === 'Escape') fermer(); if (e.key === 'Tab') e.preventDefault(); };
  $('button', zone).onclick = fermer;
  $('button', zone).focus();
}
