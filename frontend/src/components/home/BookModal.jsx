import { useContext, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { PiArrowRight, PiBookmarkSimple, PiCheck, PiStarFill, PiX } from 'react-icons/pi';
import { ReadingListContext } from '../../context/ReadingListContext';
import BookCoverStage from './BookCoverStage';
import PageFlipPreview from './PageFlipPreview';

function PreviewDialog({ book, onClose, initialPreview }) {
  const ref = useRef(null);
  const titleId = useId();
  const [preview, setPreview] = useState(initialPreview);
  const { isBookSaved, toggleBook } = useContext(ReadingListContext);
  const saved = isBookSaved(book._id);
  const edition = [book.category, book.publishYear, book.pageCount > 0 && `${book.pageCount} pages`].filter(Boolean);
  const rating = Number(book.averageRating || book.rating);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return createPortal(
    <dialog ref={ref} className="volume-dialog" aria-labelledby={titleId} onCancel={(event) => {
      event.preventDefault();
      onClose();
    }} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="volume-dialog-shell">
        <button type="button" className="edition-button volume-close" aria-label="Close preview" onClick={onClose}><PiX /></button>
        <BookCoverStage book={book} />
        <div className="volume-dialog-main">
          {!!edition.length && <p className="volume-eyebrow">{edition.join(' · ')}</p>}
          <h2 id={titleId}>{book.title}</h2>
          <p className="volume-author">{book.author}</p>
          {rating > 0 && <div className="volume-rating"><PiStarFill aria-hidden="true" /> {rating.toFixed(1)} / 5
            {Array.isArray(book.reviews) && <span> · {book.reviews.length} {book.reviews.length === 1 ? 'review' : 'reviews'}</span>}
          </div>}
          <div className="edition-segments volume-switcher" role="group" aria-label="Preview view">
            <button type="button" aria-pressed={!preview} onClick={() => setPreview(false)}>Overview</button>
            <button type="button" aria-pressed={preview} onClick={() => setPreview(true)}>Flip preview</button>
          </div>
          {preview ? <PageFlipPreview book={book} compact /> : <p className="volume-description">{book.description || 'No synopsis available.'}</p>}
          <div className="volume-dialog-actions">
            <Link className="edition-button edition-primary" to={`/books/details/${book._id}`} onClick={onClose}>Book details <PiArrowRight /></Link>
            <button type="button" className="edition-button" onClick={() => toggleBook(book)} aria-pressed={saved}>
              {saved ? <PiCheck /> : <PiBookmarkSimple />}{saved ? 'On My Shelf' : 'Save to shelf'}
            </button>
          </div>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}

export default function BookModal({ book, onClose, initialPreview = false }) {
  return book ? <PreviewDialog key={book._id} book={book} onClose={onClose} initialPreview={initialPreview} /> : null;
}
