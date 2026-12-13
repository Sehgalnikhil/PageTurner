import { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PiArrowRightBold, PiArrowUpBold, PiBookOpenBold } from 'react-icons/pi';
import { systemService, bookService } from '../../services/api';
import { ReadingListContext } from '../../context/ReadingListContext';

import { useSiteSettings } from '../../context/useSiteSettings';

const LINKS = [
  ['/', 'Discover'],
  ['/community', 'Community'],
  ['/lists', 'Reading lists'],
  ['/book-dna', 'Book DNA'],
  ['/wrapped', 'Reading Wrapped'],
  ['/reading-desk', 'Reading Desk'],
  ['/pricing', 'Membership'],
];

const MOODS = [
  ['dark-academia', 'Dark academia'],
  ['mind-bending', 'Mind-bending'],
  ['ideas-startups', 'Ideas & craft'],
  ['late-night', 'Late-night reads'],
  ['perspective-shifts', 'New perspectives'],
  ['personal-growth', 'Personal growth'],
];

const QUOTES = [
  ['I have always imagined that Paradise will be a kind of library.', 'Jorge Luis Borges'],
  ['A room without books is like a body without a soul.', 'Cicero'],
  ['Books are mirrors: you only see in them what you already have inside you.', 'Carlos Ruiz Zafón'],
  ['If you only read the books that everyone else is reading, you can only think what everyone else is thinking.', 'Haruki Murakami'],
];

const Footer = () => {
  const { newsletterOpen } = useSiteSettings();
  const [health, setHealth] = useState('');
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('idle');
  const [quoteIndex, setQuoteIndex] = useState(0);
  const { setIsDrawerOpen, readingList } = useContext(ReadingListContext);

  useEffect(() => {
    systemService.getHealth()
      .then(({ data }) => setHealth(data.status === 'healthy' ? 'Online' : 'Degraded'))
      .catch(() => setHealth('Offline'));
  }, []);

  const subscribe = async (event) => {
    event.preventDefault();
    setStatus('saving');
    try {
      await systemService.subscribeToDispatch(email);
      setEmail('');
      setStatus('saved');
    } catch {
      setStatus('error');
    }
  };

  const [quote, author] = QUOTES[quoteIndex];

  return (
    <footer className="library-footer">
      <div className="library-footer-inner">
        <div className="library-footer-grid">
          <div>
            <Link to="/" className="library-brand"><span><PiBookOpenBold aria-hidden="true" /></span>PageTurner</Link>
            <blockquote>“{quote}”<cite>{author}</cite></blockquote>
            <button type="button" onClick={() => setQuoteIndex((index) => (index + 1) % QUOTES.length)}>
              Next quote <PiArrowRightBold aria-hidden="true" />
            </button>
          </div>
          <nav aria-label="Footer navigation">
            <h2>Explore</h2>
            {LINKS.map(([to, label]) => <Link key={to} to={to}>{label}</Link>)}
            <button type="button" onClick={() => setIsDrawerOpen(true)}>My shelf ({readingList?.length || 0})</button>
          </nav>
          <nav aria-label="Reading collections">
            <h2>Collections</h2>
            {MOODS.map(([mood, label]) => <Link key={mood} to={`/?mood=${mood}`}>{label}</Link>)}
            <a href={bookService.getExportCsvUrl()} download>Export catalog CSV</a>
          </nav>
          <form onSubmit={subscribe}>
            <label htmlFor="dispatch-email">Sunday Reading Dispatch</label>
            <div className="library-email">
              <input
                type="email"
                id="dispatch-email"
                placeholder="Email address"
                autoComplete="email"
                value={email}
                required
                disabled={!newsletterOpen}
                maxLength={254}
                onChange={(event) => setEmail(event.target.value)}
              />
              <button type="submit" disabled={!newsletterOpen || status === 'saving'} aria-label="Subscribe">
                <PiArrowRightBold aria-hidden="true" />
              </button>
            </div>
            <p role="status">
              {!newsletterOpen && 'Newsletter signup is temporarily closed.'}
              {newsletterOpen && status === 'saved' && 'You’re on the mailing list.'}
              {newsletterOpen && status === 'error' && 'Couldn’t save your signup. Please try again.'}
              {newsletterOpen && status === 'saving' && 'Saving…'}
            </p>
          </form>
        </div>
        <div className="library-footer-end">
          <small>© {new Date().getFullYear()} PageTurner · Nikhil Sehgal</small>
          <span>{health && `Service ${health.toLowerCase()}`}</span>
          <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            Back to top <PiArrowUpBold aria-hidden="true" />
          </button>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
