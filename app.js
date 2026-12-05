import { firebaseConfig } from './firebase-config.js';
import {
  USERS, CATEGORIES, DRINK_TYPES, SUGGESTED_TAGS, ACCENTS, THEMES, FONTS, CORNERS, DEFAULT_SETTINGS,
} from './defaults.js';

const DEMO = !firebaseConfig || !firebaseConfig.apiKey || /PASTE/i.test(firebaseConfig.apiKey);
const store = DEMO
  ? (await import('./store-demo.js')).createStore()
  : (await import('./store-firebase.js')).createStore(firebaseConfig);

const S = {
  user: null, data: null, loadError: '', lastRoute: '',
  pending: [], removed: new Set(), gallery: null, photoMeta: new Map(),
  existing: [], focusChanges: new Map(), coverPick: null,
};
const FORM_ROUTES = new Set(['log', 'settings']);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/* ---------------- helpers ---------------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const uid = () => Math.random().toString(36).slice(2, 10);
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const isoOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayISO = () => isoOf(new Date());
const parseISO = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const daysBetween = (a, b) => Math.round((b - a) / 86400000);
const fmtDate = (s) => (s ? parseISO(s).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' }) : '');
const fmtMD = (d) => d.toLocaleDateString('en-CA', { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric' });
const ordinal = (n) => { const s = ['th', 'st', 'nd', 'rd']; const v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
const splitTags = (s) => String(s || '').split(',').map((t) => t.trim().toLowerCase()).filter(Boolean);
const focusPos = (f) => (f ? `${f.x}% ${f.y}%` : '50% 50%');
const fmtShort = (s) => (s ? parseISO(s).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' }) : '');
const byDateDesc = (a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || 0) - (a.createdAt || 0);

const nameOf = (u) => S.data?.settings?.names?.[u] || cap(u || '');
const cafeById = (id) => S.data.cafes.find((c) => c.id === id);
const tripById = (id) => (id ? S.data.trips.find((t) => t.id === id) : null);
const tripVisits = (id) => S.data.visits.filter((v) => v.tripId === id);
function tripRange(t) {
  if (!t.start) return '';
  if (!t.end || t.end === t.start) return fmtDate(t.start);
  return `${fmtShort(t.start)} – ${fmtDate(t.end)}`;
}
function avatar(u, size = '') {
  const src = S.data?.settings?.avatars?.[u];
  return src
    ? `<img class="avatar ${size}" src="${src}" alt="${esc(nameOf(u))}">`
    : `<span class="avatar ${size} initial u-${USERS.indexOf(u)}">${esc(nameOf(u)[0] || '?')}</span>`;
}

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove('show'), 2800);
}
window.addEventListener('btt-error', (e) => {
  toast(e.detail || 'Something went wrong');
  if (!S.data) { S.loadError = e.detail; render(); }
});

function friendlyError(err) {
  const code = err?.code || '';
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found') || code.includes('invalid-login')) return 'Wrong username or password.';
  if (code.includes('too-many-requests')) return 'Too many tries. Wait a minute and try again.';
  if (code.includes('weak-password')) return 'Use at least 6 characters.';
  if (code.includes('requires-recent-login')) return 'Please sign out and in again, then retry.';
  if (code.includes('network')) return 'No internet connection.';
  if (code.includes('permission-denied')) return 'No permission. Check the Firestore rules.';
  return err?.message || 'Something went wrong.';
}

/* ---------------- icons ---------------- */
const I = {
  cup: '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><path d="M4 9h12v4.5A5.5 5.5 0 0 1 10.5 19h-1A5.5 5.5 0 0 1 4 13.5z"/><path d="M16 10.5h1.25a2.75 2.75 0 0 1 0 5.5H15.5"/><path d="M3 21.5h14"/></svg>',
  home: '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><path d="M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z"/></svg>',
  plus: '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  photo: '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="M21 16l-5-5-8 8"/></svg>',
  cal: '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  heart: '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>',
  route: '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="6" r="2.2"/><path d="M8.2 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.8"/></svg>',
  gear: '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/></svg>',
  dots: '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>',
  trip: '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><rect x="3.5" y="7.5" width="17" height="12.5" rx="2"/><path d="M9 7.5V5.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3.5 12.5h17"/></svg>',
  pin: '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/></svg>',
};
const steamCup = (cls = '') => `<svg viewBox="0 0 120 120" class="steam-cup ${cls}" aria-hidden="true">
  <path class="steam s1" d="M48 38c-6-8 6-12 0-22"/><path class="steam s2" d="M62 38c-6-8 6-12 0-22"/><path class="steam s3" d="M76 38c-6-8 6-12 0-22"/>
  <path class="cup-body" d="M28 48h66v22a30 30 0 0 1-30 30h-6a30 30 0 0 1-30-30z"/>
  <path class="cup-handle" d="M94 54h6a11 11 0 0 1 0 22h-8"/>
  <path class="saucer" d="M18 106h86"/>
  <path class="cup-heart" d="M61 82s-11-6.5-11-14a6 6 0 0 1 11-3.3A6 6 0 0 1 72 68c0 7.5-11 14-11 14z"/></svg>`;

const NAV = [
  ['home', 'Home', I.home], ['cafes', 'Cafés', I.cup], ['log', 'Log a visit', I.plus],
  ['gallery', 'Gallery', I.photo], ['hops', 'Hop days', I.route], ['trips', 'Trips', I.trip], ['wishlist', 'Wishlist', I.heart],
  ['dates', 'Dates', I.cal], ['settings', 'Settings', I.gear],
];

/* ---------------- stats ---------------- */
const present = (v, u) => !!v.people?.[u]?.present;
const drinksOf = (v, u) => (present(v, u) ? (v.people[u].drinks || []).filter((d) => d.name) : []);
const together = (v) => USERS.every((u) => present(v, u));
function personScore(v, u) {
  if (!present(v, u)) return null;
  const vals = Object.values(v.people[u].ratings || {}).filter((x) => x > 0);
  return vals.length ? avg(vals) : null;
}
function visitScore(v) {
  const s = USERS.map((u) => personScore(v, u)).filter((x) => x != null);
  return s.length ? avg(s) : null;
}
const visitsFor = (cafeId) => S.data.visits.filter((v) => v.cafeId === cafeId).sort(byDateDesc);
function levelFor(n) {
  if (n >= 25) return { key: 'spot', label: 'Our Spot', icon: '' };
  if (n >= 10) return { key: 'regular', label: 'Regular', icon: '' };
  if (n >= 3) return { key: 'returning', label: 'Returning', icon: '' };
  return { key: 'new', label: 'New', icon: '' };
}
function cafeStats(cafeId) {
  const vs = visitsFor(cafeId);
  const tog = vs.filter(together).length;
  const scores = {};
  USERS.forEach((u) => {
    const s = vs.map((v) => personScore(v, u)).filter((x) => x != null);
    scores[u] = s.length ? avg(s) : null;
  });
  const all = vs.flatMap((v) => USERS.map((u) => personScore(v, u))).filter((x) => x != null);
  const cat = {};
  CATEGORIES.forEach(([k]) => {
    const vals = vs.flatMap((v) => USERS.map((u) => (present(v, u) ? v.people[u].ratings?.[k] : 0))).filter((x) => x > 0);
    cat[k] = vals.length ? avg(vals) : null;
  });
  return {
    visits: vs, count: vs.length, together: tog, scores, cat,
    avg: all.length ? avg(all) : null,
    first: vs.length ? vs[vs.length - 1].date : null, last: vs[0]?.date || null,
    level: levelFor(tog),
  };
}
const cafeTags = (id) => [...new Set(visitsFor(id).flatMap((v) => v.tags || []))].sort();
function trendFor(visits) {
  const sc = [...visits].reverse().map(visitScore).filter((x) => x != null);
  if (sc.length < 4) return null;
  const diff = avg(sc.slice(-2)) - avg(sc.slice(0, -2));
  if (diff > 0.4) return { cls: 'up', text: '↗ Getting better lately' };
  if (diff < -0.4) return { cls: 'down', text: '↘ Dipping a little lately' };
  return { cls: 'flat', text: '→ Steady as ever' };
}
function usualOrder(visits, u) {
  const counts = new Map();
  for (const v of visits) {
    for (const d of drinksOf(v, u)) {
      const k = d.name.trim().toLowerCase();
      const e = counts.get(k) || { name: d.name.trim(), n: 0 };
      e.n += 1;
      counts.set(k, e);
    }
  }
  let best = null;
  for (const e of counts.values()) if (!best || e.n > best.n) best = e;
  return best;
}
function hopRecord() {
  let best = null;
  for (const h of S.data.hopdays) {
    const n = S.data.visits.filter((v) => v.hopId === h.id).length;
    if (n >= 2 && (!best || n > best.n)) best = { n, hop: h };
  }
  return best;
}
function ourSpot() {
  let best = null;
  for (const c of S.data.cafes) {
    const s = cafeStats(c.id);
    if (s.together >= 1 && (!best || s.together > best.s.together)) best = { c, s };
  }
  return best;
}
function dateInfo(x) {
  const today = startOfToday();
  let next = null;
  if (x.repeats) {
    next = new Date(today.getFullYear(), x.month - 1, x.day);
    if (next < today) next.setFullYear(next.getFullYear() + 1);
  } else if (x.year) {
    const d = new Date(x.year, x.month - 1, x.day);
    if (d >= today) next = d;
  }
  let label = x.title;
  if (next && x.repeats && x.year && next.getFullYear() > x.year) {
    const n = next.getFullYear() - x.year;
    label = /anniversary/i.test(x.title) ? `Our ${ordinal(n)} anniversary` : `${x.title} (${ordinal(n)})`;
  }
  return { ...x, next, days: next ? daysBetween(today, next) : null, label };
}
function upcomingDates() {
  return S.data.dates.map(dateInfo).sort((a, b) => {
    if (a.next && b.next) return a.days - b.days;
    if (a.next) return -1;
    if (b.next) return 1;
    return (b.year || 0) - (a.year || 0) || b.month - a.month || b.day - a.day;
  });
}
const countdownText = (n) => (n === 0 ? 'Today! 🎉' : n === 1 ? 'Tomorrow' : `in ${n} days`);
function agoText(iso) {
  const d = daysBetween(parseISO(iso), startOfToday());
  const m = Math.floor(d / 30);
  return m >= 2 ? `${m} months` : `${d} days`;
}

/* ---------------- small views ---------------- */
function cups(score, cls = '') {
  if (score == null) return `<span class="cups-show none ${cls}">not rated</span>`;
  const full = Math.round(score);
  return `<span class="cups-show ${cls}" title="${score.toFixed(1)} of 5">${[1, 2, 3, 4, 5]
    .map((i) => `<span class="c ${i <= full ? 'on' : ''}">${I.cup}</span>`).join('')}<b>${score.toFixed(1)}</b></span>`;
}
function cupInput(u, cat, label, value = 0) {
  return `<div class="rate"><span>${label}</span><div class="cups" data-user="${u}" data-cat="${cat}" data-value="${value}">${[1, 2, 3, 4, 5]
    .map((i) => `<button type="button" class="c ${i <= value ? 'on' : ''}" data-action="cup" data-v="${i}" aria-label="${label} ${i} of 5">${I.cup}</button>`).join('')}</div></div>`;
}
const emptyState = (msg, extra = '') => `<div class="empty card">${steamCup('small')}<p class="hand big">${esc(msg)}</p>${extra}</div>`;
const cover = (c) => (c.coverThumb
  ? `<div class="cover"><img src="${c.coverThumb}" alt="" loading="lazy" style="object-position:${focusPos(c.coverFocus)}"></div>`
  : `<div class="cover ph">${I.cup}</div>`);
const stat = (value, label) => `<div class="stat card"><b>${esc(String(value))}</b><span>${label}</span></div>`;
const badge = (lvl) => `<span class="badge lvl-${lvl.key}">${lvl.label}</span>`;

function cafeCard(c, s) {
  return `<a class="cafe-card card" href="#/cafe/${c.id}" data-name="${esc(c.name.toLowerCase())}">${cover(c)}
    <div class="cc-body"><div class="cc-top"><h3>${esc(c.name)}</h3>${badge(s.level)}</div>
    <p class="muted small">${s.count} visit${s.count === 1 ? '' : 's'}${s.last ? ` · last ${fmtDate(s.last)}` : ''}</p>
    ${cups(s.avg, 'sm')}</div></a>`;
}
function visitRow(v) {
  const c = cafeById(v.cafeId);
  const who = USERS.filter((u) => present(v, u))
    .map((u) => `${esc(nameOf(u))}: ${esc(drinksOf(v, u).map((d) => d.name).join(', ') || '—')}`).join(' · ');
  return `<a class="row card" href="#/cafe/${v.cafeId}"><div class="row-main"><b>${esc(c?.name || 'Café')}</b>
    <span class="muted small">${fmtDate(v.date)}${v.hopId ? ' · hop day' : ''}${tripById(v.tripId) ? ` · ${esc(tripById(v.tripId).name)}` : ''}</span>
    <span class="drinks-line">${who}</span></div>${cups(visitScore(v), 'sm')}</a>`;
}
function polaroid(p, i) {
  S.photoMeta.set(p.id, p);
  const c = cafeById(p.cafeId);
  const tilt = (((i * 37) % 7) - 3) * 0.7;
  return `<figure class="polaroid" style="--tilt:${tilt}deg" data-action="photo-open" data-id="${p.id}" tabindex="0">
    <img src="${p.thumb}" alt="${esc(p.caption || c?.name || 'Photo')}" loading="lazy" style="object-position:${focusPos(p.focus)}">
    <figcaption>${esc(p.caption || c?.name || '')}</figcaption></figure>`;
}
function photoTile(p) {
  S.photoMeta.set(p.id, p);
  const c = cafeById(p.cafeId);
  const t = tripById(p.tripId);
  const label = p.caption || c?.name || t?.name || '';
  return `<figure class="tile" data-action="photo-open" data-id="${p.id}" tabindex="0">
    <img src="${p.thumb}" alt="${esc(label || 'Photo')}" loading="lazy">
    ${label ? `<figcaption>${esc(label)}</figcaption>` : ''}</figure>`;
}

/* ---------------- pages ---------------- */
function pageHome() {
  const d = S.data; const s = d.settings; const today = startOfToday();
  const daysTog = s.togetherSince ? daysBetween(parseISO(s.togetherSince), today) : null;
  const next = upcomingDates().find((x) => x.next);
  const month = todayISO().slice(0, 7);
  const countFor = (u) => ({
    total: d.visits.reduce((n, v) => n + drinksOf(v, u).length, 0),
    month: d.visits.filter((v) => (v.date || '').startsWith(month)).reduce((n, v) => n + drinksOf(v, u).length, 0),
  });
  const togV = d.visits.filter(together);
  const togCafes = new Set(togV.map((v) => v.cafeId)).size;
  const rec = hopRecord();
  const spot = ourSpot();
  const whiles = d.cafes.map((c) => ({ c, s: cafeStats(c.id) }))
    .filter((x) => x.s.count >= 3 && x.s.last && daysBetween(parseISO(x.s.last), today) >= 60)
    .sort((a, b) => a.s.last.localeCompare(b.s.last)).slice(0, 2);
  const latest = [...d.visits].sort(byDateDesc).slice(0, 5);

  return `
  <section class="hero card">
    <div class="hero-art">${steamCup()}</div>
    <div class="hero-text">
      <p class="muted">Hi ${esc(nameOf(S.user))}</p>
      ${daysTog != null && daysTog >= 0
    ? `<h1><span class="num">${daysTog.toLocaleString()}</span> days together</h1><p class="muted">since ${fmtDate(s.togetherSince)}</p>`
    : '<h1>Welcome to our café diary</h1>'}
      <a class="btn primary" href="#/log">${I.plus} Log a visit</a>
    </div>
  </section>
  <div class="grid2">
    ${next ? `<a class="card next-date" href="#/dates"><p class="eyebrow">${I.cal} Coming up</p><h3>${esc(next.label)}</h3>
      <p class="countdown">${countdownText(next.days)}</p><p class="muted small">${fmtMD(next.next)}</p></a>` : ''}
    <section class="card counts"><p class="eyebrow">${I.cup} Drink count</p>
      <div class="count-row">
        ${USERS.map((u) => { const c = countFor(u); return `<div class="count">${avatar(u)}<b>${c.total}</b><span>${esc(nameOf(u))}</span><small>${c.month} this month</small></div>`; }).join('')}
        <div class="count together"><span class="avatar initial heart">♡</span><b>${togCafes}</b><span>cafés together</span><small>${togV.length} visits together</small></div>
      </div>
      ${rec ? `<p class="record">Record: <b>${rec.n} cafés</b> in one day · <a href="#/hops">${esc(rec.hop.name)}</a></p>` : ''}
    </section>
  </div>
  ${spot ? `<a class="card spot" href="#/cafe/${spot.c.id}">${cover(spot.c)}<div><p class="eyebrow">Our spot</p><h3>${esc(spot.c.name)}</h3>
    <p class="muted">${spot.s.together} visit${spot.s.together === 1 ? '' : 's'} together · ${spot.s.level.label}</p></div></a>` : ''}
  ${whiles.map((x) => `<a class="card nudge" href="#/cafe/${x.c.id}"><span>You haven't been to <b>${esc(x.c.name)}</b> in ${agoText(x.s.last)}.</span></a>`).join('')}
  <section class="block">
    <div class="section-head"><h2>Latest visits</h2>${latest.length ? '<a href="#/cafes" class="link">All cafés →</a>' : ''}</div>
    ${latest.length ? `<div class="list">${latest.map(visitRow).join('')}</div>`
    : emptyState('No cafés yet. Where to first?', '<a class="btn primary" href="#/log">Log your first visit</a>')}
  </section>`;
}

function pageCafes(r) {
  const sort = r.params.get('sort') || 'visits';
  const tag = r.params.get('tag') || '';
  let list = S.data.cafes.map((c) => ({ c, s: cafeStats(c.id), tags: cafeTags(c.id) }));
  const allTags = [...new Set(list.flatMap((x) => x.tags))].sort();
  if (tag) list = list.filter((x) => x.tags.includes(tag));
  const sorters = {
    visits: (a, b) => b.s.count - a.s.count || a.c.name.localeCompare(b.c.name),
    rating: (a, b) => (b.s.avg ?? -1) - (a.s.avg ?? -1),
    recent: (a, b) => (b.s.last || '').localeCompare(a.s.last || ''),
    name: (a, b) => a.c.name.localeCompare(b.c.name),
  };
  list.sort(sorters[sort] || sorters.visits);
  const link = (k, v) => { const p = new URLSearchParams(r.params); if (v) p.set(k, v); else p.delete(k); const q = p.toString(); return `#/cafes${q ? '?' + q : ''}`; };
  return `<div class="page-head"><h1>Our cafés</h1><a class="btn primary" href="#/log">${I.plus} Log a visit</a></div>
  ${S.data.cafes.length ? `<div class="toolbar"><input type="search" placeholder="Search cafés…" data-filter=".cafe-card" aria-label="Search cafés">
    <select data-nav aria-label="Sort">${[['visits', 'Most visited'], ['rating', 'Highest rated'], ['recent', 'Most recent'], ['name', 'A–Z']]
    .map(([k, l]) => `<option value="${link('sort', k)}" ${sort === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>` : ''}
  ${allTags.length ? `<div class="chips">${['', ...allTags].map((t) => `<a class="chip ${tag === t ? 'on' : ''}" href="${link('tag', t)}">${t ? esc(t) : 'All'}</a>`).join('')}</div>` : ''}
  ${list.length ? `<div class="cafe-grid">${list.map(({ c, s }) => cafeCard(c, s)).join('')}</div>`
    : emptyState(S.data.cafes.length ? 'No cafés with that tag.' : 'No cafés yet. Where to first?', '<a class="btn primary" href="#/log">Log a visit</a>')}`;
}

function visitCard(v) {
  const hop = v.hopId ? S.data.hopdays.find((h) => h.id === v.hopId) : null;
  const solo = !together(v) ? USERS.find((u) => present(v, u)) : null;
  return `<article class="visit card">
    <div class="visit-head"><div class="visit-meta"><b>${fmtDate(v.date)}</b>
      ${hop ? `<a class="chip sm" href="#/hops">${I.route} ${esc(hop.name)}</a>` : ''}
      ${tripById(v.tripId) ? `<a class="chip sm" href="#/trip/${v.tripId}">${I.trip} ${esc(tripById(v.tripId).name)}</a>` : ''}
      ${solo ? `<span class="chip sm">${esc(nameOf(solo))} solo</span>` : ''}</div>
      <a class="link small" href="#/log?visit=${v.id}">Edit</a></div>
    <div class="visit-people">${USERS.filter((u) => present(v, u)).map((u) => `<div class="vp">${avatar(u, 'sm')}<div>
      <span class="drinks-line">${esc(drinksOf(v, u).map((d) => d.name).join(', ') || 'No drink logged')}</span>${cups(personScore(v, u), 'xs')}</div></div>`).join('')}</div>
    ${v.note ? `<p class="note hand">${esc(v.note)}</p>` : ''}
    ${(v.tags || []).length ? `<div class="chips">${v.tags.map((t) => `<span class="chip sm">${esc(t)}</span>`).join('')}</div>` : ''}
    <div class="visit-photos" data-visit="${v.id}"></div></article>`;
}

function pageCafe(r) {
  const c = cafeById(r.id);
  if (!c) return emptyState('That café was not found.', '<a class="btn" href="#/cafes">Back to cafés</a>');
  const s = cafeStats(c.id);
  const tags = cafeTags(c.id);
  const trend = trendFor(s.visits);
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${c.name} ${c.address || ''}`.replace(/^Sample:\s*/, ''))}`;
  const drinksAt = (u) => s.visits.reduce((n, v) => n + drinksOf(v, u).length, 0);
  return `<a class="back link" href="#/cafes">← All cafés</a>
  <section class="cafe-hero card">${cover(c)}<div class="ch-body">
    ${badge(s.level)}
    <h1>${esc(c.name)}</h1>
    <a class="muted link map" href="${mapUrl}" target="_blank" rel="noopener">${I.pin} ${esc(c.address || 'Find on map')}</a>
    ${tags.length ? `<div class="chips">${tags.map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</div>` : ''}
    <div class="actions"><a class="btn primary" href="#/log?cafe=${c.id}">${I.plus} Visit</a>
      <button class="btn ghost" data-action="cafe-edit" data-id="${c.id}">Edit café</button></div>
  </div></section>
  <div class="stat-grid">
    ${stat(s.together, 'visits together')}
    ${USERS.map((u) => stat(drinksAt(u), `${esc(nameOf(u))}'s drinks`)).join('')}
    ${stat(s.first ? fmtDate(s.first) : '—', 'first visit')}
    ${stat(s.last ? fmtDate(s.last) : '—', 'last visit')}
  </div>
  <div class="grid2">
    <section class="card"><h3>Ratings</h3>
      ${USERS.map((u) => `<div class="rating-line">${avatar(u, 'sm')}<span>${esc(nameOf(u))}</span>${cups(s.scores[u], 'sm')}</div>`).join('')}
      <div class="rating-line total"><span class="avatar sm initial heart">♡</span><span>Together</span>${cups(s.avg, 'sm')}</div>
      <div class="cat-grid">${CATEGORIES.map(([k, l]) => `<div><span class="muted small">${l}</span>${cups(s.cat[k], 'xs')}</div>`).join('')}</div>
      ${trend ? `<p class="trend ${trend.cls}">${trend.text}</p>` : ''}
    </section>
    <section class="card"><h3>Usual orders</h3>
      ${USERS.map((u) => { const o = usualOrder(s.visits, u); return `<div class="rating-line">${avatar(u, 'sm')}<span>${o
    ? `${esc(nameOf(u))} ${o.n > 1 ? 'usually gets' : 'got'} <b>${esc(o.name)}</b>${o.n > 1 ? ` <span class="muted small">(${o.n}×)</span>` : ''}`
    : `<span class="muted">${esc(nameOf(u))}: nothing logged yet</span>`}</span></div>`; }).join('')}
    </section>
  </div>
  <section class="block"><div class="section-head"><h2>Our visits here</h2></div>
    ${s.visits.length ? `<div class="timeline">${s.visits.map(visitCard).join('')}</div>` : emptyState('No visits logged here yet.')}
  </section>`;
}

function drinkRow(d = { name: '', type: 'Coffee' }) {
  return `<div class="drink"><input name="drink" placeholder="e.g. Iced latte" value="${esc(d.name)}" aria-label="Drink">
    <select name="type" aria-label="Drink type">${DRINK_TYPES.map((t) => `<option ${d.type === t ? 'selected' : ''}>${t}</option>`).join('')}</select>
    <button type="button" class="icon-btn" data-action="remove-drink" aria-label="Remove drink">×</button></div>`;
}

function pageLog(r) {
  const d = S.data;
  const editId = r.params.get('visit');
  const v = editId ? d.visits.find((x) => x.id === editId) : null;
  if (editId && !v) return emptyState('That visit was not found.', '<a class="btn" href="#/cafes">Back to cafés</a>');
  const wish = r.params.get('wish') ? d.wishlist.find((w) => w.id === r.params.get('wish')) : null;
  const cafeId = v?.cafeId || r.params.get('cafe') || '';
  const cafes = [...d.cafes].sort((a, b) => a.name.localeCompare(b.name));
  const newCafe = !cafeId && (wish || !cafes.length);
  const hops = [...d.hopdays].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 20);
  const trips = [...d.trips].sort((a, b) => (b.start || '').localeCompare(a.start || ''));
  const today = todayISO();
  const tripId = v ? (v.tripId || '') : (r.params.get('trip')
    || trips.find((t) => t.start && t.start <= today && (t.end || t.start) >= today)?.id || '');
  const presetTrip = tripById(tripId);
  const defDate = v?.date || (presetTrip && !(presetTrip.start <= today && (presetTrip.end || presetTrip.start) >= today) ? presetTrip.start : today);
  const blank = { present: true, drinks: [], ratings: {} };
  const people = v?.people || { [USERS[0]]: blank, [USERS[1]]: blank };
  const knownTags = [...new Set([...SUGGESTED_TAGS, ...d.visits.flatMap((x) => x.tags || [])])];
  const curTags = v?.tags || [];

  return `<a class="back link" href="${v ? `#/cafe/${v.cafeId}` : '#/home'}">← Back</a>
  <form class="card form log-form" data-form="log" data-edit="${v?.id || ''}" data-wish="${wish?.id || ''}">
    <h1>${v ? 'Edit visit' : 'Log a visit'}</h1>
    <div class="row2">
      <label>Café
        <select name="cafeId" ${v ? 'disabled' : ''}>
          ${!cafeId && cafes.length && !wish ? '<option value="" selected disabled>Choose a café…</option>' : ''}
          ${cafes.map((c) => `<option value="${c.id}" ${c.id === cafeId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
          <option value="__new" ${newCafe ? 'selected' : ''}>+ New café</option>
        </select></label>
      <label>Date<input type="date" name="date" value="${esc(defDate)}" max="${todayISO()}" required></label>
    </div>
    <div class="row2 newcafe" ${newCafe ? '' : 'hidden'}>
      <label>Café name<input name="cafeName" value="${esc(wish?.name || '')}" placeholder="e.g. Little Bean Café"></label>
      <label>Address or area<input name="cafeAddress" value="${esc(wish?.address || '')}" placeholder="Optional"></label>
    </div>
    <div class="row2">
      <label>Hop day
        <select name="hopId"><option value="">Not a hop day</option>
          ${hops.map((h) => `<option value="${h.id}" ${v?.hopId === h.id ? 'selected' : ''}>${esc(h.name)} · ${fmtDate(h.date)}</option>`).join('')}
          <option value="__new">+ New hop day</option></select></label>
      <label>Trip
        <select name="tripId"><option value="">Not part of a trip</option>
          ${trips.map((t) => `<option value="${t.id}" ${tripId === t.id ? 'selected' : ''}>${esc(t.name)} · ${tripRange(t)}</option>`).join('')}
          <option value="__new">+ New trip</option></select></label>
    </div>
    <label class="newhop" hidden>Hop day name<input name="hopName" placeholder="e.g. Saturday in Kensington"></label>
    <div class="newtrip" hidden>
      <div class="row3"><label>Trip name<input name="tripName" placeholder="e.g. Montreal weekend"></label>
      <label>From<input type="date" name="tripStart"></label><label>To<input type="date" name="tripEnd"></label></div>
    </div>
    <fieldset class="who"><legend>Who was there?</legend>
      ${USERS.map((u) => `<label class="check pill">${avatar(u, 'sm')}<input type="checkbox" name="present_${u}" ${people[u]?.present !== false ? 'checked' : ''}> ${esc(nameOf(u))}</label>`).join('')}
    </fieldset>
    <div class="people">
      ${USERS.map((u) => { const p = people[u] || blank; return `<section class="person" data-user="${u}" ${p.present === false ? 'hidden' : ''}>
        <h3>${avatar(u, 'sm')} ${esc(nameOf(u))}</h3>
        <p class="label">Drinks</p>
        <div class="drinks">${((p.drinks || []).length ? p.drinks : [{ name: '', type: 'Coffee' }]).map(drinkRow).join('')}</div>
        <button type="button" class="link small" data-action="add-drink">+ Add another drink</button>
        <p class="label">Ratings <span class="muted small">(tap a cup again to clear)</span></p>
        ${CATEGORIES.map(([k, l]) => cupInput(u, k, l, p.ratings?.[k] || 0)).join('')}
      </section>`; }).join('')}
    </div>
    <label>Tags <span class="muted small">(comma separated)</span><input name="tags" value="${esc(curTags.join(', '))}" placeholder="cozy, date spot"></label>
    <div class="chips">${knownTags.map((t) => `<button type="button" class="chip sm ${curTags.includes(t) ? 'on' : ''}" data-action="tag-suggest" data-tag="${esc(t)}">${esc(t)}</button>`).join('')}</div>
    <label>Note<textarea name="note" rows="3" placeholder="What made this visit special?">${esc(v?.note || '')}</textarea></label>
    <div class="photos-field">
      <p class="label">Photos</p>
      <p class="muted small focus-hint">Tap each photo on the coffee to keep it in frame. Tap “Cover” to use it as the café's cover.</p>
      <div class="thumbs" id="existing"></div>
      <div class="thumbs" id="pending"></div>
      <p class="muted small" id="photo-status"></p>
      <label class="btn ghost">${I.photo} Add photos<input type="file" accept="image/*" multiple data-photos hidden></label>
    </div>
    <div class="actions spread">
      ${v ? `<button type="button" class="btn danger ghost" data-action="visit-delete" data-id="${v.id}">Delete visit</button>` : '<span></span>'}
      <button class="btn primary">${v ? 'Save changes' : 'Save visit'}</button>
    </div>
  </form>`;
}

function pageHops() {
  const hops = S.data.hopdays
    .map((h) => ({ h, vs: S.data.visits.filter((v) => v.hopId === h.id).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)) }))
    .filter((x) => x.vs.length).sort((a, b) => b.h.date.localeCompare(a.h.date));
  const rec = hopRecord();
  return `<div class="page-head"><h1>Hop days</h1><a class="btn primary" href="#/log">${I.plus} Log a visit</a></div>
  <p class="muted lead">Days we visited more than one café. Pick a hop day when you log each visit.</p>
  ${rec ? `<p class="record card">Record: <b>${rec.n} cafés</b> in one day</p>` : ''}
  ${hops.length ? hops.map(({ h, vs }) => `<article class="card hop">
    <div class="visit-head"><div><h3>${esc(h.name)}</h3><span class="muted small">${fmtDate(h.date)}</span></div>
      ${vs.length >= 2 ? `<span class="badge lvl-regular">${vs.length}-café day!</span>` : ''}</div>
    <div class="route">${vs.map((v, i) => `${i ? '<span class="arrow">→</span>' : ''}<a class="stop" href="#/cafe/${v.cafeId}">${I.cup}<span>${esc(cafeById(v.cafeId)?.name || 'Café')}</span></a>`).join('')}</div>
  </article>`).join('')
    : emptyState('No hop days yet. Next time you visit a few cafés in one day, add them to a hop day.')}`;
}

function pageWishlist() {
  const items = [...S.data.wishlist].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  return `<div class="page-head"><h1>Want to try</h1>${items.length ? '<button class="btn primary" data-action="surprise">Surprise me</button>' : ''}</div>
  <form class="card form" data-form="wish-add">
    <div class="row2"><label>Café<input name="name" required placeholder="Café name"></label>
    <label>Address or area<input name="address" placeholder="Optional"></label></div>
    <label>Notes<input name="notes" placeholder="e.g. Heard the pistachio latte is good"></label>
    <div class="actions"><button class="btn primary">Add to wishlist</button></div>
  </form>
  ${items.length ? `<div class="wish-grid">${items.map((w) => `<article class="card wish">
    <h3>${esc(w.name)}</h3>
    ${w.address ? `<p class="muted small">${I.pin} ${esc(w.address)}</p>` : ''}
    ${w.notes ? `<p class="hand">${esc(w.notes)}</p>` : ''}
    <p class="muted small">added by ${esc(nameOf(w.addedBy))}</p>
    <div class="actions"><a class="btn primary sm" href="#/log?wish=${w.id}">We went!</a>
    <button class="btn ghost sm" data-action="wish-delete" data-id="${w.id}">Remove</button></div></article>`).join('')}</div>`
    : emptyState('Nothing on the list yet. Add a café you want to try.')}`;
}

function pageDates() {
  const list = upcomingDates();
  return `<div class="page-head"><h1>Important dates</h1><button class="btn primary" data-action="date-edit">${I.plus} Add date</button></div>
  ${list.length ? `<div class="list">${list.map((x) => `<article class="card date-card ${x.days === 0 ? 'today' : ''}">
    <div class="date-badge"><span>${MONTHS[x.month - 1].slice(0, 3)}</span><b>${x.day}</b></div>
    <div class="grow"><h3>${esc(x.label)}</h3>
      <p class="muted small">${x.next ? `<b class="countdown-sm">${countdownText(x.days)}</b> · ${fmtMD(x.next)}` : `Was ${fmtDate(`${x.year}-${pad(x.month)}-${pad(x.day)}`)}`}</p>
      ${x.note ? `<p class="hand">${esc(x.note)}</p>` : ''}</div>
    <button class="link small" data-action="date-edit" data-id="${x.id}">Edit</button></article>`).join('')}</div>`
    : emptyState('No dates yet.')}`;
}

function pageGallery() {
  return `<div class="page-head"><h1>Gallery</h1><a class="btn primary" href="#/log">${I.plus} Log a visit</a></div>
  <div class="masonry" id="gallery"><p class="muted">Loading photos…</p></div>
  <div class="center"><button class="btn ghost" data-action="gallery-more" id="gallery-more" hidden>Load more</button></div>
  <div id="gallery-empty" hidden>${emptyState('No photos yet. Add some when you log a visit.')}</div>`;
}

function pageSettings() {
  const s = S.data.settings;
  const st = { ...DEFAULT_SETTINGS.style, ...(s.style || {}) };
  return `<div class="page-head"><h1>Settings</h1></div>
  <form class="card form" data-form="settings">
    <div class="row2">
      <label>Site name<input name="siteName" value="${esc(s.siteName)}" required maxlength="40"></label>
      <label>Together since<input type="date" name="togetherSince" value="${esc(s.togetherSince || '')}"></label>
    </div>
    <div class="row2">${USERS.map((u) => `<div class="person-set">
      <div class="avatar-edit">${avatar(u, 'lg')}
        <label class="btn ghost sm">Change photo<input type="file" accept="image/*" data-avatar="${u}" hidden></label>
        ${s.avatars?.[u] ? `<button type="button" class="link small" data-action="avatar-clear" data-user="${u}">Remove</button>` : ''}</div>
      <label>Name shown for <b>${u}</b><input name="name_${u}" value="${esc(nameOf(u))}" maxlength="24"></label></div>`).join('')}</div>
    <h3 class="settings-sub">Style</h3>
    <p class="label">Theme</p>
    <div class="theme-grid">${THEMES.map(([k, l, bg, ink, line]) => `<label class="theme-opt"><input type="radio" name="theme" value="${k}" ${st.theme === k ? 'checked' : ''}>
      <span class="theme-prev" style="background:${bg};color:${ink};border-color:${line}"><b>Aa</b><i style="background:${ink}"></i><i class="acc"></i></span><small>${l}</small></label>`).join('')}</div>
    <p class="label">Font</p>
    <div class="seg">${FONTS.map(([k, l]) => `<label class="seg-opt font-prev-${k}"><input type="radio" name="font" value="${k}" ${st.font === k ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
    <p class="label">Corners</p>
    <div class="seg">${CORNERS.map(([k, l]) => `<label class="seg-opt corner-prev-${k}"><input type="radio" name="corners" value="${k}" ${st.corners === k ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
    <p class="label">Accent colour</p>
    <div class="swatches">${ACCENTS.map((a) => `<label class="swatch" style="--c:${a}"><input type="radio" name="accent" value="${a}" ${s.accent === a ? 'checked' : ''}><span></span></label>`).join('')}
      <label class="swatch custom" title="Custom colour"><input type="color" name="accentCustom" value="${esc(s.accent || '#C8956D')}"></label></div>
    <div class="actions"><button class="btn primary">Save settings</button></div>
  </form>
  <form class="card form" data-form="password">
    <h3>Change your password</h3>
    ${DEMO ? '<p class="muted small">Works once Firebase is connected.</p>' : ''}
    <label>Current password<input type="password" name="current" autocomplete="current-password" required></label>
    <div class="row2"><label>New password<input type="password" name="next" autocomplete="new-password" minlength="6" required></label>
      <label>Repeat new password<input type="password" name="again" autocomplete="new-password" minlength="6" required></label></div>
    <div class="actions"><button class="btn ghost">Update password</button></div>
  </form>
  <section class="card form">
    <h3>Photo quality</h3>
    <p class="muted small">Photos added before Dec 5 have small, blurry previews. This rebuilds them from the full-size photos. It only needs to run once, on either of your accounts.</p>
    <div class="actions"><button type="button" class="btn ghost" data-action="sharpen">Sharpen older photos</button><span class="muted small" id="sharpen-status"></span></div>
  </section>
  <div class="center"><button class="btn ghost" data-action="logout">Sign out of ${esc(nameOf(S.user))}</button></div>`;
}

function pageTrips() {
  const trips = [...S.data.trips].sort((a, b) => (b.start || '').localeCompare(a.start || ''));
  return `<div class="page-head"><h1>Trips</h1><button class="btn primary" data-action="trip-edit">${I.plus} New trip</button></div>
  ${trips.length ? `<div class="cafe-grid">${trips.map((t) => {
    const vs = tripVisits(t.id);
    const n = new Set(vs.map((v) => v.cafeId)).size;
    const pl = (t.places || []).length;
    return `<a class="cafe-card card" href="#/trip/${t.id}">${cover(t)}<div class="cc-body"><h3>${esc(t.name)}</h3>
      <p class="muted small">${tripRange(t)}</p>
      <p class="muted small">${n} café${n === 1 ? '' : 's'}${pl ? ` · ${pl} other place${pl === 1 ? '' : 's'}` : ''}</p></div></a>`;
  }).join('')}</div>` : emptyState('No trips yet. Add one for your next getaway.', `<button class="btn primary" data-action="trip-edit">New trip</button>`)}`;
}

function pageTrip(r) {
  const t = tripById(r.id);
  if (!t) return emptyState('That trip was not found.', '<a class="btn" href="#/trips">Back to trips</a>');
  const vs = tripVisits(t.id).sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.createdAt || 0) - (b.createdAt || 0));
  const cafes = new Set(vs.map((v) => v.cafeId)).size;
  const drinks = vs.reduce((n, v) => n + USERS.reduce((m, u) => m + drinksOf(v, u).length, 0), 0);
  const places = t.places || [];
  const nights = t.start && t.end ? daysBetween(parseISO(t.start), parseISO(t.end)) : 0;
  return `<a class="back link" href="#/trips">← All trips</a>
  <section class="trip-head">
    <p class="eyebrow">Trip</p>
    <h1>${esc(t.name)}</h1>
    <p class="muted">${tripRange(t)}${nights > 0 ? ` · ${nights + 1} days` : ''}</p>
    ${t.note ? `<p>${esc(t.note)}</p>` : ''}
    <div class="actions"><a class="btn primary" href="#/log?trip=${t.id}">${I.plus} Log a café</a>
      <label class="btn ghost">${I.photo} Add photos<input type="file" accept="image/*" multiple data-trip-photos="${t.id}" hidden></label>
      <button class="btn ghost" data-action="trip-edit" data-id="${t.id}">Edit trip</button></div>
  </section>
  <div class="stat-grid">${stat(cafes, `café${cafes === 1 ? '' : 's'}`)}${stat(drinks, 'drinks')}${stat(places.length, 'other places')}</div>
  <div class="grid2">
    <section class="card"><h3>Cafés</h3>
      ${vs.length ? `<div class="mini-list">${vs.map((v) => `<a href="#/cafe/${v.cafeId}" class="mini"><span><b>${esc(cafeById(v.cafeId)?.name || 'Café')}</b><span class="muted small">${fmtShort(v.date)}</span></span>${cups(visitScore(v), 'xs')}</a>`).join('')}</div>`
    : '<p class="muted small">No cafés logged on this trip yet.</p>'}
    </section>
    <section class="card"><h3>Other places</h3>
      ${places.length ? `<div class="mini-list">${places.map((pl) => `<div class="mini"><span><b>${esc(pl.name)}</b>${pl.note ? `<span class="muted small">${esc(pl.note)}</span>` : ''}</span></div>`).join('')}</div>`
    : '<p class="muted small">Add sights, restaurants or shops in “Edit trip”.</p>'}
    </section>
  </div>
  <section class="block"><div class="section-head"><h2>Photos</h2><span class="muted small" id="trip-photo-status"></span></div>
    <div class="masonry" id="trip-photos"></div>
    <p class="muted small" id="trip-photos-empty" hidden>No photos yet. Add some here or when you log a café.</p>
  </section>`;
}
async function loadTripPhotos(id) {
  try {
    const { items } = await store.listPhotos({ tripId: id });
    const el = $('#trip-photos');
    if (!el) return;
    el.innerHTML = items.map(photoTile).join('');
    $('#trip-photos-empty').hidden = items.length > 0;
  } catch (e) { console.error(e); }
}

const PAGES = {
  trips: pageTrips, trip: pageTrip,
  home: pageHome, cafes: pageCafes, cafe: pageCafe, log: pageLog, hops: pageHops,
  wishlist: pageWishlist, dates: pageDates, gallery: pageGallery, settings: pageSettings,
};

/* ---------------- shell + render ---------------- */
function route() {
  const h = location.hash.replace(/^#/, '') || '/home';
  const [path, qs] = h.split('?');
  const parts = path.split('/').filter(Boolean);
  return { name: parts[0] || 'home', id: parts[1], params: new URLSearchParams(qs || '') };
}

function loginView() {
  const name = localStorage.getItem('btt-name') || 'Bean There Together';
  return `<div class="login"><div class="login-card card">
    ${steamCup()}
    <h1>${esc(name)}</h1>
    <p class="hand big">our little café diary</p>
    <form data-form="login" class="form">
      <label>Username<input name="username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required></label>
      <label>Password<input type="password" name="password" autocomplete="current-password" required></label>
      <p class="err" role="alert"></p>
      <button class="btn primary wide">Sign in</button>
    </form>
    <p class="muted small">A private space for two.</p>
    ${DEMO ? '<p class="demo-note small">Demo mode: sign in as <b>gersh</b> or <b>simar</b> with any password.</p>' : ''}
  </div></div>`;
}

function shell(active, content) {
  const s = S.data.settings;
  const link = ([k, label, ico]) => `<a href="#/${k}" class="${active === k || (k === 'cafes' && active === 'cafe') || (k === 'trips' && active === 'trip') ? 'active' : ''}">${ico}<span>${label}</span></a>`;
  const moreActive = ['hops', 'trips', 'trip', 'wishlist', 'dates', 'settings'].includes(active);
  return `<div class="shell">
    <aside class="side">
      <a class="brand" href="#/home">${I.cup}<span>${esc(s.siteName)}</span></a>
      <nav>${NAV.map(link).join('')}</nav>
      <div class="me">${avatar(S.user, 'sm')}<span>${esc(nameOf(S.user))}</span><button class="link small" data-action="logout">Sign out</button></div>
    </aside>
    <header class="top"><a class="brand" href="#/home">${I.cup}<span>${esc(s.siteName)}</span></a><a href="#/settings" aria-label="Settings">${avatar(S.user, 'sm')}</a></header>
    <main class="main">
      ${DEMO ? '<div class="demo-banner">Demo mode · data is saved only in this browser. Add your Firebase config to go live.</div>' : ''}
      ${content}
    </main>
    <nav class="tabbar">${link(NAV[0])}${link(NAV[1])}
      <a href="#/log" class="fab ${active === 'log' ? 'active' : ''}" aria-label="Log a visit">${I.plus}</a>
      ${link(NAV[3])}
      <button type="button" data-action="more" class="${moreActive ? 'active' : ''}">${I.dots}<span>More</span></button></nav>
  </div>`;
}

function render() {
  const app = $('#app');
  if (!S.user) { app.innerHTML = loginView(); return; }
  if (!S.data) {
    app.innerHTML = `<div class="loading">${steamCup()}<p class="hand big">${S.loadError ? esc(S.loadError) : 'brewing…'}</p>
      ${S.loadError ? '<button class="btn ghost" data-action="logout">Sign out</button>' : ''}</div>`;
    return;
  }
  const r = route();
  const key = `${r.name}/${r.id || ''}?${r.params}`;
  const entering = key !== S.lastRoute;
  S.lastRoute = key;
  if (entering && r.name === 'log') { S.pending = []; S.removed = new Set(); S.existing = []; S.focusChanges = new Map(); S.coverPick = null; }
  if (r.name !== 'settings') applySettings();
  if (entering && r.name === 'gallery') S.gallery = null;
  const page = PAGES[r.name] || pageHome;
  app.innerHTML = shell(r.name, page(r));
  afterRender(r);
  if (entering) window.scrollTo(0, 0);
}

function afterRender(r) {
  if (r.name === 'cafe' && cafeById(r.id)) {
    store.listPhotos({ cafeId: r.id }).then(({ items }) => {
      // Big cover at the top: swap the small preview for the full-size photo so it's sharp.
      const c = cafeById(r.id);
      const match = items.find((p) => p.id === c?.coverPhotoId) || items.find((p) => p.thumb === c?.coverThumb);
      if (match) {
        store.getPhotoFull(match.id).then((full) => {
          const img = $('.cafe-hero .cover img');
          if (full && img && location.hash.includes(r.id)) img.src = full;
        }).catch((e) => console.error(e));
      }
      const by = new Map();
      items.forEach((p) => { if (!by.has(p.visitId)) by.set(p.visitId, []); by.get(p.visitId).push(p); });
      $$('.visit-photos').forEach((el) => { el.innerHTML = (by.get(el.dataset.visit) || []).map(polaroid).join(''); });
    }).catch((e) => console.error(e));
  }
  if (r.name === 'log') {
    drawPending();
    const id = r.params.get('visit');
    if (id) {
      store.listPhotos({ visitId: id }).then(({ items }) => {
        S.existing = items;
        drawExisting();
      }).catch((e) => console.error(e));
    }
  }
  if (r.name === 'trip' && tripById(r.id)) loadTripPhotos(r.id);
  if (r.name === 'gallery') loadGallery(false);
}

/* ---------------- photos ---------------- */
function loadImg(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { res(img); URL.revokeObjectURL(url); };
    img.onerror = () => { rej(new Error('Could not read image')); URL.revokeObjectURL(url); };
    img.src = url;
  });
}
function compress(img, max, q, maxBytes, square = false) {
  let w = img.naturalWidth; let h = img.naturalHeight; let sx = 0; let sy = 0; let sw = w; let sh = h;
  if (square) { const m = Math.min(w, h); sx = (w - m) / 2; sy = (h - m) / 2; sw = sh = m; w = h = m; }
  const sc = Math.min(1, max / Math.max(w, h));
  const cw = Math.round(w * sc); const ch = Math.round(h * sc);
  const cv = document.createElement('canvas');
  cv.width = cw; cv.height = ch;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cw, ch);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
  let url = cv.toDataURL('image/jpeg', q);
  // Lower quality a little, but never below 0.65 (that's when photos turn blocky).
  while (url.length * 0.75 > maxBytes && q > 0.67) { q -= 0.05; url = cv.toDataURL('image/jpeg', q); }
  // Still too big? Make it slightly smaller instead of uglier.
  if (url.length * 0.75 > maxBytes && max > 400) return compress(img, Math.round(Math.max(cw, ch) * 0.85), 0.82, maxBytes, square);
  return url;
}
// Sizes: previews are sharp on phone screens; full photos open in the viewer. Both fit Firestore's 1 MB limit.
const makeThumb = (img) => compress(img, 900, 0.85, 140000);
const makeFull = (img) => compress(img, 1600, 0.86, 420000);
async function addPendingFiles(files) {
  const list = [...files];
  if (!list.length) return;
  const note = $('#photo-status');
  if (note) note.textContent = `Preparing ${list.length} photo${list.length > 1 ? 's' : ''}…`;
  for (const f of list) {
    try {
      const img = await loadImg(f);
      S.pending.push({ key: uid(), full: makeFull(img), thumb: makeThumb(img), hq: true, caption: '', focus: { x: 50, y: 50 } });
      drawPending();
    } catch (e) { console.error(e); toast(`Couldn't read ${f.name}`); }
  }
  if (note) note.textContent = '';
}
const focusPick = (kind, id, thumb, f) => `<div class="focus-pick" data-action="focus" data-kind="${kind}" data-id="${id}">
  <img src="${thumb}" alt=""><span class="dot" style="left:${f?.x ?? 50}%;top:${f?.y ?? 50}%"></span></div>`;
const isCover = (kind, id) => S.coverPick?.kind === kind && S.coverPick?.id === id;
function drawPending() {
  const box = $('#pending');
  if (!box) return;
  box.innerHTML = S.pending.map((p) => `<div class="thumb">${focusPick('pending', p.key, p.thumb, p.focus)}
    <input placeholder="Caption" value="${esc(p.caption)}" data-caption="${p.key}" aria-label="Caption">
    <button type="button" class="chip sm ${isCover('pending', p.key) ? 'on' : ''}" data-action="cover-pick" data-kind="pending" data-id="${p.key}">Cover</button>
    <button type="button" class="icon-btn" data-action="pending-remove" data-id="${p.key}" aria-label="Remove photo">×</button></div>`).join('');
  updateFocusHint();
}
function drawExisting() {
  const box = $('#existing');
  if (!box) return;
  box.innerHTML = S.existing.filter((p) => !S.removed.has(p.id)).map((p) => `<div class="thumb">
    ${focusPick('existing', p.id, p.thumb, S.focusChanges.get(p.id) || p.focus)}
    <span class="cap">${esc(p.caption || '')}</span>
    <button type="button" class="chip sm ${isCover('existing', p.id) ? 'on' : ''}" data-action="cover-pick" data-kind="existing" data-id="${p.id}">Cover</button>
    <button type="button" class="icon-btn" data-action="existing-remove" data-id="${p.id}" aria-label="Remove photo">×</button></div>`).join('');
  updateFocusHint();
}
function updateFocusHint() {
  const h = $('.focus-hint');
  if (h) h.hidden = !(S.pending.length || S.existing.some((p) => !S.removed.has(p.id)));
}
async function loadGallery(more) {
  if (!S.gallery) S.gallery = { items: [], cursor: null, done: false, loading: false, started: false };
  const g = S.gallery;
  if (g.loading) return;
  if (!more && g.started) { drawGallery(); return; }
  g.loading = true; g.started = true;
  try {
    const res = await store.listPhotos({ limit: 30, cursor: g.cursor });
    g.items.push(...res.items);
    g.cursor = res.cursor;
    g.done = !res.cursor;
  } catch (e) { console.error(e); toast('Could not load photos'); g.done = true; }
  g.loading = false;
  drawGallery();
}
function drawGallery() {
  const el = $('#gallery');
  if (!el || !S.gallery) return;
  const g = S.gallery;
  el.innerHTML = g.items.map(photoTile).join('');
  $('#gallery-more').hidden = g.done;
  $('#gallery-empty').hidden = g.items.length > 0;
}
async function openPhoto(id) {
  const p = S.photoMeta.get(id);
  if (!p) return;
  const c = cafeById(p.cafeId);
  openModal(`<figure class="lightbox"><img id="lb-img" src="${p.thumb}" alt="">
    <figcaption>${p.caption ? `<span class="hand big">${esc(p.caption)}</span>` : ''}
    <span class="muted small">${c ? `<a class="link" href="#/cafe/${c.id}" data-action="close-modal">${esc(c.name)}</a> · ` : ''}${tripById(p.tripId) ? `<a class="link" href="#/trip/${p.tripId}" data-action="close-modal">${esc(tripById(p.tripId).name)}</a> · ` : ''}${fmtDate(p.date)} · added by ${esc(nameOf(p.by))}</span></figcaption></figure>
    <button class="icon-btn close" data-action="close-modal" aria-label="Close">×</button>`, 'photo');
  try {
    const full = await store.getPhotoFull(id);
    const img = $('#lb-img');
    if (img && full) img.src = full;
  } catch (e) { console.error(e); }
}

async function sharpenOldPhotos(btn) {
  const status = $('#sharpen-status');
  const say = (t) => { if (status) status.textContent = t; };
  btn.disabled = true;
  try {
    const all = [];
    let cursor = null;
    do {
      const res = await store.listPhotos({ limit: 50, cursor });
      all.push(...res.items);
      cursor = res.cursor;
    } while (cursor);
    const old = all.filter((p) => !p.hq);
    if (!old.length) { say('All photos are already sharp.'); return; }
    let done = 0;
    for (const p of old) {
      say(`Sharpening ${done + 1} of ${old.length}…`);
      const full = await store.getPhotoFull(p.id);
      if (!full) { done += 1; continue; }
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = full; });
      const thumb = makeThumb(img);
      await store.set('photos', p.id, { thumb, hq: true });
      for (const c of S.data.cafes) if (c.coverThumb === p.thumb) await store.set('cafes', c.id, { coverThumb: thumb });
      for (const t of S.data.trips) if (t.coverThumb === p.thumb) await store.set('trips', t.id, { coverThumb: thumb });
      done += 1;
    }
    S.gallery = null;
    say(`Done! ${done} photo${done === 1 ? '' : 's'} sharpened.`);
    toast('Photos sharpened');
  } catch (e) {
    console.error(e);
    say('Something went wrong. Try again.');
  } finally { btn.disabled = false; }
}

/* ---------------- modals ---------------- */
function openModal(html, cls = '') {
  $('#modal-root').innerHTML = `<div class="modal-bg"><div class="modal card ${cls}" role="dialog" aria-modal="true">${html}</div></div>`;
  document.body.classList.add('modal-open');
  const first = $('#modal-root input, #modal-root select');
  if (first && !cls) setTimeout(() => first.focus(), 30);
}
function closeModal() {
  $('#modal-root').innerHTML = '';
  document.body.classList.remove('modal-open');
}
function openMore() {
  openModal(`<h2>More</h2><div class="more-list">${NAV.slice(4).map(([k, l, ico]) => `<a href="#/${k}" data-action="close-modal">${ico}<span>${l}</span></a>`).join('')}
    <button type="button" data-action="logout">${I.home}<span>Sign out</span></button></div>`, 'sheet');
}
function openCafeModal(id) {
  const c = cafeById(id);
  if (!c) return;
  openModal(`<form data-form="cafe-save" class="form" data-id="${id}"><h2>Edit café</h2>
    <label>Name<input name="name" value="${esc(c.name)}" required></label>
    <label>Address or area<input name="address" value="${esc(c.address || '')}"></label>
    <div class="actions spread"><button type="button" class="btn danger ghost" data-action="cafe-delete" data-id="${id}">Delete café</button>
      <div><button type="button" class="btn ghost" data-action="close-modal">Cancel</button> <button class="btn primary">Save</button></div></div></form>`);
}
function openTripModal(id) {
  const t = id ? tripById(id) : { name: '', start: todayISO(), end: todayISO(), note: '', places: [] };
  if (!t) return;
  const placesText = (t.places || []).map((p) => (p.note ? `${p.name} – ${p.note}` : p.name)).join('\n');
  openModal(`<form data-form="trip-save" class="form" data-id="${id || ''}"><h2>${id ? 'Edit trip' : 'New trip'}</h2>
    <label>Trip name<input name="name" value="${esc(t.name)}" required placeholder="e.g. Montreal weekend"></label>
    <div class="row2"><label>From<input type="date" name="start" value="${esc(t.start || '')}" required></label>
      <label>To<input type="date" name="end" value="${esc(t.end || '')}"></label></div>
    <label>Note<textarea name="note" rows="2" placeholder="What was this trip about?">${esc(t.note || '')}</textarea></label>
    <label>Other places <span class="muted small">one per line, e.g. Old Port – sunset walk</span>
      <textarea name="places" rows="4">${esc(placesText)}</textarea></label>
    <div class="actions spread">${id ? `<button type="button" class="btn danger ghost" data-action="trip-delete" data-id="${id}">Delete trip</button>` : '<span></span>'}
      <div><button type="button" class="btn ghost" data-action="close-modal">Cancel</button> <button class="btn primary">Save</button></div></div></form>`);
}
function openDateModal(id) {
  const now = new Date();
  const x = id ? S.data.dates.find((d) => d.id === id) : { title: '', month: now.getMonth() + 1, day: now.getDate(), year: null, repeats: true, note: '' };
  if (!x) return;
  openModal(`<form data-form="date-save" class="form" data-id="${id || ''}"><h2>${id ? 'Edit date' : 'Add a date'}</h2>
    <label>What is it?<input name="title" value="${esc(x.title)}" required placeholder="e.g. Our first trip"></label>
    <div class="row3"><label>Month<select name="month">${MONTHS.map((m, i) => `<option value="${i + 1}" ${x.month === i + 1 ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
      <label>Day<input type="number" name="day" min="1" max="31" value="${x.day}" required></label>
      <label>Year <span class="muted small">optional</span><input type="number" name="year" min="1900" max="2100" value="${x.year ?? ''}"></label></div>
    <label class="check"><input type="checkbox" name="repeats" ${x.repeats ? 'checked' : ''}> Repeats every year</label>
    <label>Note or gift idea<input name="note" value="${esc(x.note || '')}"></label>
    <div class="actions spread">${id ? `<button type="button" class="btn danger ghost" data-action="date-delete" data-id="${id}">Delete</button>` : '<span></span>'}
      <div><button type="button" class="btn ghost" data-action="close-modal">Cancel</button> <button class="btn primary">Save</button></div></div></form>`);
}
function surprise() {
  const items = S.data.wishlist;
  if (!items.length) return;
  const w = items[Math.floor(Math.random() * items.length)];
  openModal(`<div class="surprise"><p class="eyebrow">Next café date</p>${steamCup('small')}
    <h2>${esc(w.name)}</h2>${w.address ? `<p class="muted">${I.pin} ${esc(w.address)}</p>` : ''}${w.notes ? `<p class="hand big">${esc(w.notes)}</p>` : ''}
    <div class="actions center">${items.length > 1 ? '<button class="btn ghost" data-action="surprise">Pick again</button>' : ''}
      <a class="btn primary" href="#/log?wish=${w.id}" data-action="close-modal">We went!</a></div></div>`);
}

/* ---------------- forms ---------------- */
const FORMS = {
  async login(f, fd) {
    const u = String(fd.get('username')).trim().toLowerCase();
    if (!USERS.includes(u)) throw new Error("That username isn't on the list.");
    await store.login(u, String(fd.get('password')));
  },

  async log(f, fd) {
    const d = S.data;
    const editId = f.dataset.edit;
    const old = editId ? d.visits.find((x) => x.id === editId) : null;
    const date = String(fd.get('date') || todayISO());
    const people = {};
    for (const u of USERS) {
      const sec = f.querySelector(`.person[data-user="${u}"]`);
      const isHere = f.elements[`present_${u}`].checked;
      const drinks = $$('.drink', sec).map((row) => ({
        name: row.querySelector('input').value.trim(),
        type: row.querySelector('select').value,
      })).filter((x) => x.name);
      const ratings = {};
      $$('.cups', sec).forEach((b) => { ratings[b.dataset.cat] = Number(b.dataset.value) || 0; });
      people[u] = isHere ? { present: true, drinks, ratings } : { present: false, drinks: [], ratings: {} };
    }
    if (!USERS.some((u) => people[u].present)) throw new Error('Pick who was there.');

    let cafeId = old ? old.cafeId : String(fd.get('cafeId') || '');
    if (!cafeId) throw new Error('Choose a café.');
    if (cafeId === '__new') {
      const name = String(fd.get('cafeName') || '').trim();
      if (!name) throw new Error('Add the café name.');
      cafeId = await store.add('cafes', { name, address: String(fd.get('cafeAddress') || '').trim(), createdAt: Date.now() });
    }
    let hopId = String(fd.get('hopId') || '');
    if (hopId === '__new') {
      const name = String(fd.get('hopName') || '').trim() || `Café hop · ${fmtDate(date)}`;
      hopId = await store.add('hopdays', { name, date, createdAt: Date.now() });
    }
    let tripId = String(fd.get('tripId') || '');
    if (tripId === '__new') {
      const name = String(fd.get('tripName') || '').trim() || `Trip · ${fmtDate(date)}`;
      const start = String(fd.get('tripStart') || '') || date;
      const end = String(fd.get('tripEnd') || '') || start;
      tripId = await store.add('trips', { name, start, end: end < start ? start : end, note: '', places: [], createdAt: Date.now() });
    }
    const visit = {
      cafeId, date, hopId: hopId || null, tripId: tripId || null, people,
      tags: splitTags(fd.get('tags')), note: String(fd.get('note') || '').trim(),
      createdBy: old?.createdBy || S.user, createdAt: old?.createdAt || Date.now(), updatedAt: Date.now(),
    };
    let visitId = editId;
    if (old) await store.set('visits', editId, visit, { merge: false });
    else visitId = await store.add('visits', visit);

    for (const pid of S.removed) await store.removePhoto(pid);
    const cafe = cafeById(cafeId);
    for (const p of S.existing) {
      if (S.removed.has(p.id)) continue;
      const patch = {};
      const nf = S.focusChanges.get(p.id);
      if (nf) patch.focus = nf;
      if ((p.tripId || null) !== (tripId || null)) patch.tripId = tripId || null;
      if (Object.keys(patch).length) await store.set('photos', p.id, patch);
      if (nf && cafe?.coverThumb === p.thumb) await store.set('cafes', cafeId, { coverFocus: nf });
    }
    const pend = [...S.pending];
    for (const [i, p] of pend.entries()) {
      p.id = await store.addPhoto({
        thumb: p.thumb, full: p.full, hq: true, caption: p.caption.trim(), visitId, cafeId, tripId: tripId || null,
        date, by: S.user, createdAt: Date.now() + i, focus: p.focus || { x: 50, y: 50 },
      });
    }
    let coverSrc = null;
    if (S.coverPick?.kind === 'pending') coverSrc = pend.find((p) => p.key === S.coverPick.id);
    if (S.coverPick?.kind === 'existing') {
      const e = S.existing.find((p) => p.id === S.coverPick.id && !S.removed.has(p.id));
      if (e) coverSrc = { id: e.id, thumb: e.thumb, focus: S.focusChanges.get(e.id) || e.focus };
    }
    if (!coverSrc && pend.length && !cafe?.coverThumb) coverSrc = pend[0];
    if (coverSrc) await store.set('cafes', cafeId, { coverThumb: coverSrc.thumb, coverFocus: coverSrc.focus || { x: 50, y: 50 }, coverPhotoId: coverSrc.id || null });
    const trip = tripById(tripId);
    if (tripId && pend.length && !trip?.coverThumb) {
      await store.set('trips', tripId, { coverThumb: pend[0].thumb, coverFocus: pend[0].focus || { x: 50, y: 50 } });
    }
    if (f.dataset.wish) await store.remove('wishlist', f.dataset.wish);
    S.pending = []; S.removed = new Set(); S.existing = []; S.focusChanges = new Map(); S.coverPick = null;
    toast(old ? 'Visit updated' : 'Visit saved');
    location.hash = `#/cafe/${cafeId}`;
  },

  async 'wish-add'(f, fd) {
    await store.add('wishlist', {
      name: String(fd.get('name')).trim(), address: String(fd.get('address') || '').trim(),
      notes: String(fd.get('notes') || '').trim(), addedBy: S.user, createdAt: Date.now(),
    });
    toast('Added to the wishlist');
  },

  async 'date-save'(f, fd) {
    const year = fd.get('year') ? Number(fd.get('year')) : null;
    const data = {
      title: String(fd.get('title')).trim(), month: Number(fd.get('month')), day: Number(fd.get('day')),
      year, repeats: fd.get('repeats') === 'on', note: String(fd.get('note') || '').trim(),
    };
    if (!data.repeats && !year) throw new Error('Add a year for a one-time date.');
    const maxDay = new Date(2024, data.month, 0).getDate();
    if (data.day < 1 || data.day > maxDay) throw new Error(`${MONTHS[data.month - 1]} only has ${maxDay} days.`);
    if (f.dataset.id) await store.set('dates', f.dataset.id, data);
    else await store.add('dates', { ...data, createdAt: Date.now() });
    closeModal();
    toast('Date saved');
  },

  async 'trip-save'(f, fd) {
    const start = String(fd.get('start'));
    let end = String(fd.get('end') || '') || start;
    if (end < start) end = start;
    const places = String(fd.get('places') || '').split('\n').map((line) => {
      const [name, ...rest] = line.split(/\s+[–-]\s+/);
      return { name: (name || '').trim(), note: rest.join(' – ').trim() };
    }).filter((x) => x.name);
    const data = { name: String(fd.get('name')).trim(), start, end, note: String(fd.get('note') || '').trim(), places };
    closeModal();
    if (f.dataset.id) { await store.set('trips', f.dataset.id, data); toast('Trip saved'); }
    else { const id = await store.add('trips', { ...data, createdAt: Date.now() }); location.hash = `#/trip/${id}`; }
  },

  async 'cafe-save'(f, fd) {
    await store.set('cafes', f.dataset.id, { name: String(fd.get('name')).trim(), address: String(fd.get('address') || '').trim() });
    closeModal();
    toast('Café updated');
  },

  async settings(f, fd) {
    const names = {};
    USERS.forEach((u) => { names[u] = String(fd.get(`name_${u}`) || '').trim() || cap(u); });
    await store.set('settings', 'main', {
      siteName: String(fd.get('siteName')).trim() || 'Bean There Together',
      togetherSince: String(fd.get('togetherSince') || ''),
      names,
      accent: String(fd.get('accent') || fd.get('accentCustom') || '#C8956D'),
      style: {
        theme: String(fd.get('theme') || 'minimal'),
        font: String(fd.get('font') || 'sans'),
        corners: String(fd.get('corners') || 'soft'),
      },
    });
    toast('Settings saved');
    render();
  },

  async password(f, fd) {
    if (fd.get('next') !== fd.get('again')) throw new Error("New passwords don't match.");
    await store.changePassword(String(fd.get('current')), String(fd.get('next')));
    f.reset();
    toast('Password updated');
  },
};

/* ---------------- events ---------------- */
document.addEventListener('submit', async (e) => {
  const f = e.target.closest('form[data-form]');
  if (!f) return;
  e.preventDefault();
  const btn = f.querySelector('button:not([type=button])');
  if (btn?.disabled) return;
  if (btn) btn.disabled = true;
  const err = f.querySelector('.err');
  if (err) err.textContent = '';
  try {
    await FORMS[f.dataset.form](f, new FormData(f));
    if (f.dataset.form === 'wish-add') f.reset();
  } catch (ex) {
    console.error(ex);
    if (err) err.textContent = friendlyError(ex); else toast(friendlyError(ex));
  } finally {
    if (btn && document.body.contains(btn)) btn.disabled = false;
  }
});

document.addEventListener('click', async (e) => {
  const bg = e.target.closest('.modal-bg');
  if (bg && e.target === bg) { closeModal(); return; }
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const { action: a, id } = el.dataset;
  try {
    switch (a) {
      case 'focus': {
        const img = el.querySelector('img');
        const rect = img.getBoundingClientRect();
        const f = {
          x: Math.round(Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100))),
          y: Math.round(Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100))),
        };
        if (el.dataset.kind === 'pending') { const p = S.pending.find((x) => x.key === id); if (p) p.focus = f; }
        else S.focusChanges.set(id, f);
        const dot = el.querySelector('.dot');
        dot.style.left = `${f.x}%`; dot.style.top = `${f.y}%`;
        break;
      }
      case 'cover-pick':
        S.coverPick = isCover(el.dataset.kind, id) ? null : { kind: el.dataset.kind, id };
        drawPending(); drawExisting();
        break;
      case 'trip-edit': openTripModal(id); break;
      case 'sharpen': await sharpenOldPhotos(el); break;
      case 'trip-delete':
        if (confirm('Delete this trip? Café visits stay; photos added only to the trip are removed.')) {
          closeModal();
          location.hash = '#/trips';
          const { items } = await store.listPhotos({ tripId: id });
          for (const p of items) {
            if (!p.visitId) await store.removePhoto(p.id);
            else await store.set('photos', p.id, { tripId: null });
          }
          for (const v of tripVisits(id)) await store.set('visits', v.id, { tripId: null });
          await store.remove('trips', id);
          toast('Trip deleted');
        }
        break;
      case 'logout': closeModal(); await store.logout(); location.hash = '#/home'; break;
      case 'more': openMore(); break;
      case 'close-modal': closeModal(); break;
      case 'cup': {
        const box = el.closest('.cups');
        const v = Number(el.dataset.v);
        const nv = Number(box.dataset.value) === v ? 0 : v;
        box.dataset.value = nv;
        $$('.c', box).forEach((b, i) => b.classList.toggle('on', i < nv));
        break;
      }
      case 'add-drink': {
        const list = el.closest('.person').querySelector('.drinks');
        list.insertAdjacentHTML('beforeend', drinkRow());
        list.lastElementChild.querySelector('input').focus();
        break;
      }
      case 'remove-drink': {
        const list = el.closest('.drinks');
        if (list.children.length > 1) el.closest('.drink').remove();
        else { const row = el.closest('.drink'); row.querySelector('input').value = ''; }
        break;
      }
      case 'tag-suggest': {
        const inp = el.closest('form').elements.tags;
        let cur = splitTags(inp.value);
        if (cur.includes(el.dataset.tag)) cur = cur.filter((t) => t !== el.dataset.tag);
        else cur.push(el.dataset.tag);
        inp.value = cur.join(', ');
        el.classList.toggle('on', cur.includes(el.dataset.tag));
        break;
      }
      case 'pending-remove': S.pending = S.pending.filter((p) => p.key !== id); drawPending(); break;
      case 'existing-remove': S.removed.add(id); el.closest('.thumb').remove(); break;
      case 'photo-open': openPhoto(id); break;
      case 'gallery-more': loadGallery(true); break;
      case 'surprise': surprise(); break;
      case 'wish-delete': if (confirm('Remove this café from the wishlist?')) await store.remove('wishlist', id); break;
      case 'date-edit': openDateModal(id); break;
      case 'date-delete': if (confirm('Delete this date?')) { await store.remove('dates', id); closeModal(); toast('Date deleted'); } break;
      case 'cafe-edit': openCafeModal(id); break;
      case 'cafe-delete':
        if (confirm('Delete this café with all its visits and photos? This cannot be undone.')) {
          closeModal(); location.hash = '#/cafes'; await store.remove('cafes', id); toast('Café deleted');
        }
        break;
      case 'visit-delete':
        if (confirm('Delete this visit and its photos?')) {
          const v = S.data.visits.find((x) => x.id === id);
          location.hash = v ? `#/cafe/${v.cafeId}` : '#/cafes';
          await store.remove('visits', id);
          toast('Visit deleted');
        }
        break;
      case 'avatar-clear': await store.set('settings', 'main', { avatars: { [el.dataset.user]: '' } }); render(); break;
      default: break;
    }
  } catch (ex) { console.error(ex); toast(friendlyError(ex)); }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeModal();
  if (e.key === 'Enter' && e.target.matches('.polaroid')) openPhoto(e.target.dataset.id);
});

document.addEventListener('change', async (e) => {
  const t = e.target;
  try {
    if (t.matches('[data-nav]')) { location.hash = t.value; return; }
    if (t.name === 'cafeId') { const box = $('.newcafe'); if (box) box.hidden = t.value !== '__new'; }
    if (t.name === 'hopId') { const box = $('.newhop'); if (box) box.hidden = t.value !== '__new'; }
    if (t.name === 'tripId') { const box = $('.newtrip'); if (box) box.hidden = t.value !== '__new'; }
    if (['theme', 'font', 'corners'].includes(t.name)) document.documentElement.dataset[t.name] = t.value;
    if (t.matches('[data-trip-photos]') && t.files.length) {
      const tripId = t.dataset.tripPhotos;
      const trip = tripById(tripId);
      const files = [...t.files];
      const status = $('#trip-photo-status');
      if (status) status.textContent = `Adding ${files.length} photo${files.length > 1 ? 's' : ''}…`;
      let first = null;
      for (const [i, file] of files.entries()) {
        try {
          const img = await loadImg(file);
          const thumb = makeThumb(img);
          await store.addPhoto({
            thumb, full: makeFull(img), hq: true, caption: '', visitId: null, cafeId: null, tripId,
            date: trip?.start || todayISO(), by: S.user, createdAt: Date.now() + i, focus: { x: 50, y: 50 },
          });
          if (!first) first = thumb;
        } catch (ex) { console.error(ex); toast(`Couldn't add ${file.name}`); }
      }
      if (first && trip && !trip.coverThumb) await store.set('trips', tripId, { coverThumb: first, coverFocus: { x: 50, y: 50 } });
      t.value = '';
      if (status) status.textContent = '';
      loadTripPhotos(tripId);
      toast('Photos added');
    }
    if (t.name?.startsWith('present_')) {
      const sec = t.form.querySelector(`.person[data-user="${t.name.slice(8)}"]`);
      if (sec) sec.hidden = !t.checked;
    }
    if (t.matches('[data-photos]')) { await addPendingFiles(t.files); t.value = ''; }
    if (t.matches('[data-avatar]') && t.files[0]) {
      const img = await loadImg(t.files[0]);
      await store.set('settings', 'main', { avatars: { [t.dataset.avatar]: compress(img, 320, 0.85, 60000, true) } });
      toast('Photo updated');
      render();
    }
    if (t.name === 'accentCustom') $$('input[name=accent]', t.form).forEach((r) => { r.checked = false; });
  } catch (ex) { console.error(ex); toast(friendlyError(ex)); }
});

document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.matches('[data-filter]')) {
    const q = t.value.trim().toLowerCase();
    $$(t.dataset.filter).forEach((el) => { el.hidden = !!q && !el.dataset.name.includes(q); });
  }
  if (t.dataset.caption) {
    const p = S.pending.find((x) => x.key === t.dataset.caption);
    if (p) p.caption = t.value;
  }
  if (t.name === 'accentCustom') document.documentElement.style.setProperty('--accent', t.value);
  if (t.name === 'accent') document.documentElement.style.setProperty('--accent', t.value);
});

/* ---------------- start ---------------- */
function applySettings() {
  const s = S.data.settings;
  const st = { ...DEFAULT_SETTINGS.style, ...(s.style || {}) };
  const root = document.documentElement;
  root.dataset.theme = st.theme;
  root.dataset.font = st.font;
  root.dataset.corners = st.corners;
  const bg = THEMES.find((x) => x[0] === st.theme)?.[2] || '#FFFFFF';
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', bg);
  root.style.setProperty('--accent', s.accent || '#C8956D');
  document.title = s.siteName || 'Bean There Together';
  try { localStorage.setItem('btt-name', s.siteName); } catch { /* ignore */ }
}

let unsub = null;
store.onAuth((u) => {
  unsub?.(); unsub = null;
  S.user = u; S.data = null; S.loadError = ''; S.lastRoute = '';
  if (u) {
    unsub = store.subscribe((data) => {
      const first = !S.data;
      S.data = data;
      applySettings();
      if (first || !FORM_ROUTES.has(route().name)) render();
    });
  }
  render();
});
window.addEventListener('hashchange', () => { closeModal(); render(); });
