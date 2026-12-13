import BookPinCard from './BookPinCard';

const BooksMasonry = ({ books = [], aiMatchMap = null }) => (
  <div className="library-grid">
    {books.map((book, index) => (
      <BookPinCard
        key={book._id}
        book={book}
        index={index}
        isFeatured={Boolean(book.isFeatured)}
        aiReason={aiMatchMap?.get(book._id)?.aiReason}
        matchScore={aiMatchMap?.get(book._id)?.matchScore}
      />
    ))}
  </div>
);

export default BooksMasonry;
