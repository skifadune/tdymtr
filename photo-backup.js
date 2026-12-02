import { inspectBackup } from './split-backup.js';
import { JPEG_PREFIX, MAX_PHOTOS, PHOTO_LIMIT, validJournalPhotos } from './journal-photos.js';

const encoder = new TextEncoder(), decoder = new TextDecoder('utf-8', { fatal: true });
const LOCAL = 0x04034b50, CENTRAL = 0x02014b50, END = 0x06054b50;
export const MAX_ZIP_BYTES = 512 * 1024 * 1024;
const MAX_JSON_BYTES = 80 * 1024 * 1024;
const photoName = (entry, photo) => 'photos/' + entry + '-' + photo + '.jpg';
const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let bit = 0; bit < 8; bit++) n = (n >>> 1) ^ ((n & 1) ? 0xedb88320 : 0);
  return n >>> 0;
});

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
  return (crc ^ 0xffffffff) >>> 0;
}

function header(length, signature) {
  const bytes = new Uint8Array(length);
  const view = new DataView(bytes.buffer);
  const short = (offset, value) => view.setUint16(offset, value, true);
  const int = (offset, value) => view.setUint32(offset, value, true);
  int(0, signature);
  return { bytes, short, int };
}

export function writeZip(entries) {
  let offset = 0, centralSize = 0;
  const parts = [], directory = [];
  if (entries.length >= 65535) throw Error('Too many files for one ZIP backup.');
  for (const [name, payload] of entries) {
    const label = encoder.encode(name);
    const crc = crc32(payload);
    const local = header(30, LOCAL), central = header(46, CENTRAL);
    local.short(4, 20); local.short(12, 33);
    local.int(14, crc); local.int(18, payload.length); local.int(22, payload.length);
    local.short(26, label.length);
    central.short(4, 20); central.short(6, 20); central.short(14, 33);
    central.int(16, crc); central.int(20, payload.length); central.int(24, payload.length);
    central.short(28, label.length); central.int(42, offset);
    parts.push(local.bytes, label, payload);
    directory.push(central.bytes, label);
    offset += 30 + label.length + payload.length;
    centralSize += 46 + label.length;
  }
  if (offset + centralSize + 22 > MAX_ZIP_BYTES) throw Error('This ZIP backup exceeds 512 MB.');
  const end = header(22, END);
  end.short(8, entries.length); end.short(10, entries.length);
  end.int(12, centralSize); end.int(16, offset);
  return new Blob([...parts, ...directory, end.bytes], { type: 'application/zip' });
}

function readZip(buffer) {
  const view = new DataView(buffer), bytes = new Uint8Array(buffer);
  const short = offset => view.getUint16(offset, true);
  const int = offset => view.getUint32(offset, true);
  const require = condition => { if (!condition) throw Error('Invalid or damaged Today Matter ZIP backup.'); };
  require(bytes.length >= 22 && bytes.length <= MAX_ZIP_BYTES);
  const end = bytes.length - 22;
  require(int(end) === END && int(end + 4) === 0 && short(end + 20) === 0);
  const directory = int(end + 16), count = short(end + 10), entries = new Map();
  require(directory <= end && directory + int(end + 12) === end && short(end + 8) === count);
  let offset = 0, central = directory;
  for (let index = 0; index < count; index++) {
    require(offset + 30 <= directory && int(offset) === LOCAL && central + 46 <= end && int(central) === CENTRAL);
    require(short(offset + 6) === 0 && short(offset + 8) === 0 && short(offset + 28) === 0);
    const size = int(offset + 18), labelLength = short(offset + 26), start = offset + 30 + labelLength;
    const next = start + size, nextCentral = central + 46 + labelLength;
    require(next <= directory && nextCentral <= end && int(offset + 22) === size);
    require(short(central + 8) === 0 && short(central + 10) === 0 && int(central + 16) === int(offset + 14) &&
      int(central + 20) === size && int(central + 24) === size && short(central + 28) === labelLength &&
      short(central + 30) === 0 && short(central + 32) === 0 && short(central + 34) === 0 && int(central + 42) === offset);
    const name = decoder.decode(bytes.subarray(offset + 30, start));
    require(name === decoder.decode(bytes.subarray(central + 46, nextCentral)));
    require(!entries.has(name) && (name === 'backup.json' ? size <= MAX_JSON_BYTES :
      /^photos\/\d+-\d+\.jpg$/.test(name) && size > 3 && size <= PHOTO_LIMIT));
    const data = bytes.subarray(start, next);
    require(crc32(data) === int(offset + 14));
    entries.set(name, data);
    offset = next;
    central = nextCentral;
  }
  require(offset === directory && central === end && entries.has('backup.json'));
  return entries;
}

export function makePhotoBackup(backup) {
  const entries = [];
  backup.data.journals.forEach((journal, entry) => {
    if (!journal.photos?.length) return;
    if (!validJournalPhotos(journal.photos)) throw Error('Invalid journal photo.');
    journal.photos = journal.photos.map((photo, index) => {
      const name = photoName(entry, index);
      entries.push([name, Uint8Array.from(atob(photo.slice(JPEG_PREFIX.length)), char => char.charCodeAt(0))]);
      return name;
    });
  });
  const manifest = encoder.encode(JSON.stringify(backup));
  if (manifest.length > MAX_JSON_BYTES) throw Error('Backup JSON exceeds 80 MB.');
  return writeZip([['backup.json', manifest], ...entries]);
}

function photoData(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return JPEG_PREFIX + btoa(binary);
}

export function inspectPhotoBackup(buffer, options) {
  const entries = readZip(buffer);
  const manifest = JSON.parse(decoder.decode(entries.get('backup.json')));
  entries.delete('backup.json');
  if (!['today-matter-backup', 'today-matter-app-backup'].includes(manifest?.format) ||
      !Array.isArray(manifest.data?.journals)) throw Error('Choose a Today Matter ZIP backup.');
  manifest.data.journals.forEach((journal, index) => {
    if (journal?.photos === undefined) return;
    if (!Array.isArray(journal.photos) || journal.photos.length > MAX_PHOTOS) throw Error('Invalid journal photos in ZIP.');
    journal.photos = journal.photos.map((name, photo) => {
      if (name !== photoName(index, photo) || !entries.has(name)) throw Error('Missing journal photo in ZIP.');
      const bytes = entries.get(name);
      entries.delete(name);
      if (bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255 || bytes.at(-2) !== 255 || bytes.at(-1) !== 217) {
        throw Error('Invalid JPEG in ZIP backup.');
      }
      return photoData(bytes);
    });
  });
  if (entries.size) throw Error('Unexpected photos in ZIP backup.');
  return inspectBackup(JSON.stringify(manifest), options);
}
