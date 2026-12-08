/**
 * Tiny, dependency-free fuzzy matcher for the command palette.
 *
 * The command set is small (a few dozen static entries), so a hand-rolled scorer
 * beats pulling in a search library. Matching is language-agnostic: text is
 * normalized (accents stripped, lower-cased) so "cle" finds "clé" and vice-versa.
 * Ported verbatim from flav-ui.
 */

/** Combining diacritical marks (U+0300–U+036F), stripped after NFD decomposition. */
const DIACRITICS = /[̀-ͯ]/g;

/** Lower-case and strip diacritics so accent-insensitive matching works in any language. */
export function normalize(value: string): string {
  return value.normalize('NFD').replace(DIACRITICS, '').toLowerCase();
}

/** Whether every char of `needle` appears in order within `hay` (both normalized). */
function isSubsequence(needle: string, hay: string): boolean {
  let i = 0;
  for (let j = 0; j < hay.length && i < needle.length; j++) {
    if (hay[j] === needle[i]) {
      i++;
    }
  }
  return i === needle.length;
}

/**
 * Score `haystack` against `query`. Returns 0 when any query term is absent.
 * Term hits are weighted: word-boundary/prefix (10) > substring (5) > subsequence (1),
 * so the strongest, most literal matches float to the top.
 */
export function scoreText(query: string, haystack: string): number {
  const q = normalize(query).trim();
  if (!q) {
    return 0;
  }
  const hay = normalize(haystack);
  let total = 0;
  for (const term of q.split(/\s+/)) {
    if (!term) {
      continue;
    }
    const idx = hay.indexOf(term);
    if (idx >= 0) {
      const boundary = idx === 0 || hay[idx - 1] === ' ';
      total += boundary ? 10 : 5;
    } else if (isSubsequence(term, hay)) {
      total += 1;
    } else {
      return 0;
    }
  }
  return total;
}

/** A run of label text, flagged as a match hit or not (for highlighting). */
export interface Segment {
  text: string;
  hit: boolean;
}

/**
 * Split `label` into highlighted/plain segments around the earliest matching term.
 * Uses normalized indices; since diacritics decompose 1:1 for the languages we ship,
 * the offsets line up with the original string.
 */
export function highlight(label: string, query: string): Segment[] {
  const terms = normalize(query)
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!terms.length) {
    return [{ text: label, hit: false }];
  }
  const normalized = normalize(label);
  let best: { start: number; end: number } | null = null;
  for (const term of terms) {
    const idx = normalized.indexOf(term);
    if (idx >= 0 && (!best || idx < best.start)) {
      best = { start: idx, end: idx + term.length };
    }
  }
  if (!best) {
    return [{ text: label, hit: false }];
  }
  const segments: Segment[] = [];
  if (best.start > 0) {
    segments.push({ text: label.slice(0, best.start), hit: false });
  }
  segments.push({ text: label.slice(best.start, best.end), hit: true });
  if (best.end < label.length) {
    segments.push({ text: label.slice(best.end), hit: false });
  }
  return segments;
}
