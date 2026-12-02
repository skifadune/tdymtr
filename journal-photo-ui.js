import { MAX_PHOTOS, prepareJournalPhoto } from './journal-photos.js';

export function createJournalPhotoUI({ btn, icon, showModal, closeModal, toast, pickFile, setDirty }) {
  const drafts = new WeakMap(), busy = new WeakSet();

  function draft(form, initial = []) {
    if (!drafts.has(form)) drafts.set(form, [...initial]);
    return drafts.get(form);
  }

  function thumbs(photos) {
    return photos.map((photo, index) => `<div class="journal-photo-card">
      <button type="button" data-action="journal-photo-open" data-index="${index}" aria-label="View photo ${index + 1}"><img src="${photo}" alt="" decoding="async"></button>
      ${btn('×', 'journal-photo-remove', 'journal-photo-remove', `type="button" data-index="${index}" aria-label="Remove photo ${index + 1}"`)}
    </div>`).join('');
  }

  function fields(photos = []) {
    return `<div class="journal-photo-field">
      ${btn(icon('plus') + ' Add', 'journal-add', 'btn journal-add', 'type="button"')}
      <div class="journal-photo-grid" aria-label="Journal photos">${thumbs(photos)}</div>
      <span class="sr-only" data-photo-status role="status"></span>
    </div>`;
  }

  function mount(form, initial) {
    if (form) draft(form, initial);
  }

  async function action(name, index) {
    const form = document.querySelector('#journal-form');
    if (!form) return;
    const photos = draft(form);
    const grid = form.querySelector('.journal-photo-grid');
    const status = form.querySelector('[data-photo-status]');
    if (name === 'journal-add') {
      if (busy.has(form)) return;
      showModal('Add to Journal', `<div class="journal-add-sheet">
        ${btn(icon('camera') + '<span>Camera</span>', 'journal-photo-camera', 'journal-add-choice')}
        ${btn(icon('image') + '<span>Photos</span>', 'journal-photo-library', 'journal-add-choice')}
        ${btn(icon('journal') + '<span>Write</span>', 'journal-photo-write', 'journal-add-choice')}
      </div>`, false);
      return;
    }
    if (name === 'journal-photo-write') {
      closeModal();
      form.querySelector('textarea')?.focus();
      return;
    }
    if (name === 'journal-photo-open' && photos[index]) {
      showModal('Journal photo ' + (index + 1), `<div class="journal-photo-view"><img src="${photos[index]}" alt="Journal photo ${index + 1}"></div>`, false);
      return;
    }
    if (name === 'journal-photo-remove' && photos[index]) {
      photos.splice(index, 1);
      grid.innerHTML = thumbs(photos);
      status.textContent = 'Photo removed from this draft.';
      setDirty();
      form.querySelector('.journal-add')?.focus({ preventScroll: true });
      return;
    }
    if (!['journal-photo-camera', 'journal-photo-library'].includes(name)) return;
    closeModal();
    if (photos.length >= MAX_PHOTOS) { toast('Up to 6 photos per entry.'); return; }
    if (busy.has(form)) return;
    busy.add(form);
    const add = form.querySelector('.journal-add');
    const save = form.querySelector('[type=submit]');
    try {
      const file = await pickFile('image/*', name === 'journal-photo-camera');
      if (!file || !form.isConnected) return;
      add.disabled = save.disabled = true;
      status.textContent = 'Preparing photo.';
      const photo = await prepareJournalPhoto(file);
      if (!form.isConnected) return;
      photos.push(photo);
      grid.innerHTML = thumbs(photos);
      status.textContent = 'Photo added. Save entry to keep it.';
      setDirty();
    } catch (error) {
      if (form.isConnected) toast(error.message);
    } finally {
      busy.delete(form);
      add.disabled = save.disabled = false;
    }
  }

  return { fields, mount, action, photos: draft, busy: form => busy.has(form) };
}
