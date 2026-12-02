// Demo store: same interface as store-firebase.js, but saves to this browser only.
import { USERS, DEFAULT_SETTINGS, DEFAULT_DATES } from './defaults.js';

const KEY = 'btt-demo-v1';
const USER_KEY = 'btt-demo-user';

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
function merge(a, b) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = isObj(v) && isObj(a?.[k]) ? merge(a[k], v) : v;
  return out;
}
function daysAgo(n) {
  const d = new Date(); d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const person = (drinks, r) => ({
  present: true,
  drinks: drinks.map(([name, type]) => ({ name, type })),
  ratings: { coffee: r[0], food: r[1], vibe: r[2], price: r[3] },
});

function seed() {
  const now = Date.now();
  const db = {
    settings: structuredClone(DEFAULT_SETTINGS),
    cafes: {}, visits: {}, hopdays: {}, trips: {}, wishlist: {}, dates: {}, photos: {}, photoFull: {},
  };
  DEFAULT_DATES.forEach((d, i) => { db.dates['d' + i] = { ...d, createdAt: now + i }; });
  db.cafes.c1 = { name: 'Sample: Little Bean Café', address: 'Queen St W, Toronto', createdAt: now };
  db.cafes.c2 = { name: 'Sample: Matcha Corner', address: 'Kensington Market, Toronto', createdAt: now };
  db.cafes.c3 = { name: 'Sample: Oat & Ember', address: 'Ossington Ave, Toronto', createdAt: now };
  db.hopdays.h1 = { name: 'Sample hop day', date: daysAgo(9), createdAt: now };
  const v = (cafeId, date, hopId, g, s, extra = {}, t = 0) => ({
    cafeId, date, hopId, people: { gersh: g, simar: s }, tags: [], note: '',
    createdBy: 'gersh', createdAt: now - 100000 + t, ...extra,
  });
  db.visits.v1 = v('c1', daysAgo(80), null, person([['Iced latte', 'Coffee']], [4, 4, 5, 3]), person([['Matcha latte', 'Matcha']], [4, 3, 5, 3]), { tags: ['cozy', 'date spot'], note: 'Our first time here. Sat by the window.' }, 1);
  db.visits.v2 = v('c1', daysAgo(40), null, person([['Iced latte', 'Coffee']], [5, 4, 5, 4]), person([['Matcha latte', 'Matcha'], ['Croissant', 'Other']], [4, 5, 5, 4]), { tags: ['cozy'] }, 2);
  db.visits.v3 = v('c1', daysAgo(9), 'h1', person([['Iced latte', 'Coffee']], [5, 4, 4, 4]), person([['Chai latte', 'Tea']], [4, 4, 5, 4]), {}, 3);
  db.visits.v4 = v('c2', daysAgo(9), 'h1', person([['Hojicha latte', 'Tea']], [4, 0, 4, 3]), person([['Strawberry matcha', 'Matcha']], [5, 0, 4, 3]), { tags: ['matcha', 'cute interior'], note: 'Strawberry matcha was unreal.' }, 4);
  db.visits.v5 = v('c3', daysAgo(9), 'h1', person([['Cortado', 'Coffee']], [5, 3, 3, 3]), person([['Oat flat white', 'Coffee']], [4, 3, 3, 3]), { tags: ['strong coffee'] }, 5);
  db.wishlist.w1 = { name: 'Sample: Sunday Roasters', address: 'Leslieville, Toronto', notes: 'Try the cardamom bun', addedBy: 'simar', createdAt: now };
  return db;
}

export function createStore() {
  let db;
  try { db = JSON.parse(localStorage.getItem(KEY)); } catch { db = null; }
  if (!db) db = seed();
  db.trips = db.trips || {};
  let user = localStorage.getItem(USER_KEY);
  if (!USERS.includes(user)) user = null;
  let authCb = () => {};
  const subs = new Set();

  const list = (col) => Object.entries(db[col]).map(([id, v]) => ({ id, ...v }));
  const snapshot = () => ({
    settings: db.settings,
    cafes: list('cafes'), visits: list('visits'), hopdays: list('hopdays'), trips: list('trips'),
    wishlist: list('wishlist'), dates: list('dates'),
  });
  function emit() {
    try { localStorage.setItem(KEY, JSON.stringify(db)); }
    catch (e) { window.dispatchEvent(new CustomEvent('btt-error', { detail: 'Demo storage is full. Connect Firebase to save more photos.' })); }
    const s = snapshot();
    subs.forEach((cb) => cb(s));
  }
  function removePhotosWhere(field, value) {
    for (const [id, p] of Object.entries(db.photos)) {
      if (p[field] === value) { delete db.photos[id]; delete db.photoFull[id]; }
    }
  }

  return {
    demo: true,
    onAuth(cb) { authCb = cb; setTimeout(() => cb(user), 0); },
    async login(u) { user = u; localStorage.setItem(USER_KEY, u); authCb(user); },
    async logout() { user = null; localStorage.removeItem(USER_KEY); authCb(null); },
    async changePassword() { throw new Error('Password changes only work once Firebase is connected.'); },
    subscribe(cb) { subs.add(cb); setTimeout(() => cb(snapshot()), 0); return () => subs.delete(cb); },
    async add(col, obj) { const id = uid(); db[col][id] = obj; emit(); return id; },
    async set(col, id, obj, { merge: doMerge = true } = {}) {
      if (col === 'settings') db.settings = merge(db.settings, obj);
      else db[col][id] = doMerge ? merge(db[col][id] || {}, obj) : obj;
      emit();
    },
    async remove(col, id) {
      if (col === 'cafes') {
        for (const [vid, v] of Object.entries(db.visits)) if (v.cafeId === id) delete db.visits[vid];
        removePhotosWhere('cafeId', id);
      }
      if (col === 'visits') removePhotosWhere('visitId', id);
      delete db[col][id];
      emit();
    },
    async addPhoto({ full, ...meta }) {
      const id = uid(); db.photos[id] = meta; db.photoFull[id] = full; emit(); return id;
    },
    async listPhotos({ cafeId, visitId, tripId, limit = 30, cursor = 0 } = {}) {
      let arr = list('photos');
      if (cafeId) arr = arr.filter((p) => p.cafeId === cafeId);
      if (visitId) arr = arr.filter((p) => p.visitId === visitId);
      if (tripId) arr = arr.filter((p) => p.tripId === tripId);
      arr.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      if (cafeId || visitId || tripId) return { items: arr, cursor: null };
      const start = cursor || 0;
      return { items: arr.slice(start, start + limit), cursor: start + limit < arr.length ? start + limit : null };
    },
    async getPhotoFull(id) { return db.photoFull[id]; },
    async removePhoto(id) { delete db.photos[id]; delete db.photoFull[id]; emit(); },
  };
}
