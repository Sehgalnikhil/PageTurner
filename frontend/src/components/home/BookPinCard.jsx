import { useContext, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  PiBookmarkSimpleBold, PiBookmarkSimpleFill, PiEyeBold, PiBookOpenBold, PiStarFill,
} from 'react-icons/pi';
import BookModal from './BookModal';
import { AuthContext } from '../../context/AuthContext';
import { ReadingListContext } from '../../context/ReadingListContext';
import { getBookCoverUrl } from '../../utils/imageHelper';
import { bookService } from '../../services/api';

const BookPinCard = ({ book, index = 0, isFeatured, aiReason, matchScore, onPreview }) => {
  const [showModal, setShowModal] = useState(false);
  const [failedCover, setFailedCover] = useState(null);
  const { isAdmin, user } = useContext(AuthContext);
  const { isBookSaved, toggleBook } = useContext(ReadingListContext);
  const saved = isBookSaved(book._id);
  const image = getBookCoverUrl(book.image, book.title, book.isbn);
  const details = `/books/details/${book._id}`;

  return (
    <article className="library-book" onMouseEnter={() => bookService.prefetchById(book._id)}>
      <div className="library-book-mat">
        <Link to={details} className="library-book-jacket" aria-label={book.title}>
          {image && failedCover !== image ? (
            <img
              src={image}
              alt=""
              loading={index < 5 ? 'eager' : 'lazy'}
              decoding="async"
              onError={() => setFailedCover(image)}
            />
          ) : (
            <div className="library-book-fallback"><strong>{book.title}</strong><span>{book.author}</span></div>
          )}
        </Link>
        <button
          type="button"
          className="library-save"
          aria-label={`Save ${book.title} to shelf`}
          aria-pressed={saved}
          onClick={() => toggleBook(book)}
        >
          {saved ? <PiBookmarkSimpleFill /> : <PiBookmarkSimpleBold />}
        </button>
      </div>
      <div className="library-book-meta">
        <div className="library-book-category">
          {book.category || 'Book'}{isFeatured && ' · Curator’s pick'}
        </div>
        <h3><Link to={details}>{book.title}</Link></h3>
        <p>{book.author}</p>
        <div className="library-book-details">
          <span>{[book.publishYear, book.pageCount > 0 && `${book.pageCount} pages`].filter(Boolean).join(' · ')}</span>
          {book.averageRating > 0 && (
            <span aria-label={`${book.averageRating.toFixed(1)} out of 5`}>
              <PiStarFill aria-hidden="true" /> {book.averageRating.toFixed(1)}
            </span>
          )}
        </div>
        {aiReason && <p className="library-book-reason">{aiReason}{matchScore ? ` · ${matchScore}% match` : ''}</p>}
        <div className="library-book-tools">
          <button type="button" onClick={() => onPreview ? onPreview(book) : setShowModal(true)}><PiEyeBold /> Preview</button>
          {user && <Link to={`/read/${book._id}`}><PiBookOpenBold /> Read</Link>}
          {isAdmin && <details><summary>Manage</summary>
            <Link to={`/books/edit/${book._id}`}>Edit</Link>
            <Link to={`/books/delete/${book._id}`}>Delete</Link>
          </details>}
        </div>
      </div>
      {showModal && <BookModal book={book} onClose={() => setShowModal(false)} />}
    </article>
  );
};

export default BookPinCard;
