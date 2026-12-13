import { useState } from 'react';
import { PiArrowsOut } from 'react-icons/pi';
import { getBookCoverUrl } from '../../utils/imageHelper';

export default function BookCoverStage({ book, onEnlarge }) {
  const [failed, setFailed] = useState(null);
  const image = getBookCoverUrl(book.image, book.title, book.isbn);
  const hasCover = image && failed !== image;
  const jacket = <div className="volume-jacket">
    {hasCover ? <img src={image} alt={`Cover of ${book.title}`} onError={() => setFailed(image)} decoding="async" /> :
      <div className="volume-fallback"><strong>{book.title}</strong><span>{book.author}</span></div>}
  </div>;

  const resetTilt = (event) => {
    event.currentTarget.style.removeProperty('--cover-x');
    event.currentTarget.style.removeProperty('--cover-y');
  };

  return <div className="volume-stage" onPointerMove={(event) => {
    if (event.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    event.currentTarget.style.setProperty('--cover-x', `${y * -10}deg`);
    event.currentTarget.style.setProperty('--cover-y', `${x * 12 - 9}deg`);
  }} onPointerLeave={resetTilt}>
    {onEnlarge && hasCover
      ? <button type="button" className="volume-cover-button" onClick={onEnlarge} aria-label="Enlarge cover">
        {jacket}<span><PiArrowsOut aria-hidden="true" /> View cover</span>
      </button>
      : jacket}
  </div>;
}
