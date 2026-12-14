import { useCallback, useContext, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  PiArrowClockwise, PiArrowDown, PiBooks, PiChartBar, PiCheck, PiClipboardText,
  PiFlag, PiMegaphone, PiPlus, PiShieldCheck, PiSlidersHorizontal, PiUsers,
} from 'react-icons/pi';
import { useSnackbar } from 'notistack';
import Navbar from '../components/Navbar';
import { CommunityDialog, CommunityState } from '../components/community/CommunityUI';
import { dateLabel, errorMessage, useCommunityResource } from '../components/community/communityData';
import { AuthContext } from '../context/AuthContext';
import { adminService, bookService } from '../services/api';
import { getBookCoverUrl } from '../utils/imageHelper';
import { useLiveStream } from '../utils/liveEvents';

const SECTIONS = [
  ['overview', 'Overview', PiChartBar],
  ['catalog', 'Catalog', PiBooks],
  ['accounts', 'Accounts', PiUsers],
  ['reviews', 'Reviews', PiCheck],
  ['moderation', 'Community', PiFlag],
  ['broadcast', 'Broadcast', PiMegaphone],
  ['operations', 'Operations', PiSlidersHorizontal],
  ['audit', 'Audit trail', PiClipboardText],
];

const MODERATION = [
  ['posts', 'Discussions'], ['rooms', 'Rooms'], ['marginalia', 'Marginalia'],
  ['lists', 'Reading lists'], ['debates', 'Debates'], ['studio', 'Studio'], ['activity', 'Activity feed'],
];

const LABELS = {
  communityReadOnly: ['Community read-only', 'Pauses member posts, replies, votes, and room actions.'],
  studioReadOnly: ['Studio read-only', 'Pauses new Studio submissions and votes for readers.'],
  newsletterOpen: ['Newsletter signup', 'Accept new email subscriptions from the footer.'],
};

function useConsoleResource(load) {
  const state = useCommunityResource(load);
  useLiveStream({
    'admin:changed': () => state.refresh(true),
    'book:created': () => state.refresh(true),
    'user:registered': () => state.refresh(true),
    'post:created': () => state.refresh(true),
    'review:added': () => state.refresh(true),
  });
  return state;
}

function useAdminAction(refresh) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { enqueueSnackbar } = useSnackbar();

  const run = async (operation, success, onSuccess) => {
    setBusy(true);
    setError('');
    try {
      const result = await operation();
      onSuccess?.(result);
      const msg = typeof success === 'function' ? success(result) : success;
      if (msg) enqueueSnackbar(msg, { variant: result?.data?.fallback ? 'warning' : 'success' });
      await refresh?.(true);
    } catch (failure) {
      setError(errorMessage(failure, 'The operation could not be completed.'));
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run, clearError: () => setError('') };
}

function AdminError({ text }) {
  return text ? <p role="alert" className="admin-error">{text}</p> : null;
}

function Surface({ state, children }) {
  return <>
    <CommunityState status={state.status} retry={state.refresh} error="Could not load this section." />
    {state.status === 'ready' && state.data && children(state.data)}
  </>;
}

function SectionHead({ title, description, children }) {
  return <header className="admin-section-head">
    <div><h2>{title}</h2><p>{description}</p></div>
    {children && <div className="admin-head-actions">{children}</div>}
  </header>;
}

function AdminTable({ headings, children, empty = false }) {
  return <div className="admin-table-frame">
    <table className="admin-table">
      <thead><tr>{headings.map((heading, index) => <th key={index} scope="col">{heading}</th>)}</tr></thead>
      <tbody>{empty ? <tr><td className="admin-empty" colSpan={headings.length}>No records match this view.</td></tr> : children}</tbody>
    </table>
  </div>;
}

function Pagination({ page, pages, setPage }) {
  if (!pages || (pages === 1 && page === 1)) return null;
  return <div className="admin-pagination">
    <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
    <span>Page {page} of {pages}</span>
    <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
  </div>;
}

function Time({ value }) {
  return value ? <time dateTime={value} title={new Date(value).toLocaleString()}>{dateLabel(value)}</time> : '—';
}

function Overview({ onNavigate }) {
  const state = useConsoleResource(adminService.getStats);
  return <>
    <SectionHead title="Overview" description="Catalog health, reader engagement, membership telemetry, and recent activity.">
      <button type="button" onClick={() => state.refresh()}><PiArrowClockwise /> Refresh</button>
    </SectionHead>
    <Surface state={state}>{({ stats, system, recentBooks, recentUsers, recentReviews }) => {
      const community = stats.community || {};
      const planBreakdown = stats.planBreakdown || {};
      const histogram = stats.ratingHistogram || {};
      const ratingMax = Math.max(1, ...[5, 4, 3, 2, 1].map((star) => histogram[star] || 0));
      const formatUptime = (secs = 0) => {
        const h = Math.floor(secs / 3600);
        const m = Math.floor((secs % 3600) / 60);
        return h > 0 ? `${h}h ${m}m` : `${m}m ${secs % 60}s`;
      };

      return <>
        <div className="admin-metrics">
          {[
            ['Books', Number(stats.totalBooks || 0).toLocaleString(), 'catalog'],
            ['Accounts', Number(stats.totalUsers || 0).toLocaleString(), 'accounts'],
            ['Reviews', Number(stats.totalReviews || 0).toLocaleString(), 'reviews'],
            ['Avg rating', `${stats.averageRating || 0} / 5`, 'reviews'],
            ['Paid patrons', Number(stats.paidUsersCount || 0).toLocaleString(), 'accounts'],
            ['Revenue (INR)', `₹${Number(stats.totalRevenueINR || 0).toLocaleString()}`, 'accounts'],
            ['Salon posts', Number(community.posts || 0).toLocaleString(), 'overview'],
            ['Audit events', Number(stats.totalAuditLogs || 0).toLocaleString(), 'audit'],
          ].map(([label, value, tab]) => (
            <button type="button" className="admin-stat" key={label} onClick={() => onNavigate(tab)}><span>{label}</span><strong>{value}</strong></button>
          ))}
        </div>
        <div className="admin-columns">
          <section className="admin-panel"><h3>Catalog by genre</h3>
            {stats.categoryDistribution.length ? (() => {
              const max = Math.max(...stats.categoryDistribution.map((item) => item.count));
              return <ul className="admin-meters">{stats.categoryDistribution.slice(0, 10).map(({ category, count }) => (
                <li key={category}><span>{category}</span><meter max={max} value={count} aria-label={category} /><strong>{count}</strong></li>
              ))}</ul>;
            })() : <p>No catalog books yet.</p>}
          </section>

          <section className="admin-panel"><h3>Rating distribution</h3>
            {stats.totalReviews > 0 ? (
              <ul className="admin-meters">
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = histogram[star] || 0;
                  return (
                    <li key={star}>
                      <span>{star} ★</span>
                      <meter max={ratingMax} value={count} aria-label={`${star} star reviews`} />
                      <strong>{count}</strong>
                    </li>
                  );
                })}
              </ul>
            ) : <p>No reader reviews yet.</p>}
          </section>

          <section className="admin-panel"><h3>Membership &amp; billing</h3>
            <dl className="admin-data-list">
              <div><dt>Free readers</dt><dd>{planBreakdown.free ?? 0}</dd></div>
              <div><dt>Sanctuary Patron</dt><dd>{planBreakdown.patron ?? 0}</dd></div>
              <div><dt>Grand Curator</dt><dd>{planBreakdown.curator ?? 0}</dd></div>
              <div><dt>Admin accounts</dt><dd>{stats.adminUsersCount ?? 0}</dd></div>
              <div><dt>Suspended</dt><dd>{stats.suspendedUsersCount ?? 0}</dd></div>
              <div><dt>Completed orders</dt><dd>{stats.completedTransactions ?? 0}</dd></div>
            </dl>
          </section>

          <section className="admin-panel"><h3>Community pulse</h3>
            <dl className="admin-data-list">
              <div><dt>Reading parlours</dt><dd>{community.parlours ?? 0}</dd></div>
              <div><dt>Salon posts</dt><dd>{community.posts ?? 0}</dd></div>
              <div><dt>Curated lists</dt><dd>{community.lists ?? 0}</dd></div>
              <div><dt>Marginalia notes</dt><dd>{community.marginalia ?? 0}</dd></div>
              <div><dt>Reader activities</dt><dd>{community.activities ?? 0}</dd></div>
              <div><dt>Dispatch subscribers</dt><dd>{community.subscribers ?? 0}</dd></div>
            </dl>
          </section>

          <section className="admin-panel"><h3>Top rated books</h3>
            <ul className="admin-compact-list">
              {(stats.topRatedBooks || []).map((book) => (
                <li key={book._id}>
                  <Link to={`/books/details/${book._id}`}>{book.title}</Link>
                  <span>{book.averageRating} ★ ({book.reviewsCount})</span>
                </li>
              ))}
            </ul>
            {!(stats.topRatedBooks || []).length && <p>No rated books yet.</p>}
          </section>

          <section className="admin-panel"><h3>Runtime telemetry</h3>
            <dl className="admin-data-list">
              <div><dt>Database</dt><dd>{system.dbState}</dd></div>
              <div><dt>Uptime</dt><dd>{formatUptime(system.uptimeSeconds)}</dd></div>
              <div><dt>Node.js</dt><dd>{system.nodeVersion}</dd></div>
              <div><dt>Memory in use</dt><dd>{system.memoryHeapUsedMB} / {system.memoryHeapTotalMB} MB</dd></div>
              <div><dt>Razorpay</dt><dd>{system.razorpayConfigured ? 'Configured' : 'Unavailable'}</dd></div>
              <div><dt>Email delivery</dt><dd>{system.emailConfigured ? 'Configured' : 'Unavailable'}</dd></div>
            </dl>
          </section>

          <section className="admin-panel"><h3>New books</h3>
            <ul className="admin-compact-list">{recentBooks.map((book) => <li key={book._id}><Link to={`/books/details/${book._id}`}>{book.title}</Link><Time value={book.createdAt} /></li>)}</ul>
            {!recentBooks.length && <p>No books yet.</p>}
          </section>

          <section className="admin-panel"><h3>Recent activity</h3>
            <ul className="admin-compact-list">
              {recentUsers.slice(0, 3).map((user) => <li key={user._id}><span>{user.username} registered</span><Time value={user.createdAt} /></li>)}
              {recentReviews.slice(0, 3).map((item) => <li key={item.reviewId}><span>{item.rating}/5 · {item.bookTitle}</span><Time value={item.createdAt} /></li>)}
            </ul>
            {!recentUsers.length && !recentReviews.length && <p>No recent account or review activity.</p>}
          </section>
        </div>
      </>;
    }}</Surface>
  </>;
}

const BOOK_EDITOR = [
  ['title', 'Title'], ['author', 'Author'], ['publishYear', 'Publication year', 'number'], ['pageCount', 'Page count', 'number'],
  ['category', 'Genre'], ['language', 'Language'], ['isbn', 'ISBN'], ['image', 'Cover URL'], ['ebookUrl', 'Ebook URL'],
];

function BookEditor({ book, action, onClose }) {
  return <CommunityDialog title={book ? 'Edit book' : 'Add book'} onClose={onClose}>
    <form className="comm-form admin-form" onSubmit={(event) => {
      event.preventDefault();
      const entry = Object.fromEntries(new FormData(event.currentTarget));
      entry.isFeatured = entry.isFeatured === 'on';
      entry.publishYear = Number(entry.publishYear);
      entry.pageCount = Number(entry.pageCount || 0);
      action.run(() => book ? adminService.quickEditBook(book._id, entry) : adminService.createBook(entry),
        book ? 'Book updated.' : 'Book added.', onClose);
    }}>
      <div className="admin-form-grid">
        {BOOK_EDITOR.map(([field, label, type]) => <label key={field}>{label}
          <input name={field} type={type || 'text'} required={['title', 'author', 'publishYear'].includes(field)}
            defaultValue={book?.[field] ?? ''} placeholder={field.endsWith('Url') || field === 'image' ? 'https://… or /uploads/…' : undefined} />
        </label>)}
        <label>Ebook format<select name="ebookFormat" defaultValue={book?.ebookFormat || 'none'}>
          {['none', 'epub', 'pdf', 'excerpt'].map((option) => <option key={option}>{option}</option>)}
        </select></label>
        <label>License<select name="licenseType" defaultValue={book?.licenseType || 'public-domain'}>
          {['public-domain', 'licensed', 'user-uploaded'].map((option) => <option key={option}>{option}</option>)}
        </select></label>
      </div>
      <label>Description<textarea name="description" rows={4} defaultValue={book?.description} /></label>
      <label className="admin-checkbox"><input name="isFeatured" type="checkbox" defaultChecked={book?.isFeatured} /> Featured in the catalog</label>
      <AdminError text={action.error} />
      <div className="comm-dialog-actions"><button type="button" onClick={onClose}>Cancel</button>
        <button className="comm-primary" type="submit" disabled={action.busy}>{action.busy ? 'Saving…' : 'Save book'}</button>
      </div>
    </form>
  </CommunityDialog>;
}

function Confirm({ title, text, action, onClose, onConfirm, label = 'Delete', typed = '' }) {
  const [confirmation, setConfirmation] = useState('');
  return <CommunityDialog title={title} onClose={onClose}>
    <form className="comm-form" onSubmit={(event) => { event.preventDefault(); if (!typed || confirmation === typed) onConfirm(); }}>
      <p>{text}</p>
      {typed && <label>Type {typed} to confirm<input value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="off" /></label>}
      <AdminError text={action.error} />
      <div className="comm-dialog-actions"><button type="button" onClick={onClose}>Cancel</button>
        <button type="submit" className="comm-danger" disabled={action.busy || Boolean(typed && confirmation !== typed)}>{label}</button>
      </div>
    </form>
  </CommunityDialog>;
}

function Catalog() {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('createdAt');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState([]);
  const [editor, setEditor] = useState(null);
  const [deletion, setDeletion] = useState([]);
  const [genreForm, setGenreForm] = useState(false);
  const load = useCallback(() => bookService.getAll({ page, limit: 20, search: query, sortBy: sort }, { fresh: true }), [page, query, sort]);
  const state = useConsoleResource(load);
  const action = useAdminAction(state.refresh);
  const clear = () => { setSelected([]); setDeletion([]); setGenreForm(false); setEditor(null); };
  const done = () => { clear(); action.clearError(); };

  return <>
    <SectionHead title="Catalog" description="Manage editions, covers, ebook files, and featured placements.">
      <button className="comm-primary" type="button" onClick={() => { action.clearError(); setEditor({ book: null }); }}><PiPlus /> Add book</button>
    </SectionHead>
    <div className="admin-filters">
      <input aria-label="Search catalog" placeholder="Search titles, authors, or ISBNs" type="search" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); setSelected([]); }} />
      <select aria-label="Sort catalog" value={sort} onChange={(event) => { setSort(event.target.value); setPage(1); setSelected([]); }}>
        <option value="createdAt">Newest</option><option value="title-asc">Title A–Z</option><option value="rating-desc">Highest rated</option>
      </select>
      {selected.length > 0 && <>
        <button type="button" onClick={() => setGenreForm(true)}>Change genre ({selected.length})</button>
        <button type="button" onClick={() => setDeletion(selected)}>Delete selected</button>
      </>}
    </div>
    {!editor && !deletion.length && !genreForm && <AdminError text={action.error} />}
    <Surface state={state}>{({ data: books, totalPages }) => <>
      <AdminTable headings={[<input key="select-all" type="checkbox" aria-label="Select all visible books" checked={books.length > 0 && books.every((book) => selected.includes(book._id))}
        onChange={(event) => setSelected(event.target.checked ? books.map((book) => book._id) : [])} />, 'Book', 'Genre', 'Edition', 'Actions']} empty={!books.length}>
        {books.map((book) => <tr key={book._id}>
          <td><input type="checkbox" aria-label={`Select ${book.title}`} checked={selected.includes(book._id)} onChange={(event) => setSelected((ids) => event.target.checked ? [...ids, book._id] : ids.filter((id) => id !== book._id))} /></td>
          <td><div className="admin-book-title"><img src={getBookCoverUrl(book.image, book.title, book.isbn) || undefined} alt="" /><div><Link to={`/books/details/${book._id}`}>{book.title}</Link><small>{book.author}</small></div></div></td>
          <td>{book.category}</td><td>{book.publishYear}{book.ebookUrl && <span className="admin-tag">{book.ebookFormat.toUpperCase()}</span>}</td>
          <td><div className="admin-row-actions">
            <button aria-pressed={Boolean(book.isFeatured)} type="button" disabled={action.busy} onClick={() => action.run(() => adminService.toggleFeatureBook(book._id), 'Featured status updated.')}>{book.isFeatured ? 'Featured' : 'Feature'}</button>
            <button type="button" onClick={() => { action.clearError(); setEditor({ book }); }}>Edit</button>
            <Link to={`/books/edit/${book._id}`}>Upload cover</Link>
            <button type="button" onClick={() => { action.clearError(); setDeletion([book._id]); }}>Delete</button>
          </div></td>
        </tr>)}
      </AdminTable>
      <Pagination page={page} pages={totalPages} setPage={(value) => { setPage(value); setSelected([]); }} />
    </>}</Surface>
    {editor && <BookEditor book={editor.book} action={action} onClose={done} />}
    {deletion.length > 0 && <Confirm title={`Delete ${deletion.length === 1 ? 'this book' : `${deletion.length} books`}?`} text="The selected books will be removed from the public catalog."
      action={action} onClose={done} onConfirm={() => action.run(() => adminService.bulkDeleteBooks(deletion), 'Catalog updated.', clear)} />}
    {genreForm && <CommunityDialog title="Change selected books’ genre" onClose={done}><form className="comm-form" onSubmit={(event) => {
      event.preventDefault();
      const value = new FormData(event.currentTarget).get('category');
      action.run(() => adminService.bulkUpdateCategory(selected, value), 'Genre updated.', clear);
    }}><label>Genre<input name="category" required maxLength={100} /></label><AdminError text={action.error} />
      <button type="submit" className="comm-primary" disabled={action.busy}>Apply to selection</button>
    </form></CommunityDialog>}
  </>;
}

function AccountEditor({ account, self, action, onClose }) {
  return <CommunityDialog title={`Manage ${account.username}`} onClose={onClose}>
    <form className="comm-form admin-form" onSubmit={(event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const payload = {
        adminPlanOverride: data.get('adminPlanOverride') || null, bio: data.get('bio'),
        readingGoal: Number(data.get('readingGoal')), sanctuaryXp: Number(data.get('sanctuaryXp')),
        badges: String(data.get('badges')).split(',').map((badge) => badge.trim()).filter(Boolean),
      };
      if (!self) {
        payload.role = data.get('role');
        payload.suspended = data.has('suspended');
        payload.revokeSessions = data.has('revokeSessions');
      }
      action.run(() => adminService.updateAccount(account._id, payload), 'Account updated.', onClose);
    }}>
      <p>{account.email}</p>
      <div className="admin-form-grid">
        <label>Role<select name="role" defaultValue={account.role} disabled={self}><option value="user">Reader</option><option value="admin">Administrator</option></select></label>
        <label>Membership access<select name="adminPlanOverride" defaultValue={account.adminPlanOverride || ''}>
          <option value="">Use billing plan ({account.plan || 'free'})</option><option value="free">Free</option>
          <option value="patron">Patron</option><option value="curator">Curator</option>
        </select></label>
        <label>Reading goal<input type="number" name="readingGoal" min="1" max="10000" required defaultValue={account.readingGoal || 24} /></label>
        <label>Reading XP<input type="number" name="sanctuaryXp" min="0" max="10000000" required defaultValue={account.sanctuaryXp ?? 0} /></label>
      </div>
      <label>Public bio<textarea rows={3} name="bio" maxLength={1000} defaultValue={account.bio} /></label>
      <label>Badges, comma-separated<input name="badges" defaultValue={account.badges?.join(', ')} /></label>
      {!self && <>
        <label className="admin-checkbox"><input type="checkbox" name="suspended" defaultChecked={Boolean(account.suspendedAt)} /> Suspend access</label>
        <label className="admin-checkbox"><input type="checkbox" name="revokeSessions" /> Sign out all active sessions</label>
      </>}
      <AdminError text={action.error} />
      <div className="comm-dialog-actions"><button type="button" onClick={onClose}>Cancel</button><button type="submit" className="comm-primary" disabled={action.busy}>Save account</button></div>
    </form>
  </CommunityDialog>;
}

function Accounts() {
  const { user } = useContext(AuthContext);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [editor, setEditor] = useState(null);
  const [remove, setRemove] = useState(null);
  const [mail, setMail] = useState(null);
  const load = useCallback(() => adminService.getUsers({ search, role }), [search, role]);
  const state = useConsoleResource(load);
  const action = useAdminAction(state.refresh);
  const self = (item) => item._id === (user?._id || user?.id);
  const close = () => { setEditor(null); setRemove(null); setMail(null); action.clearError(); };
  return <>
    <SectionHead title="Accounts" description="Manage reader profiles, administrator roles, sessions, and membership access." />
    <div className="admin-filters">
      <input type="search" aria-label="Search accounts" placeholder="Search names or emails" value={search} onChange={(event) => setSearch(event.target.value)} />
      <select aria-label="Filter roles" value={role} onChange={(event) => setRole(event.target.value)}><option value="">All roles</option><option value="user">Readers</option><option value="admin">Administrators</option></select>
    </div>
    <Surface state={state}>{({ users }) => <AdminTable headings={['Account', 'Role', 'Access', 'Joined', 'Actions']} empty={!users.length}>
      {users.map((item) => <tr key={item._id}><td><strong>{item.username}</strong><small>{item.email}</small></td>
        <td>{item.role === 'admin' ? 'Administrator' : 'Reader'}</td>
        <td>{item.suspendedAt ? <span className="admin-tag" data-tone="warning">Suspended</span> : item.adminPlanOverride || item.plan || 'free'}</td>
        <td><Time value={item.createdAt} /></td>
        <td><div className="admin-row-actions"><button type="button" onClick={() => setEditor(item)}>Manage</button>
          <button type="button" onClick={() => setMail(item)}>Welcome email</button>
          {!self(item) && <button type="button" onClick={() => setRemove(item)}>Delete</button>}</div></td>
      </tr>)}
    </AdminTable>}</Surface>
    {editor && <AccountEditor account={editor} self={self(editor)} action={action} onClose={close} />}
    {remove && <Confirm title="Delete account?" text={`${remove.username} will lose access to PageTurner. Public contributions can be moderated separately.`}
      typed="DELETE" action={action} onClose={close} onConfirm={() => action.run(() => adminService.deleteUser(remove._id), 'Account deleted.', close)} />}
    {mail && <Confirm title="Send welcome email?" text={`Send a welcome email to ${mail.email}.`} label="Send email" action={action} onClose={close}
      onConfirm={() => action.run(() => adminService.sendWelcomeEmail(mail._id), (res) => res?.data?.message || 'The mail server accepted the email.', close)} />}
  </>;
}

function Reviews() {
  const state = useConsoleResource(adminService.getReviews);
  const [search, setSearch] = useState('');
  const [rating, setRating] = useState('');
  const [selection, setSelection] = useState([]);
  const [remove, setRemove] = useState([]);
  const action = useAdminAction(state.refresh);
  const close = () => { setRemove([]); action.clearError(); };
  return <>
    <SectionHead title="Reviews" description="Find and moderate catalog reviews. Public ratings are recalculated after removal." />
    <div className="admin-filters">
      <input type="search" aria-label="Search reviews" placeholder="Search review text, titles, or readers" value={search} onChange={(event) => { setSearch(event.target.value); setSelection([]); }} />
      <select aria-label="Filter rating" value={rating} onChange={(event) => { setRating(event.target.value); setSelection([]); }}>
        <option value="">All ratings</option>{[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} / 5</option>)}
      </select>
      {selection.length > 0 && <button type="button" onClick={() => setRemove(selection)}>Delete selected ({selection.length})</button>}
    </div>
    <Surface state={state}>{({ reviews }) => {
      const visible = reviews.filter((review) => (!rating || review.rating === Number(rating))
        && [review.bookTitle, review.username, review.comment].some((value) => value?.toLowerCase().includes(search.toLowerCase().trim())));
      return <AdminTable headings={['Select', 'Book and reader', 'Rating', 'Review', 'Actions']} empty={!visible.length}>
        {visible.map((review) => <tr key={review.reviewId}>
          <td><input type="checkbox" aria-label={`Select review by ${review.username}`} checked={selection.some((item) => item.reviewId === review.reviewId)}
            onChange={(event) => setSelection((items) => event.target.checked ? [...items, review] : items.filter((item) => item.reviewId !== review.reviewId))} /></td>
          <td><Link to={`/books/details/${review.bookId}`}>{review.bookTitle}</Link><small>{review.username}</small></td>
          <td>{review.rating}/5</td><td className="admin-review-text">{review.comment || 'Rating only'}</td>
          <td><button type="button" onClick={() => setRemove([review])}>Remove</button></td>
        </tr>)}
      </AdminTable>;
    }}</Surface>
    {remove.length > 0 && <Confirm title={`Remove ${remove.length} ${remove.length === 1 ? 'review' : 'reviews'}?`}
      text="The reviews will be removed and affected book ratings will update." action={action} onClose={close}
      onConfirm={() => action.run(() => adminService.bulkDeleteReviews(remove.map(({ bookId, reviewId }) => ({ bookId, reviewId }))), 'Reviews removed.', () => { setRemove([]); setSelection([]); })} />}
  </>;
}

const ROOM_FIELDS = [['title', 'Room name'], ['desc', 'Description'], ['category', 'Genre'], ['currentBook', 'Current book'], ['currentBookAuthor', 'Current author'], ['prompt', 'Discussion prompt'], ['meetingTime', 'Meeting time']];
const DEBATE_FIELDS = [['topic', 'Topic'], ['book', 'Book'], ['motion', 'Motion'], ['context', 'Context'], ['thesisLabel', 'Thesis'], ['antithesisLabel', 'Antithesis']];

function Moderation() {
  const [kind, setKind] = useState('posts');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [edit, setEdit] = useState(null);
  const [remove, setRemove] = useState(null);
  const [replies, setReplies] = useState(null);
  const load = useCallback(() => adminService.getModeration(kind, { search, page }), [kind, search, page]);
  const state = useConsoleResource(load);
  const action = useAdminAction(state.refresh);
  const close = () => { setEdit(null); setRemove(null); setReplies(null); action.clearError(); };
  const title = (record) => record.title || record.topic || record.content || record.annotation || record.targetTitle || record.book?.title || record.kind;
  return <>
    <SectionHead title="Community moderation" description="Manage rooms and public content across discussions, reader lists, debates, and Studio.">
      {kind === 'debates' && <button type="button" className="comm-primary" onClick={() => setEdit({})}><PiPlus /> Create debate</button>}
    </SectionHead>
    <div className="admin-filters">
      <select aria-label="Content type" value={kind} onChange={(event) => { setKind(event.target.value); setPage(1); setSearch(''); }}>
        {MODERATION.map(([id, label]) => <option value={id} key={id}>{label}</option>)}
      </select>
      <input type="search" aria-label="Search community content" placeholder="Search selected content" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
    </div>
    <Surface state={state}>{({ items, pages }) => <>
      <AdminTable headings={['Content', 'By / in', 'Created', 'Actions']} empty={!items.length}>
        {items.map((item) => <tr key={item._id}><td className="admin-review-text"><strong>{title(item)}</strong>
          <small>{item.archivedAt ? 'Archived' : item.active ? 'Published debate' : item.kind || item.type || ''}</small></td>
          <td>{item.author || item.ownerName || item.actorName || item.curator || '—'}<small>{item.parlourTitle || item.room}</small></td>
          <td><Time value={item.createdAt} /></td>
          <td><div className="admin-row-actions">
            {kind === 'rooms' && <Link to={`/community/parlour/${item.slug}`}>Open</Link>}
            {kind === 'posts' && <Link to={`/community?post=${item._id}`}>Open</Link>}
            {['rooms', 'debates'].includes(kind) && <button type="button" onClick={() => setEdit(item)}>Edit</button>}
            {kind === 'posts' && item.commentsList?.length > 0 && <button type="button" onClick={() => setReplies(item)}>Replies ({item.commentsList.length})</button>}
            <button type="button" onClick={() => setRemove(item)}>{kind === 'rooms' ? item.archivedAt ? 'Restore' : 'Archive' : 'Remove'}</button>
          </div></td>
        </tr>)}
      </AdminTable>
      <Pagination page={page} pages={pages} setPage={setPage} />
    </>}</Surface>
    {edit && <CommunityDialog title={edit._id ? kind === 'rooms' ? 'Edit room' : 'Edit debate' : 'Create debate'} onClose={close}>
      <form className="comm-form" onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const payload = Object.fromEntries(form);
        if (kind === 'debates') payload.active = form.has('active');
        action.run(async () => {
          if (edit._id) return adminService.updateModeration(kind, edit._id, payload);
          const { data } = await adminService.createDebate(payload);
          if (payload.active) await adminService.updateModeration(kind, data.id, { active: true });
        }, 'Community content saved.', close);
      }}>
        <div className="admin-form-grid">{(kind === 'rooms' ? ROOM_FIELDS : DEBATE_FIELDS).map(([field, label]) => (
          <label key={field}>{label}<input name={field} defaultValue={edit[field]} maxLength={1200} required={['title', 'topic', 'book', 'motion'].includes(field)} /></label>
        ))}</div>
        {kind === 'debates' && <label className="admin-checkbox"><input type="checkbox" name="active" defaultChecked={edit.active} /> Publish as the active debate</label>}
        <AdminError text={action.error} />
        <button type="submit" className="comm-primary" disabled={action.busy}>Save changes</button>
      </form>
    </CommunityDialog>}
    {remove && <Confirm title={kind === 'rooms' ? remove.archivedAt ? 'Restore room?' : 'Archive room?' : 'Remove this content?'}
      text={kind === 'rooms' ? 'Room visibility and access will update immediately.' : 'The selected item will be removed from public views.'}
      action={action} onClose={close} label={kind === 'rooms' ? remove.archivedAt ? 'Restore' : 'Archive' : 'Remove'}
      onConfirm={() => action.run(() => kind === 'rooms' ? adminService.updateModeration(kind, remove._id, { archived: !remove.archivedAt }) : adminService.deleteModeration(kind, remove._id), 'Moderation applied.', close)} />}
    {replies && <CommunityDialog title="Discussion replies" onClose={close}>
      <AdminError text={action.error} />
      <ul className="admin-compact-list">{replies.commentsList.map((item) => <li key={item._id}><span><strong>{item.author}</strong><br />{item.text}</span>
        <button type="button" disabled={action.busy} onClick={() => action.run(() => adminService.deleteReply(replies._id, item._id), 'Reply removed.', () => {
          setReplies((current) => ({ ...current, commentsList: current.commentsList.filter((reply) => reply._id !== item._id) }));
        })}>Remove reply</button></li>)}</ul>
    </CommunityDialog>}
  </>;
}

function Broadcast() {
  const state = useConsoleResource(adminService.getAnnouncement);
  const action = useAdminAction(state.refresh);
  const [draft, setDraft] = useState(null);
  const announcement = draft || state.data?.announcement;
  const field = (name, value) => setDraft((current) => ({ ...(current || state.data.announcement), [name]: value }));
  return <>
    <SectionHead title="Site broadcast" description="Publish or hide the announcement shown across PageTurner." />
    <Surface state={state}>{() => announcement && <div className="admin-columns">
      <form className="admin-panel comm-form" onSubmit={(event) => {
        event.preventDefault();
        action.run(() => adminService.updateAnnouncement(announcement), 'Announcement saved.', () => setDraft(null));
      }}>
        <label className="admin-checkbox"><input type="checkbox" checked={announcement.active} onChange={(event) => field('active', event.target.checked)} /> Publish site-wide</label>
        <label>Announcement<input maxLength={250} value={announcement.text || ''} onChange={(event) => field('text', event.target.value)} required={announcement.active} /></label>
        <label>Supporting text<textarea rows={3} maxLength={350} value={announcement.subtext || ''} onChange={(event) => field('subtext', event.target.value)} /></label>
        <label>Badge<input maxLength={70} value={announcement.badge || ''} onChange={(event) => field('badge', event.target.value)} /></label>
        <label>Link<input value={announcement.link || ''} placeholder="/community or https://…" onChange={(event) => field('link', event.target.value)} /></label>
        <label>Tone<select value={announcement.tone} onChange={(event) => field('tone', event.target.value)}><option value="burgundy">Burgundy</option><option value="amber">Amber</option><option value="midnight">Midnight</option></select></label>
        <AdminError text={action.error} /><button className="comm-primary" type="submit" disabled={action.busy}>Save broadcast</button>
      </form>
      <section className="admin-panel"><h3>Preview</h3>
        {announcement.active ? <div className="admin-broadcast-preview" data-tone={announcement.tone}><strong>{announcement.badge || 'Announcement'}</strong><span>{announcement.text}</span><small>{announcement.subtext}</small>{announcement.link && <small>Link · {announcement.link}</small>}</div> : <p>The banner is hidden.</p>}
      </section>
    </div>}</Surface>
  </>;
}

function Operations() {
  const [subscriberPage, setSubscriberPage] = useState(1);
  const [transactionPage, setTransactionPage] = useState(1);
  const [pendingSetting, setPendingSetting] = useState(null);
  const load = useCallback(() => adminService.getOperations({ subscriberPage, transactionPage }), [subscriberPage, transactionPage]);
  const state = useConsoleResource(load);
  const action = useAdminAction(state.refresh);
  const [remove, setRemove] = useState(null);
  const toggleSetting = async (key, checked) => {
    setPendingSetting({ key, checked });
    await action.run(() => adminService.updateSiteSettings({ [key]: checked }), 'Site setting updated.');
    setPendingSetting(null);
  };
  const download = async () => {
    const { data } = await adminService.downloadBackup();
    const url = URL.createObjectURL(data);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'pageturner-catalog-snapshot.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <>
    <SectionHead title="Operations" description="Control site availability, manage newsletter signups, and inspect provider-recorded payments.">
      <button type="button" disabled={action.busy} onClick={() => action.run(download, 'Catalog snapshot downloaded.')}><PiArrowDown /> Export catalog snapshot</button>
    </SectionHead>
    {!remove && <AdminError text={action.error} />}
    <Surface state={state}>{({ settings, subscribers, transactions, subscriberCount, transactionCount, subscriberPages, transactionPages }) => <>
      <section className="admin-panel admin-space"><h3>Live site controls</h3>
        <ul className="admin-compact-list">{Object.entries(LABELS).map(([key, [label, description]]) => <li key={key}>
          <label className="admin-setting"><input type="checkbox" checked={pendingSetting?.key === key ? pendingSetting.checked : settings[key]} disabled={action.busy}
            onChange={(event) => toggleSetting(key, event.target.checked)} />
            <span><strong>{label}</strong><small>{description}</small></span></label>
        </li>)}</ul>
      </section>
      <section className="admin-space"><h3>Subscribers · {subscriberCount}</h3>
        <AdminTable headings={['Email', 'Subscribed', 'Actions']} empty={!subscribers.length}>
          {subscribers.map((item) => <tr key={item._id}><td>{item.email}</td><td><Time value={item.subscribedAt} /></td><td><button type="button" onClick={() => setRemove(item)}>Unsubscribe</button></td></tr>)}
        </AdminTable>
        <Pagination page={subscriberPage} pages={subscriberPages} setPage={setSubscriberPage} />
      </section>
      <section className="admin-space"><h3>Transactions · {transactionCount}</h3>
        <AdminTable headings={['Account', 'Provider', 'Amount', 'Status', 'Date']} empty={!transactions.length}>
          {transactions.map((item) => <tr key={item._id}><td>{item.userId?.username || 'Unavailable account'}</td><td>{item.provider}</td>
            <td>{item.amount} {item.currency}</td><td><span className="admin-tag">{item.status}</span></td><td><Time value={item.createdAt} /></td></tr>)}
        </AdminTable>
        <Pagination page={transactionPage} pages={transactionPages} setPage={setTransactionPage} />
      </section>
    </>}</Surface>
    {remove && <Confirm title="Unsubscribe reader?" text={`${remove.email} will be removed from the mailing list.`} label="Unsubscribe"
      action={action} onClose={() => { setRemove(null); action.clearError(); }} onConfirm={() => action.run(() => adminService.removeSubscriber(remove._id), 'Subscriber removed.', () => setRemove(null))} />}
  </>;
}

function Audit() {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const load = useCallback(() => adminService.getAuditLogs({ search: query.trim(), page }), [query, page]);
  const state = useConsoleResource(load);
  return <>
    <SectionHead title="Audit trail" description="Search recorded administrator actions across the site." />
    <div className="admin-filters"><input type="search" aria-label="Search audit trail" placeholder="Search actions or administrators" value={query}
      onChange={(event) => { setQuery(event.target.value); setPage(1); }} /></div>
    <Surface state={state}>{({ logs, pages }) => <>
      <AdminTable headings={['Action', 'Details', 'Administrator', 'Date']} empty={!logs.length}>
        {logs.map((item) => <tr key={item._id}><td><span className="admin-tag">{item.action.replaceAll('_', ' ')}</span></td>
          <td className="admin-review-text">{item.details}</td><td>{item.adminUsername}</td><td><Time value={item.createdAt} /></td></tr>)}
      </AdminTable>
      <Pagination page={page} pages={pages} setPage={setPage} />
    </>}</Surface>
  </>;
}

export default function AdminDashboard() {
  const [params, setParams] = useSearchParams();
  const selected = params.get('view');
  const section = SECTIONS.some(([id]) => id === selected) ? selected : 'overview';
  const live = useLiveStream();
  const select = (view) => setParams(view === 'overview' ? {} : { view }, { preventScrollReset: true });
  useEffect(() => { document.title = 'Admin Console | PageTurner'; return () => { document.title = 'PageTurner'; }; }, []);
  return (
    <div className="library-route admin-console min-h-screen">
      <Navbar />
      <main className="admin-shell">
        <header className="admin-top"><span><PiShieldCheck aria-hidden="true" /> Administration</span>
          <span className="admin-live" data-live={live.status === 'live'}>{live.status === 'live' ? 'Live updates on' : 'Connecting to updates'}</span></header>
        <div className="admin-layout">
          <aside className="admin-nav-panel"><h1>Admin Console</h1>
            <nav aria-label="Admin sections">{SECTIONS.map(([id, label, Icon]) => <Link key={id}
              to={id === 'overview' ? '/admin' : `?view=${id}`} aria-current={id === section ? 'page' : undefined}><Icon aria-hidden="true" />{label}</Link>)}</nav>
            <Link className="admin-exit" to="/">Return to library</Link>
          </aside>
          <div className="admin-content" key={section}>
            {section === 'overview' && <Overview onNavigate={select} />}
            {section === 'catalog' && <Catalog />}
            {section === 'accounts' && <Accounts />}
            {section === 'reviews' && <Reviews />}
            {section === 'moderation' && <Moderation />}
            {section === 'broadcast' && <Broadcast />}
            {section === 'operations' && <Operations />}
            {section === 'audit' && <Audit />}
          </div>
        </div>
      </main>
    </div>
  );
}
