export const genres = [
  { key: 'Fiction', label: 'Fiction', color: '#397860' },
  { key: 'Sci-Fi', label: 'Science fiction', color: '#5183a0' },
  { key: 'Classic', label: 'Classics', color: '#a66b53' },
  { key: 'Philosophy', label: 'Philosophy', color: '#8c66a0' },
  { key: 'Biography', label: 'Biography', color: '#b18343' },
  { key: 'Non-Fiction', label: 'Nonfiction', color: '#607e4f' },
];

const knownGenres = new Map([
  ...genres.map(({ key }) => [key.toLowerCase(), key]),
  ['science fiction', 'Sci-Fi'], ['sci fi', 'Sci-Fi'], ['science-fiction', 'Sci-Fi'],
  ['classics', 'Classic'], ['gothic', 'Classic'],
  ['memoir', 'Biography'], ['autobiography', 'Biography'],
  ['nonfiction', 'Non-Fiction'], ['non fiction', 'Non-Fiction'],
]);

export const normalizeGenre = (category) => knownGenres.get(category?.trim().toLowerCase()) || category?.trim() || 'Uncategorized';
export const shelfStatus = (book) => book.readingStatus || book.status || 'want-to-read';

export const lengths = [
  { key: 'any', label: 'Any length' },
  { key: 'short', label: 'Up to 250 pages', matches: (pages) => pages > 0 && pages <= 250 },
  { key: 'medium', label: '251–400 pages', matches: (pages) => pages > 250 && pages <= 400 },
  { key: 'long', label: 'Over 400 pages', matches: (pages) => pages > 400 },
];

export function describeShelf(shelf, source) {
  const books = source === 'all' ? shelf : shelf.filter((book) => shelfStatus(book) === source);
  const counts = new Map();
  books.forEach((book) => {
    const genre = normalizeGenre(book.category);
    counts.set(genre, (counts.get(genre) || 0) + 1);
  });
  const sorted = [...counts].sort(([first, firstCount], [second, secondCount]) => secondCount - firstCount || first.localeCompare(second));
  const classified = sorted.filter(([genre]) => genre !== 'Uncategorized');
  const peak = classified[0]?.[1];
  const leading = classified.filter(([, count]) => count === peak).map(([genre]) => genre);
  return { size: books.length, leading, counts, sorted };
}

export function findCandidates(catalog, { genre, length, unsaved }, saved, taste) {
  const matchesLength = lengths.find(({ key }) => key === length)?.matches;
  return catalog.filter((book) => {
    const category = normalizeGenre(book.category);
    const matchesGenre = genre === 'any' || (genre === 'taste' ? taste.includes(category) : genre === category);
    return matchesGenre && (!matchesLength || matchesLength(book.pageCount)) && (!unsaved || !saved.has(book._id));
  });
}

export function drawWheel(candidates, used, lastPick) {
  let pool = candidates.filter((book) => !used.has(book._id));
  const startsCycle = !pool.length;
  if (startsCycle) pool = [...candidates];
  if (pool.length > 1) pool = pool.filter((book) => book._id !== lastPick);
  // Sample without replacement. Every available book can appear on the wheel.
  const slots = [];
  while (pool.length && slots.length < 6) {
    slots.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  }
  const slot = Math.floor(Math.random() * slots.length);
  return { slots, slot, winner: slots[slot], startsCycle };
}
