const BookCoverStack = ({ books, className = '' }) => (
  <div className={`library-cover-stack ${className}`} aria-hidden="true">
    {books.map((slug) => (
      <img key={slug} src={`/images/covers/${slug}.jpg`} alt="" decoding="async" />
    ))}
  </div>
);

export default BookCoverStack;
