export type Piece = { from: string; to: string };

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean);
const key = (w: string) =>
  w
    .toLowerCase()
    .replace(/[’]/g, "'")
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');

/** Compares two sentences word by word. An unchanged piece has the same "from" and "to"; an addition has an empty "from". */
export function diffWords(before: string, after: string): Piece[] {
  const [a, b] = [words(before), words(after)];
  // Longest common subsequence of words, computed from the end.
  const common = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0),
  );
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      common[i][j] =
        key(a[i]) === key(b[j])
          ? common[i + 1][j + 1] + 1
          : Math.max(common[i + 1][j], common[i][j + 1]);
    }
  }
  const pieces: (Piece & { kept: boolean })[] = [];
  const push = (from: string, to: string, kept: boolean) => {
    const last = pieces.at(-1);
    if (last?.kept === kept) {
      last.from = `${last.from} ${from}`.trim();
      last.to = `${last.to} ${to}`.trim();
    } else pieces.push({ from, to, kept });
  };
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    // A kept word takes the punctuation of the corrected version.
    if (i < a.length && j < b.length && key(a[i]) === key(b[j])) {
      push(b[j], b[j], true);
      i++;
      j++;
    } else if (j >= b.length || (i < a.length && common[i + 1][j] >= common[i][j + 1]))
      push(a[i++], '', false);
    else push('', b[j++], false);
  }
  return pieces.map(({ from, to }) => ({ from, to }));
}
