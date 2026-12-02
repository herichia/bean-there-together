// Firebase store: login with username + password, data in Cloud Firestore (free Spark plan).
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut,
  updatePassword, reauthenticateWithCredential, EmailAuthProvider,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  getFirestore, collection, doc, onSnapshot, addDoc, setDoc, deleteDoc, getDoc, getDocs,
  query, where, orderBy, limit, startAfter,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { USERS, EMAIL_DOMAIN, DEFAULT_SETTINGS, DEFAULT_DATES } from './defaults.js';

const COLS = ['cafes', 'visits', 'hopdays', 'trips', 'wishlist', 'dates'];
const fail = (msg, err) => {
  console.error(msg, err);
  window.dispatchEvent(new CustomEvent('btt-error', { detail: msg }));
};

export function createStore(config) {
  const app = initializeApp(config);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const toUser = (u) => (u?.email ? u.email.split('@')[0].toLowerCase() : null);

  async function removePhotosWhere(field, value) {
    const qs = await getDocs(query(collection(db, 'photos'), where(field, '==', value)));
    await Promise.all(qs.docs.map((d) => Promise.all([
      deleteDoc(d.ref), deleteDoc(doc(db, 'photoFull', d.id)),
    ])));
  }

  return {
    demo: false,

    onAuth(cb) {
      onAuthStateChanged(auth, (u) => {
        const name = toUser(u);
        if (u && !USERS.includes(name)) { signOut(auth); cb(null); return; }
        cb(u ? name : null);
      });
    },
    async login(username, password) {
      await signInWithEmailAndPassword(auth, `${username}@${EMAIL_DOMAIN}`, password);
    },
    logout: () => signOut(auth),
    async changePassword(current, next) {
      const u = auth.currentUser;
      await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, current));
      await updatePassword(u, next);
    },

    subscribe(cb) {
      const state = { settings: null, cafes: null, visits: null, hopdays: null, trips: null, wishlist: null, dates: null };
      let seeded = false;
      const emit = () => { if (Object.values(state).every((v) => v !== null)) cb({ ...state }); };
      const unsubs = [];
      unsubs.push(onSnapshot(doc(db, 'settings', 'main'), (snap) => {
        if (!snap.exists()) {
          if (!seeded) {
            seeded = true;
            setDoc(doc(db, 'settings', 'main'), DEFAULT_SETTINGS)
              .then(() => Promise.all(DEFAULT_DATES.map((d, i) => addDoc(collection(db, 'dates'), { ...d, createdAt: Date.now() + i }))))
              .catch((e) => fail('Could not set up the site. Check the Firestore rules.', e));
          }
          return;
        }
        state.settings = { ...DEFAULT_SETTINGS, ...snap.data() };
        emit();
      }, (e) => fail('No access to the data. Check the Firestore rules and usernames.', e)));
      COLS.forEach((c) => unsubs.push(onSnapshot(collection(db, c), (qs) => {
        state[c] = qs.docs.map((d) => ({ id: d.id, ...d.data() }));
        emit();
      }, (e) => fail('No access to the data. Check the Firestore rules and usernames.', e))));
      return () => unsubs.forEach((f) => f());
    },

    async add(col, obj) { const ref = await addDoc(collection(db, col), obj); return ref.id; },
    async set(col, id, obj, { merge = true } = {}) { await setDoc(doc(db, col, id), obj, { merge }); },
    async remove(col, id) {
      if (col === 'cafes') {
        const qs = await getDocs(query(collection(db, 'visits'), where('cafeId', '==', id)));
        await Promise.all(qs.docs.map((d) => deleteDoc(d.ref)));
        await removePhotosWhere('cafeId', id);
      }
      if (col === 'visits') await removePhotosWhere('visitId', id);
      await deleteDoc(doc(db, col, id));
    },

    async addPhoto({ full, ...meta }) {
      const ref = await addDoc(collection(db, 'photos'), meta);
      await setDoc(doc(db, 'photoFull', ref.id), { data: full });
      return ref.id;
    },
    async listPhotos({ cafeId, visitId, tripId, limit: n = 30, cursor = null } = {}) {
      const col = collection(db, 'photos');
      if (cafeId || visitId || tripId) {
        const field = cafeId ? 'cafeId' : visitId ? 'visitId' : 'tripId';
        const qs = await getDocs(query(col, where(field, '==', cafeId || visitId || tripId)));
        const items = qs.docs.map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        return { items, cursor: null };
      }
      const q = cursor
        ? query(col, orderBy('createdAt', 'desc'), startAfter(cursor), limit(n))
        : query(col, orderBy('createdAt', 'desc'), limit(n));
      const qs = await getDocs(q);
      return {
        items: qs.docs.map((d) => ({ id: d.id, ...d.data() })),
        cursor: qs.docs.length === n ? qs.docs[qs.docs.length - 1] : null,
      };
    },
    async getPhotoFull(id) {
      const snap = await getDoc(doc(db, 'photoFull', id));
      return snap.exists() ? snap.data().data : null;
    },
    async removePhoto(id) {
      await Promise.all([deleteDoc(doc(db, 'photos', id)), deleteDoc(doc(db, 'photoFull', id))]);
    },
  };
}
