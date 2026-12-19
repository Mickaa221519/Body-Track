// Stockage local (IndexedDB) + sauvegarde / restauration.

export const STORES = ['kv', 'sessions', 'meals', 'favMeals', 'days', 'weights', 'photos'];
const DB_NAME = 'appli-sport';
const VERSION = 1;

let dbp = null;
function open() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, VERSION);
    r.onupgradeneeded = () => {
      for (const s of STORES) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: 'id' });
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}

const done = req => new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });

async function tx(store, mode, fn) {
  const db = await open();
  const t = db.transaction(store, mode);
  const out = await done(fn(t.objectStore(store)));
  return out;
}

export const get = (s, id) => tx(s, 'readonly', o => o.get(id));
export const put = (s, v) => tx(s, 'readwrite', o => o.put(v));
export const del = (s, id) => tx(s, 'readwrite', o => o.delete(id));
export const all = s => tx(s, 'readonly', o => o.getAll());
export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

// Petites valeurs clé/valeur (profil, réglages, programmes, séance en cours)
export async function kvGet(id, fallback = null) {
  const r = await get('kv', id);
  return r ? r.value : fallback;
}
export const kvSet = (id, value) => put('kv', { id, value });

export async function persist() {
  try { if (navigator.storage?.persist) await navigator.storage.persist(); } catch { /* ignoré */ }
}

const blobToDataURL = b => new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(f.result); f.onerror = () => rej(f.error); f.readAsDataURL(b); });
function dataURLToBlob(u) {
  const [head, b64] = u.split(',');
  const mime = head.match(/data:([^;]+)/)?.[1] || 'image/jpeg';
  const bin = atob(b64);
  const a = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return new Blob([a], { type: mime });
}

export async function exportBackup() {
  const stores = {};
  for (const s of STORES) {
    const rows = await all(s);
    stores[s] = s === 'photos' ? await Promise.all(rows.map(async p => ({ ...p, blob: await blobToDataURL(p.blob) }))) : rows;
  }
  const json = JSON.stringify({ app: 'appli-sport', version: VERSION, exportedAt: new Date().toISOString(), stores });
  return new Blob([json], { type: 'application/json' });
}

export function validateBackup(o) {
  if (!o || typeof o !== 'object') return { ok: false, error: "Ce fichier n'est pas une sauvegarde." };
  if (o.app !== 'appli-sport') return { ok: false, error: "Ce fichier n'est pas une sauvegarde de cette appli." };
  if (typeof o.version !== 'number') return { ok: false, error: 'Sauvegarde incomplète.' };
  if (o.version > VERSION) return { ok: false, error: "Cette sauvegarde vient d'une version plus récente de l'appli." };
  if (!o.stores || typeof o.stores !== 'object') return { ok: false, error: 'Sauvegarde incomplète.' };
  for (const s of STORES) if (!Array.isArray(o.stores[s] ?? [])) return { ok: false, error: 'Sauvegarde abîmée.' };
  return { ok: true };
}

export async function importBackup(o) {
  const v = validateBackup(o);
  if (!v.ok) throw new Error(v.error);
  // Convertir les photos avant d'ouvrir la transaction (elle se fermerait pendant un await).
  const photos = (o.stores.photos || []).map(p => ({ ...p, blob: typeof p.blob === 'string' ? dataURLToBlob(p.blob) : p.blob }));
  const db = await open();
  await new Promise((res, rej) => {
    const t = db.transaction(STORES, 'readwrite');
    for (const s of STORES) {
      const os = t.objectStore(s);
      os.clear();
      for (const row of s === 'photos' ? photos : (o.stores[s] || [])) os.put(row);
    }
    t.oncomplete = res;
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error || new Error('Restauration annulée'));
  });
}
