/** Palette of the fallback avatars (readable white text in light and dark themes). */
export const AVATAR_COLORS = [
  '#2563eb', '#7c3aed', '#db2777', '#dc2626', '#ea580c', '#ca8a04',
  '#16a34a', '#0d9488', '#0891b2', '#4f46e5', '#9333ea', '#475569',
] as const;

/** Up to two initials of a name or symbol ("Apple Inc." -> "AI", "BTC" -> "BT", "" -> "?"). */
export function initials(name: string | null | undefined): string {
  const words = (name ?? '').trim().split(/[\s\-_.]+/).filter(w => /[\p{L}\p{N}]/u.test(w));
  if (!words.length) {
    return '?';
  }
  if (words.length === 1) {
    return [...words[0]].filter(c => /[\p{L}\p{N}]/u.test(c)).slice(0, 2).join('').toUpperCase();
  }
  return (firstChar(words[0]) + firstChar(words[1])).toUpperCase();
}

function firstChar(word: string): string {
  return [...word].find(c => /[\p{L}\p{N}]/u.test(c)) ?? '';
}

/** Deterministic color of a seed (same name -> same color, everywhere). */
export function avatarColor(seed: string | null | undefined): string {
  const s = (seed ?? '').trim().toLowerCase();
  let hash = 0;
  for (let i = 0; i < s.length; i++) {
    hash = (hash * 31 + s.charCodeAt(i)) | 0;
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

/** Whether a logo URL can be displayed (https only, like the backend accepts). */
export function isLogoUrl(url: string | null | undefined): boolean {
  return !!url && /^https:\/\/\S+$/i.test(url.trim());
}
