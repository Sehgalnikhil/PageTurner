import React, { useState, useEffect, useMemo } from 'react';
import BookPinCard from './BookPinCard';
import EditorialQuoteTile from './EditorialQuoteTile';

/**
 * BooksMasonry — Authentic Pinterest-Style Discovery Waterfall
 *
 * - Distributes books left-to-right across responsive columns (1 to 5 cols)
 * - Supports optional AI semantic match annotations per book
 * - Uses modern CSS sibling-index() stagger cascades & View Transitions
 */
const BooksMasonry = ({ books = [], isCollectionActive = false, aiMatchMap = null }) => {
  const [windowWidth, setWindowWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1200
  );

  useEffect(() => {
    let timeoutId = null;
    const handleResize = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        setWindowWidth(window.innerWidth);
      }, 60);
    };

    window.addEventListener('resize', handleResize);
    return () => {
      clearTimeout(timeoutId);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  const responsiveColumns = useMemo(() => {
    if (windowWidth < 520) return 1;
    if (windowWidth < 780) return 2;
    if (windowWidth < 1120) return 3;
    if (windowWidth < 1440) return 4;
    return 5;
  }, [windowWidth]);

  const columnCount = Math.max(1, Math.min(responsiveColumns, books.length || 1));

  const items = useMemo(() => {
    if (isCollectionActive || books.length < 8) {
      return books.map((book, idx) => ({
        type: 'book',
        book,
        key: book._id || idx,
        isFeatured: Boolean(book.isFeatured),
        index: idx,
      }));
    }

    const list = [];
    let quoteIndex = 0;
    books.forEach((book, idx) => {
      if (idx === 4 || idx === 11 || idx === 18) {
        list.push({ type: 'quote', quoteIndex: quoteIndex++, key: `quote-${quoteIndex}` });
      }

      list.push({
        type: 'book',
        book,
        key: book._id || idx,
        isFeatured: Boolean(book.isFeatured),
        index: idx,
      });
    });
    return list;
  }, [books, isCollectionActive]);

  const columns = useMemo(() => {
    const cols = Array.from({ length: columnCount }, () => []);
    items.forEach((item, index) => {
      cols[index % columnCount].push(item);
    });
    return cols;
  }, [items, columnCount]);

  const containerMaxWidth = useMemo(() => {
    if (columnCount === 1) return 'max-w-[340px]';
    if (columnCount === 2) return 'max-w-[640px]';
    if (columnCount === 3) return 'max-w-[960px]';
    if (columnCount === 4) return 'max-w-[1280px]';
    return 'max-w-[1560px]';
  }, [columnCount]);

  if (!books || books.length === 0) return null;

  return (
    <div className={`w-full mx-auto ${containerMaxWidth} transition-all duration-300`}>
      <div className="flex justify-center items-start gap-5 sm:gap-6">
        {columns.map((colItems, colIdx) => (
          <div
            key={colIdx}
            className="stagger-grid flex-1 min-w-0 max-w-[310px] flex flex-col gap-5 sm:gap-6"
          >
            {colItems.map((item, rowIdx) => {
              if (item.type === 'quote') {
                return (
                  <div
                    key={item.key}
                    style={{ '--stagger-index': Math.min(colIdx + rowIdx * 2, 8) }}
                    className="anim-cascade-in scroll-reveal-card"
                  >
                    <EditorialQuoteTile quoteIndex={item.quoteIndex} />
                  </div>
                );
              }
              const aiMeta = aiMatchMap?.get(item.book._id);
              return (
                <div
                  key={item.key}
                  style={{ '--stagger-index': Math.min(colIdx + rowIdx * 2, 8) }}
                  className="anim-cascade-in scroll-reveal-card"
                >
                  <BookPinCard
                    book={item.book}
                    index={item.index}
                    isFeatured={item.isFeatured}
                    aiReason={aiMeta?.aiReason || null}
                    matchScore={aiMeta?.matchScore || null}
                  />
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};

export default BooksMasonry;
