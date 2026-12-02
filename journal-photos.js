export const MAX_PHOTOS = 6;
export const PHOTO_LIMIT = 2 * 1024 * 1024;
export const JPEG_PREFIX = 'data:image/jpeg;base64,';

export function validJournalPhotos(photos) {
  return photos === undefined || Array.isArray(photos) && photos.length <= MAX_PHOTOS && photos.every(photo =>
    typeof photo === 'string' && photo.length <= JPEG_PREFIX.length + 4 * Math.ceil(PHOTO_LIMIT / 3) &&
    /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(photo) &&
    (photo.length - JPEG_PREFIX.length) % 4 === 0);
}

export async function prepareJournalPhoto(file) {
  if (file.size > 40 * 1024 * 1024) throw Error('Choose a photo under 40 MB.');
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    try { await img.decode(); }
    catch { throw Error('Could not open this photo. Try JPEG or PNG.'); }
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 2100 / Math.max(img.naturalWidth, img.naturalHeight));
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const context = canvas.getContext('2d', { alpha: false });
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(img, 0, 0, canvas.width, canvas.height);
    for (const quality of [.87, .75, .59, .43]) {
      const photo = canvas.toDataURL('image/jpeg', quality);
      if (validJournalPhotos([photo])) return photo;
    }
    throw Error('This photo is too large. Try a smaller image.');
  } finally {
    URL.revokeObjectURL(url);
  }
}
