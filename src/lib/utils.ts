import type { Profile } from './types';

export const USERNAME_RE = /^[a-z0-9_.]{3,20}$/;

export function normalizeUsername(u: string): string {
  return u.trim().toLowerCase().replace(/^@+/, '');
}

export function validateUsername(u: string): string | null {
  const v = normalizeUsername(u);
  if (v.length < 3) return 'اليوزرنيم لازم يكون 3 حروف على الأقل';
  if (v.length > 20) return 'اليوزرنيم طويل أوي (20 حرف كحد أقصى)';
  if (!USERNAME_RE.test(v)) return 'استخدم حروف إنجليزية وأرقام و . و _ بس، من غير مسافات';
  return null;
}

export function suggestUsernames(base: string, taken: (c: string) => boolean): string[] {
  const clean = normalizeUsername(base).replace(/[^a-z0-9_.]/g, '') || 'user';
  const out: string[] = [];
  const suffixes = ['_', '1', '7', '99', '2024', 'x'];
  for (const s of suffixes) {
    const c = (clean + s).slice(0, 20);
    if (!taken(c) && validateUsername(c) === null) out.push(c);
    if (out.length >= 3) break;
  }
  let n = 12;
  while (out.length < 3 && n < 900) {
    const c = `${clean}${n}`.slice(0, 20);
    if (!taken(c)) out.push(c);
    n += 7;
  }
  return out;
}

const AVATAR_GRADIENTS: Array<[string, string]> = [
  ['#8b5cf6', '#ec4899'],
  ['#0ea5a4', '#22c55e'],
  ['#f59e0b', '#ef4444'],
  ['#3b82f6', '#8b5cf6'],
  ['#ec4899', '#f59e0b'],
  ['#06b6d4', '#3b82f6'],
  ['#22c55e', '#0ea5a4'],
  ['#f97316', '#ec4899'],
  ['#6366f1', '#06b6d4'],
  ['#14b8a6', '#6366f1'],
];

export function avatarGradient(username: string): [string, string] {
  let h = 0;
  for (let i = 0; i < username.length; i++) h = (h * 31 + username.charCodeAt(i)) >>> 0;
  return AVATAR_GRADIENTS[h % AVATAR_GRADIENTS.length];
}

export function isOnline(p: Profile): boolean {
  if (p.hideLastSeen) return false;
  return Date.now() - new Date(p.lastSeenAt).getTime() < 90_000;
}

const nf = new Intl.NumberFormat('en-US');

export function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString('ar-EG-u-nu-latn', { hour: 'numeric', minute: '2-digit' });
}

export function formatListTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return formatTime(iso);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return 'أمس';
  const diffDays = (now.getTime() - d.getTime()) / 86400000;
  if (diffDays < 7)
    return d.toLocaleDateString('ar-EG-u-nu-latn', { weekday: 'long' });
  return d.toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'numeric' });
}

export function dateLabel(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return 'اليوم';
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return 'أمس';
  return d.toLocaleDateString('ar-EG-u-nu-latn', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatLastSeen(p: Profile, viewerId: string): string {
  if (p.id !== viewerId && p.hideLastSeen) return 'آخر ظهور مخفي 🔒';
  const diff = Date.now() - new Date(p.lastSeenAt).getTime();
  if (diff < 90_000) return 'متصل الآن';
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `آخر ظهور قبل ${nf.format(mins)} دقيقة`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `آخر ظهور قبل ${nf.format(hours)} ساعة`;
  const d = new Date(p.lastSeenAt);
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString())
    return `آخر ظهور أمس الساعة ${formatTime(p.lastSeenAt)}`;
  if (d.toDateString() === now.toDateString())
    return `آخر ظهور اليوم الساعة ${formatTime(p.lastSeenAt)}`;
  return `آخر ظهور ${d.toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long' })}`;
}

export function timeAgoShort(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  if (diff < 90_000) return 'الآن';
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `قبل ${nf.format(mins)} د`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `قبل ${nf.format(hours)} سا`;
  return formatListTime(iso);
}

export function pairKey(a: string, b: string): string {
  return [a, b].sort().join(':');
}

export function uid(): string {
  return crypto.randomUUID();
}
