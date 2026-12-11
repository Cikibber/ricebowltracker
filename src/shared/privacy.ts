// Array.from splits by code point, so an emoji initial is never cut in half.
const firstChar = (word: string): string => Array.from(word)[0] ?? '';
const capitalise = (word: string): string =>
  firstChar(word).toUpperCase() + word.slice(firstChar(word).length).toLowerCase();

/** "Budi Santoso" becomes "Budi S.": enough for a customer to recognise, too little to identify. */
export function maskName(fullName: string | null | undefined): string {
  const words = (fullName ?? '').trim().split(/\s+/).filter(Boolean);
  const first = words[0];
  if (!first) return 'Pelanggan';
  const last = words.length > 1 ? words[words.length - 1] : undefined;
  return last ? `${capitalise(first)} ${firstChar(last).toUpperCase()}.` : capitalise(first);
}
