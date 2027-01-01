// Export et import du carnet complet dans un seul fichier, photos comprises.
import { lireObservations, lirePhoto, importer } from './base.js';
import { aujourdhui, dateValide } from './outils.js';

const FORMAT = 'bebetopedia';
const VERSION_FORMAT = 1;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const enTexte = (photo) => new Promise((ok, non) => {
  const l = new FileReader();
  l.onload = () => ok(l.result); l.onerror = () => non(l.error);
  l.readAsDataURL(new Blob([photo.octets], { type: photo.type }));
});

export async function creerFichier() {
  const observations = await lireObservations();
  const entete = { format: FORMAT, version: VERSION_FORMAT, creeLe: new Date().toISOString() };
  const morceaux = [JSON.stringify(entete).slice(0, -1), ',"observations":['];
  let photos = 0;
  for (const [i, o] of observations.entries()) {
    const p = o.aPhoto ? await lirePhoto(o.id) : null;
    if (p) photos++;
    morceaux.push((i ? ',' : '') + JSON.stringify({ ...o, photo: p ? await enTexte(p) : null }));
  }
  morceaux.push(']}');
  const fichier = new File(morceaux, `bebetopedia-sauvegarde-${aujourdhui()}.json`, { type: 'application/json' });
  return { fichier, observations: observations.length, photos };
}

export class FichierInvalide extends Error {}
const texte = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');

function lirePhotoTexte(t) {
  const m = /^data:([a-z/]+);base64,([A-Za-z0-9+/=]+)$/.exec(t);
  if (!m || !TYPES.includes(m[1])) throw new FichierInvalide('Une photo du fichier est abîmée.');
  let brut;
  try { brut = atob(m[2]); } catch { throw new FichierInvalide('Une photo du fichier est abîmée.'); }
  const octets = new Uint8Array(brut.length);
  for (let i = 0; i < brut.length; i++) octets[i] = brut.charCodeAt(i);
  return { type: m[1], octets: octets.buffer };
}

// Vérifie TOUT le fichier avant de toucher au carnet.
export async function lireFichier(fichier) {
  let d;
  try { d = JSON.parse(await fichier.text()); } catch { throw new FichierInvalide('Ce fichier n\'est pas une sauvegarde lisible.'); }
  if (d?.format !== FORMAT || !Array.isArray(d.observations)) throw new FichierInvalide('Ce fichier ne vient pas de Bebetopedia.');
  if (d.version > VERSION_FORMAT) throw new FichierInvalide('Cette sauvegarde vient d\'une version plus récente. Mets d\'abord l\'application à jour.');
  const elements = d.observations.map((o) => {
    if (!o || typeof o.id !== 'string' || !o.id || !dateValide(o.date) || !(o.insecteId === null || typeof o.insecteId === 'string')) {
      throw new FichierInvalide('Une observation du fichier est abîmée. Rien n\'a été importé.');
    }
    const photo = o.photo ? lirePhotoTexte(o.photo) : null;
    const cree = Number(o.creeLe) || Date.now();
    return {
      observation: { id: o.id, insecteId: o.insecteId, date: o.date, lieu: texte(o.lieu, 200), note: texte(o.note, 2000), aPhoto: !!photo, creeLe: cree, modifieLe: Number(o.modifieLe) || cree },
      photo,
    };
  });
  return { elements, photos: elements.filter((e) => e.photo).length, creeLe: d.creeLe };
}

// En mode « ajouter », la version la plus récente d'une même observation est gardée.
export async function restaurer(elements, toutRemplacer) {
  if (toutRemplacer) { await importer(elements, true); return elements.length; }
  const actuelles = new Map((await lireObservations()).map((o) => [o.id, o]));
  const utiles = elements.filter(({ observation: o }) => !actuelles.has(o.id) || actuelles.get(o.id).modifieLe < o.modifieLe);
  await importer(utiles, false);
  return utiles.length;
}
