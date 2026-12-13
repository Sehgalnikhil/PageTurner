export function passageUrl(book, page, location) {
  const query = new URLSearchParams();
  if (page) query.set('page', page);
  if (location) query.set('location', location);
  return `/read/${book}${query.size ? '?' + query : ''}`;
}

export function checkpointLink(book) {
  return passageUrl(book) + '?recap=1';
}
