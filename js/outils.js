export const $ = (s, racine = document) => racine.querySelector(s);
export const $$ = (s, racine = document) => [...racine.querySelectorAll(s)];
const SIGNES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => SIGNES[c]);

export const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export function aujourdhui() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function dateFr(iso) {
  const [a, m, j] = iso.split('-').map(Number);
  return `${j === 1 ? '1er' : j} ${MOIS[m - 1]} ${a}`;
}
export const dateValide = (d) => {
  if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const t = new Date(d + 'T00:00:00Z');
  return !Number.isNaN(+t) && t.toISOString().slice(0, 10) === d;
};
export const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
export const nouvelId = () => crypto.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2);

let minuterie;
export function bulle(texte) {
  const b = $('#bulle');
  b.textContent = texte; b.classList.add('visible');
  clearTimeout(minuterie);
  minuterie = setTimeout(() => b.classList.remove('visible'), 3500);
}

// Panneau qui monte du bas de l'écran.
export function ouvrirFeuille(html) {
  const f = $('#feuille');
  f.innerHTML = html;
  if (!f.open) f.showModal();
  f.scrollTop = 0;
  return f;
}
export const fermerFeuille = () => $('#feuille').close();

// Adresses temporaires des photos affichées : on les libère en changeant de page.
let adresses = [];
export function adressePhoto(photo) {
  const u = URL.createObjectURL(new Blob([photo.octets], { type: photo.type }));
  adresses.push(u);
  return u;
}
export function libererPhotos() { adresses.forEach((u) => URL.revokeObjectURL(u)); adresses = []; }
