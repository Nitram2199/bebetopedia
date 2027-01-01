// Réduit la photo avant de l'enregistrer : quelques centaines de Ko au lieu de plusieurs Mo.
const COTE_MAX = 1280;
const QUALITE = 0.8;

export async function compresser(fichier) {
  const url = URL.createObjectURL(fichier);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const r = Math.min(1, COTE_MAX / Math.max(image.naturalWidth, image.naturalHeight));
    const toile = document.createElement('canvas');
    toile.width = Math.max(1, Math.round(image.naturalWidth * r));
    toile.height = Math.max(1, Math.round(image.naturalHeight * r));
    const c = toile.getContext('2d');
    c.fillStyle = '#fff'; c.fillRect(0, 0, toile.width, toile.height);
    c.drawImage(image, 0, 0, toile.width, toile.height);
    const blob = await new Promise((ok) => toile.toBlob(ok, 'image/jpeg', QUALITE));
    if (!blob) throw new Error('compression impossible');
    return { type: 'image/jpeg', octets: await blob.arrayBuffer() };
  } finally { URL.revokeObjectURL(url); }
}
