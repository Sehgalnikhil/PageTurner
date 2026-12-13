import { PiXBold, PiArrowRightBold, PiPlusBold } from 'react-icons/pi';
import { collections } from '../../data/collections';
import { Link } from 'react-router-dom';

// eslint-disable-next-line react-refresh/only-export-components
export const COLLECTIONS_DATA = [
  {
    id: 'dark-academia',
    title: 'Dark Academia',
    subtitle: 'Gothic obsession & intellectual desire.',
    keywords: ['secret history', 'dorian', 'villains', 'babel', 'crime and punishment', 'frankenstein'],
    fallbackCategory: 'Fiction',
    cover: '/images/covers/the-secret-history.jpg',
  },
  {
    id: 'mind-bending',
    title: 'Mind-Bending Fiction',
    subtitle: 'Dystopias & cosmic curiosity.',
    keywords: ['dune', '1984', 'brave new world', 'fahrenheit', 'klara', 'solitude'],
    fallbackCategory: 'Sci-Fi',
    cover: '/images/covers/dune.jpg',
  },
  {
    id: 'ideas-startups',
    title: 'Ideas & Startups',
    subtitle: 'Business, creativity & world-building ideas.',
    keywords: ['zero to one', 'hard thing', 'startup', 'atomic habits', 'steve jobs', 'thinking, fast', 'good to great'],
    fallbackCategory: 'Non-Fiction',
    cover: '/images/covers/atomic-habits.jpg',
  },
  {
    id: 'perspective-shifts',
    title: 'Perspective Shifts',
    subtitle: 'Philosophy & human experience.',
    keywords: ['meditations', 'meaning', 'sapiens', 'mockingbird', 'metamorphosis', 'thinking'],
    fallbackCategory: 'Non-Fiction',
    cover: '/images/covers/meditations.jpg',
  },
  {
    id: 'late-night',
    title: 'Late-Night Reads',
    subtitle: 'Page-turners read past midnight.',
    keywords: ['great gatsby', 'shadow of the wind', 'norwegian wood', 'bell jar', 'stoner', 'kafka on the shore'],
    fallbackCategory: 'Fiction',
    cover: '/images/covers/norwegian-wood.jpg',
  },
  {
    id: 'personal-growth',
    title: 'Personal Growth & Craft',
    subtitle: 'Habits, mastery & clearer thinking.',
    keywords: ['atomic habits', 'deep work', 'grit', 'mastery', 'alchemist', 'craft', 'art of'],
    fallbackCategory: 'Non-Fiction',
    cover: '/images/covers/the-alchemist.jpg',
  },
];

const CuratedCollectionTiles = ({ selectedMood, onSelectMood, onClearMood }) => (
  <section id="curated-collections" className="library-collection-section">
    <div className="library-section-title">
      <h2>Reading collections</h2>
      <div className="flex flex-wrap gap-4">
        {selectedMood && (
          <button type="button" onClick={onClearMood} className="inline-flex items-center gap-1 text-sm">
            <PiXBold /> Clear selection
          </button>
        )}
        <Link to="/books/create"><PiPlusBold /> Add book</Link>
      </div>
    </div>
    <div className="library-collection-grid">
      {COLLECTIONS_DATA.map((collection) => (
        <button
          key={collection.id}
          type="button"
          aria-pressed={selectedMood?.id === collection.id}
          onClick={() => onSelectMood(collection)}
        >
          <img src={collections.find((item) => item.id === collection.id)?.image || collection.cover} alt="" loading="lazy" />
          <span>
            <strong>{collection.title}</strong>
            <small>{collection.subtitle}</small>
          </span>
          <PiArrowRightBold className="library-collection-arrow" aria-hidden="true" />
        </button>
      ))}
    </div>
  </section>
);

export default CuratedCollectionTiles;
