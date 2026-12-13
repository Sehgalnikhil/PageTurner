import { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { bookService } from '../services/api';

import { passageUrl } from '../utils/readingWorkbench';

export function BookChoice({ value, onChange, initialLabel = '', required = false }) {
  const id = useId();
  const [query, setQuery] = useState('');
  const [books, setBooks] = useState([]);
  const [resultFor, setResultFor] = useState('');
  const [failed, setFailed] = useState(false);
  const search = query.trim();
  useEffect(() => {
    if (search.length < 2) return;
    let active = true;
    const timer = setTimeout(() => {
      bookService.getAll({ search, view: 'discovery', limit: 8 }).then(({ data }) => {
        if (active) { setBooks(data.data); setResultFor(search); setFailed(false); }
      }).catch(() => {
        if (active) { setFailed(true); setResultFor(search); }
      });
    }, 200);
    return () => { active = false; clearTimeout(timer); };
  }, [search]);
  return <fieldset className="desk-book-choice">
    <label htmlFor={id}>Find a catalog book</label>
    <input id={id} type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search title or author" />
    <p role="status">{value ? `Selected: ${initialLabel}` : required ? 'Select a book from the results.' : 'Any book'}</p>
    {value && <button type="button" className="edition-button" onClick={() => onChange('', '')}>Clear selection</button>}
    {search.length >= 2 && <div className="desk-book-options">
      {resultFor !== search && <p role="status">Searching…</p>}
      {resultFor === search && failed && <p role="alert">Search unavailable. Try another search.</p>}
      {resultFor === search && !failed && !books.length && <p>No books found.</p>}
      {resultFor === search && !failed && books.map((book) => <button type="button" key={book._id} className="edition-button"
        onClick={() => { onChange(book._id, book.title); setQuery(''); }}>{book.title} <small>{book.author}</small></button>)}
    </div>}
  </fieldset>;
}

export function PassageCard({ passage }) {
  if (!passage?.bookId) return <p className="edition-note">This highlight is no longer available.</p>;
  return <div className="desk-passage">
    <h4>{passage.bookId.title}</h4>
    <blockquote>{passage.selectedText}</blockquote>
    {passage.marginNote && <p>{passage.marginNote}</p>}
    <Link to={passageUrl(passage.bookId._id, passage.page, passage.cfiRange)}>Open passage · page {passage.page}</Link>
  </div>;
}
