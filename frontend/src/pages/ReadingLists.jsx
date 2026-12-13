import { useState, useEffect, useContext } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  PiPlusBold,
  PiHeartBold,
  PiHeartFill,
  PiCopyBold,
  PiArrowLeftBold,
  PiBookOpenBold,
  PiSparkleBold,
} from 'react-icons/pi';
import { useSnackbar } from 'notistack';
import Navbar from '../components/Navbar';
import Footer from '../components/layout/Footer';
import { communityService, bookService } from '../services/api';
import { AuthContext } from '../context/AuthContext';
import { useLiveStream } from '../utils/liveEvents';
import { playWaxSealCrack } from '../utils/soundEffects';

const ReadingLists = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  const { enqueueSnackbar } = useSnackbar();

  const [lists, setLists] = useState([]);
  const [activeList, setActiveList] = useState(null);
  const [catalogBooks, setCatalogBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [selectedBookIds, setSelectedBookIds] = useState([]);
  const [aiTheme, setAiTheme] = useState('');
  const [aiCurating, setAiCurating] = useState(false);

  const handleAiCurate = async () => {
    if (!aiTheme.trim()) return;
    if (!user) {
      enqueueSnackbar('Please sign in to use AI list curation.', { variant: 'warning' });
      return;
    }
    setAiCurating(true);
    try {
      const res = await communityService.aiCurateList(aiTheme.trim());
      if (res.data?.title) setNewTitle(res.data.title);
      if (res.data?.description) setNewDesc(res.data.description);
      if (Array.isArray(res.data?.books)) {
        setSelectedBookIds(res.data.books.map((b) => b._id));
      }
      enqueueSnackbar(`✨ Gemini curated ${res.data?.books?.length || 0} books for "${aiTheme}"!`, {
        variant: 'success',
      });
    } catch {
      enqueueSnackbar('Could not auto-curate list.', { variant: 'error' });
    } finally {
      setAiCurating(false);
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      if (id) {
        const res = await communityService.getSocialListById(id);
        setActiveList(res.data);
      } else {
        const [listsRes, booksRes] = await Promise.all([
          communityService.getSocialLists(),
          bookService.getAll({ limit: 20 }),
        ]);
        setLists(Array.isArray(listsRes.data) ? listsRes.data : []);
        setCatalogBooks(booksRes.data?.data || []);
      }
    } catch {
      if (id) setActiveList(null);
      enqueueSnackbar('Could not load social reading lists.', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useLiveStream({ 'list:changed': loadData, 'book:updated': loadData, 'book:deleted': loadData });

  const handleCreateList = async (e) => {
    e.preventDefault();
    if (!user) {
      enqueueSnackbar('Please sign in to publish a reading list.', { variant: 'warning' });
      return;
    }
    try {
      const res = await communityService.createSocialList({
        title: newTitle,
        description: newDesc,
        bookIds: selectedBookIds,
      });
      setLists((prev) => [res.data, ...prev]);
      setNewTitle('');
      setNewDesc('');
      setSelectedBookIds([]);
      setShowCreate(false);
      playWaxSealCrack();
      enqueueSnackbar('Curated reading list published!', { variant: 'success' });
    } catch (err) {
      enqueueSnackbar(err.customMessage || 'Could not create list.', { variant: 'error' });
    }
  };

  const handleClone = async (listId) => {
    if (!user) {
      enqueueSnackbar('Please sign in to clone this list.', { variant: 'warning' });
      return;
    }
    try {
      const res = await communityService.cloneSocialList(listId);
      playWaxSealCrack();
      enqueueSnackbar(`Cloned "${res.data.title}" to your lists!`, { variant: 'success' });
      if (!id) loadData();
    } catch {
      enqueueSnackbar('Could not clone reading list.', { variant: 'error' });
    }
  };

  const handleLike = async (listId) => {
    if (!user) {
      enqueueSnackbar('Sign in to appreciate reading lists.', { variant: 'warning' });
      return;
    }
    try {
      const res = await communityService.toggleLikeSocialList(listId);
      if (activeList && activeList._id === listId) {
        setActiveList((prev) => ({ ...prev, likes: res.data.likes }));
      } else {
        setLists((prev) => prev.map((l) => (l._id === listId ? { ...l, likes: res.data.likes } : l)));
      }
    } catch {
      // ignore
    }
  };

  return (
    <div className="library-route min-h-screen flex flex-col bg-[#F7F2E9] text-[#32221D]">
      <Navbar />

      <main className="library-lists-page flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 text-left">
        <div className="library-list-toolbar flex items-center justify-between flex-wrap gap-3 mb-6">
          <button
            type="button"
            onClick={() => (id ? navigate('/lists') : navigate('/community'))}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#827363] hover:text-[#812638] cursor-pointer"
          >
            <PiArrowLeftBold />
            <span>{id ? 'All Social Lists' : 'Back to Salon'}</span>
          </button>

          {!id && (
            <button
              type="button"
              onClick={() => setShowCreate((prev) => !prev)}
              className="px-4 py-2 rounded-full bg-[#812638] hover:bg-[#6A1F2E] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <PiPlusBold />
              <span>Curate New List</span>
            </button>
          )}
        </div>

        {showCreate && !id && (
          <form
            onSubmit={handleCreateList}
            className="mb-6 p-6 rounded-2xl bg-[#FFFCF6] border-2 border-[#812638]/25 shadow-sm space-y-4"
          >
            <h2 className="font-serif text-lg font-bold">Publish a Curated Reading List</h2>
            <div className="p-3 rounded-xl bg-[#F7F2E9] border border-[#E9DDCC] flex items-center gap-2">
              <PiSparkleBold className="text-[#812638] text-sm flex-shrink-0" />
              <input
                type="text"
                value={aiTheme}
                onChange={(e) => setAiTheme(e.target.value)}
                placeholder="Ask Gemini to auto-curate: e.g. 5 rainy-day gothic classics..."
                className="flex-1 bg-transparent text-xs focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAiCurate}
                disabled={aiCurating || !aiTheme.trim()}
                className="px-3 py-1.5 rounded-full bg-[#812638] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-40"
              >
                {aiCurating ? 'Curating...' : 'AI Curate'}
              </button>
            </div>
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. Rainy-Day Gothic Classics"
              className="w-full p-2.5 rounded-xl border border-[#E9DDCC] bg-[#F7F2E9]/50 text-xs sm:text-sm focus:outline-none focus:border-[#812638]"
              required
            />
            <textarea
              rows={2}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="What ties these volumes together?"
              className="w-full p-2.5 rounded-xl border border-[#E9DDCC] bg-[#F7F2E9]/50 text-xs focus:outline-none focus:border-[#812638]"
            />
            <div>
              <span className="text-xs font-semibold block mb-2">Select Volumes ({selectedBookIds.length} chosen):</span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-40 overflow-y-auto p-2 rounded-xl bg-[#F7F2E9]/50 border border-[#E9DDCC]">
                {catalogBooks.map((b) => {
                  const checked = selectedBookIds.includes(b._id);
                  return (
                    <label key={b._id} className="flex items-center gap-1.5 text-[11px] cursor-pointer truncate">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedBookIds((prev) =>
                            checked ? prev.filter((x) => x !== b._id) : [...prev, b._id]
                          )
                        }
                        className="accent-[#812638]"
                      />
                      <span className="truncate">{b.title}</span>
                    </label>
                  );
                })}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-1.5 text-xs text-[#827363]">
                Cancel
              </button>
              <button type="submit" className="px-5 py-2 rounded-full bg-[#812638] text-white text-xs font-semibold cursor-pointer">
                Publish List
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="p-12 rounded-2xl bg-[#FFFCF6] border border-[#E9DDCC] text-center font-serif italic text-[#827363]">
            Loading curated shelves...
          </div>
        ) : id && activeList ? (
          <div className="space-y-6">
            <div className="rounded-3xl bg-[#FFFCF6] border border-[#E9DDCC] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-widest text-[#812638] font-bold">
                  Curated by @{activeList.ownerHandle}
                </span>
                <h1 className="font-serif text-3xl font-bold mt-1">{activeList.title}</h1>
                <p className="text-sm text-[#63554A] mt-1">{activeList.description}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleLike(activeList._id)}
                  className="px-4 py-2 rounded-full border border-[#E9DDCC] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <PiHeartBold className="text-[#812638]" />
                  <span>{activeList.likes?.length || 0}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleClone(activeList._id)}
                  className="px-4 py-2 rounded-full bg-[#812638] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <PiCopyBold />
                  <span>Clone List</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {(activeList.books || []).map((b) => (
                <div
                  key={b._id}
                  onClick={() => navigate(`/books/details/${b._id}`)}
                  className="p-4 rounded-2xl bg-[#FFFCF6] border border-[#E9DDCC] hover:border-[#812638]/50 flex items-center gap-3.5 cursor-pointer transition-all"
                >
                  <img
                    src={b.image || '/images/parlour-gothic.jpg'}
                    alt={b.title}
                    className="w-14 h-20 object-cover rounded-lg border border-[#E9DDCC] flex-shrink-0"
                  />
                  <div className="min-w-0">
                    <h3 className="font-serif font-bold text-sm truncate">{b.title}</h3>
                    <p className="text-xs text-[#827363] truncate">{b.author}</p>
                    <span className="inline-block mt-1.5 text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#F7F2E9] border border-[#E9DDCC]">
                      {b.category}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <header className="library-masthead p-6 sm:p-8"><h1>Reading lists</h1></header>

            {lists.length === 0 ? (
              <div className="p-12 rounded-2xl bg-[#FFFCF6] border border-[#E9DDCC] text-center space-y-2">
                <PiBookOpenBold className="text-3xl text-[#B18A51] mx-auto opacity-70" />
                <p className="font-serif italic text-sm text-[#827363]">
                  No social reading lists yet. Click &ldquo;Curate New List&rdquo; to publish the first collection!
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {lists.map((list) => (
                  <div
                    key={list._id}
                    className="rounded-2xl bg-[#FFFCF6] border border-[#E9DDCC] p-5 flex flex-col justify-between gap-4 hover:border-[#B18A51]/70 transition-all"
                  >
                    <div onClick={() => navigate(`/lists/${list._id}`)} className="cursor-pointer">
                      <span className="text-[10px] font-mono text-[#812638] font-semibold">
                        by @{list.ownerHandle}
                      </span>
                      <h3 className="font-serif font-bold text-lg mt-0.5">{list.title}</h3>
                      <p className="text-xs text-[#63554A] mt-1 line-clamp-2">{list.description}</p>
                      <p className="text-[11px] font-mono text-[#827363] mt-3">
                        {list.books?.length || 0} volumes &bull; {list.cloneCount || 0} clones
                      </p>
                    </div>

                    <div className="pt-3 border-t border-[#E9DDCC] flex items-center justify-between text-xs">
                      <button
                        type="button"
                        onClick={() => handleLike(list._id)}
                        className="flex items-center gap-1 text-[#827363] hover:text-[#812638] cursor-pointer"
                      >
                        <PiHeartFill className="text-[#812638]" />
                        <span>{list.likes?.length || 0}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleClone(list._id)}
                        className="px-3 py-1 rounded-full bg-[#F7F2E9] hover:bg-[#812638] hover:text-white border border-[#E9DDCC] text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <PiCopyBold />
                        <span>Clone</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default ReadingLists;
