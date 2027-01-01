// Toutes les données de l'utilisateur, rangées dans IndexedDB.
// NE JAMAIS renommer la base ni supprimer un magasin : le carnet serait perdu.
//
// observations : { id, insecteId, date, lieu, note, aPhoto, creeLe, modifieLe }
//   insecteId peut valoir null : ce sera un « insecte inconnu » à identifier plus tard.
// photos       : { id (le même que l'observation), type, octets }
// reglages     : { cle, valeur }
const NOM = 'bebetopedia';
const VERSION = 1;
let connexion;

function ouvrir() {
  connexion ??= new Promise((ok, non) => {
    const r = indexedDB.open(NOM, VERSION);
    r.onupgradeneeded = () => {
      const b = r.result;
      if (!b.objectStoreNames.contains('observations')) b.createObjectStore('observations', { keyPath: 'id' });
      if (!b.objectStoreNames.contains('photos')) b.createObjectStore('photos', { keyPath: 'id' });
      if (!b.objectStoreNames.contains('reglages')) b.createObjectStore('reglages', { keyPath: 'cle' });
    };
    r.onsuccess = () => {
      r.result.onversionchange = () => { r.result.close(); connexion = undefined; };
      r.result.onclose = () => { connexion = undefined; };
      ok(r.result);
    };
    r.onerror = () => { connexion = undefined; non(r.error); };
  });
  return connexion;
}

// Exécute un travail en une seule fois : tout est enregistré, ou rien.
async function transaction(magasins, mode, travail) {
  const b = await ouvrir();
  return new Promise((ok, non) => {
    const t = b.transaction(magasins, mode);
    const r = travail(t);
    t.oncomplete = () => ok(r?.result);
    t.onerror = t.onabort = () => non(t.error ?? new Error('Enregistrement interrompu'));
  });
}

export const lireObservations = () => transaction(['observations'], 'readonly', (t) => t.objectStore('observations').getAll());
export const lirePhoto = (id) => transaction(['photos'], 'readonly', (t) => t.objectStore('photos').get(id));

// photo : { type, octets } pour la remplacer, null pour l'enlever, undefined pour ne pas y toucher.
export const enregistrer = (observation, photo) => transaction(['observations', 'photos'], 'readwrite', (t) => {
  t.objectStore('observations').put(observation);
  if (photo) t.objectStore('photos').put({ id: observation.id, ...photo });
  else if (photo === null) t.objectStore('photos').delete(observation.id);
});

export const supprimer = (id) => transaction(['observations', 'photos'], 'readwrite', (t) => {
  t.objectStore('observations').delete(id);
  t.objectStore('photos').delete(id);
});

// elements : [{ observation, photo }]
export const importer = (elements, toutRemplacer) => transaction(['observations', 'photos'], 'readwrite', (t) => {
  const obs = t.objectStore('observations'), photos = t.objectStore('photos');
  if (toutRemplacer) { obs.clear(); photos.clear(); }
  for (const { observation, photo } of elements) {
    obs.put(observation);
    if (photo) photos.put({ id: observation.id, ...photo }); else photos.delete(observation.id);
  }
});

export const lireReglage = async (cle) => (await transaction(['reglages'], 'readonly', (t) => t.objectStore('reglages').get(cle)))?.valeur;
export const ecrireReglage = (cle, valeur) => transaction(['reglages'], 'readwrite', (t) => { t.objectStore('reglages').put({ cle, valeur }); });
