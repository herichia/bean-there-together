// Shared settings for Bean There Together.

// The two accounts. Each username signs in as <username>@EMAIL_DOMAIN behind the scenes.
export const USERS = ['gersh', 'simar'];
export const EMAIL_DOMAIN = 'beantheretogether.app';

export const CATEGORIES = [
  ['coffee', 'Coffee'],
  ['food', 'Food'],
  ['vibe', 'Vibe'],
  ['price', 'Value'],
];

export const DRINK_TYPES = ['Coffee', 'Matcha', 'Tea', 'Other'];

export const SUGGESTED_TAGS = [
  'date spot', 'cozy', 'cute interior', 'great pastries',
  'good for studying', 'strong coffee', 'matcha', 'patio',
];

export const ACCENTS = ['#C8956D', '#A86B4C', '#B5838D', '#9C8452', '#7D8B6A', '#6F8FA6'];

export const DEFAULT_SETTINGS = {
  siteName: 'Bean There Together',
  togetherSince: '2026-01-04',
  names: { gersh: 'Gersh', simar: 'Simar' },
  avatars: { gersh: '', simar: '' },
  accent: '#C8956D',
};

export const DEFAULT_DATES = [
  { title: 'Our anniversary', month: 1, day: 4, year: 2026, repeats: true, note: '' },
  { title: "Gersh's birthday", month: 6, day: 3, year: null, repeats: true, note: '' },
  { title: "Simar's birthday", month: 4, day: 20, year: null, repeats: true, note: '' },
];
