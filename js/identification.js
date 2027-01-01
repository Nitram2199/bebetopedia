// Emplacement réservé à la future reconnaissance automatique par photo.
//
// Pour l'ajouter plus tard : écrire un moteur puis l'activer avec definirMoteur(fonction).
//   fonction(photo, insectes) -> [{ insecteId, confiance }]   (confiance entre 0 et 1)
//   photo : { type, octets }, la photo déjà réduite et enregistrée dans le carnet.
// Les propositions s'afficheront toutes seules quand on rattache un insecte inconnu.
let moteur = null;
export const definirMoteur = (fonction) => { moteur = fonction; };

export async function proposer(photo, insectes) {
  if (!moteur || !photo) return [];
  try {
    const connus = new Set(insectes.map((i) => i.id));
    return (await moteur(photo, insectes)).filter((r) => connus.has(r.insecteId)).sort((a, b) => b.confiance - a.confiance).slice(0, 3);
  } catch (e) { console.error(e); return []; }
}
