import { useState, useEffect, useContext } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  PiArrowLeftBold,
  PiUserPlusBold,
  PiCheckBold,
  PiBookOpenBold,
  PiFeatherBold,
  PiListBulletsBold,
  PiSparkleBold,
} from 'react-icons/pi';
import { useSnackbar } from 'notistack';
import Navbar from '../components/Navbar';
import Footer from '../components/layout/Footer';
import { communityService } from '../services/api';
import { AuthContext } from '../context/AuthContext';
import { playWaxSealCrack } from '../utils/soundEffects';

const ReaderProfile = () => {
  const { handle } = useParams();
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  const { enqueueSnackbar } = useSnackbar();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [following, setFollowing] = useState(false);
  const [followersCount, setFollowersCount] = useState(0);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    communityService
      .getReaderProfile(handle)
      .then((res) => {
        if (!mounted) return;
        setData(res.data);
        setFollowersCount(res.data?.profile?.followersCount || 0);
        const myId = user?._id;
        setFollowing(Boolean(myId && res.data?.profile?.followers?.includes(myId)));
      })
      .catch(() => {
        if (mounted) setData(null);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [handle, user?._id, enqueueSnackbar]);

  const handleToggleFollow = async () => {
    if (!user) {
      enqueueSnackbar('Please sign in to follow fellow readers.', { variant: 'warning' });
      return;
    }
    try {
      playWaxSealCrack();
      const res = await communityService.toggleFollowReader(handle);
      setFollowing(res.data.following);
      setFollowersCount(res.data.followersCount);
      enqueueSnackbar(res.data.following ? `Following @${handle}` : `Unfollowed @${handle}`, {
        variant: 'info',
      });
    } catch (err) {
      enqueueSnackbar(err.customMessage || 'Could not update follow status.', { variant: 'error' });
    }
  };

  return (
    <div className="library-route reader-profile-page min-h-screen flex flex-col bg-[#F7F2E9] text-[var(--library-ink)]">
      <Navbar />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8">
        <button
          type="button"
          onClick={() => navigate('/community')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--library-muted)] hover:text-[#812638] mb-5 cursor-pointer"
        >
          <PiArrowLeftBold />
          <span>Back to Community</span>
        </button>

        {loading ? (
          <div className="p-12 edition-panel text-center font-serif italic text-[var(--library-muted)]">
            Loading reader profile…
          </div>
        ) : !data?.profile ? (
          <div className="p-12 edition-panel text-center font-serif">
            Reader profile unavailable.
          </div>
        ) : (
          <div className="space-y-6">
            {/* Header Profile Card */}
            <section className="edition-panel edition-profile-header p-6 sm:p-8 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-6 text-left">
              <div className="flex items-center gap-4">
                {data.profile.avatar
                  ? <img src={data.profile.avatar} alt="" className="edition-profile-avatar" />
                  : <span className="edition-profile-avatar" aria-hidden="true">{data.profile.username.charAt(0).toUpperCase()}</span>}
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="font-serif text-2xl font-bold text-[var(--library-ink)]">
                      {data.profile.username}
                    </h1>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#812638]/10 text-[#812638] font-mono text-[10px] font-bold">
                      Lv. {data.profile.sanctuaryLevel ?? 1} &bull; {data.profile.sanctuaryXp ?? 0} XP
                    </span>
                  </div>
                  <p className="text-xs font-mono text-[var(--library-muted)] mt-0.5">@{data.profile.handle}</p>
                  <p className="text-xs sm:text-[13px] font-serif italic text-[var(--library-muted)] mt-2 max-w-xl">
                    {data.profile.bio}
                  </p>
                  <div className="flex items-center gap-4 mt-3 text-xs font-mono text-[var(--library-muted)]">
                    <span><strong className="text-[var(--library-ink)]">{followersCount}</strong> Followers</span>
                    <span><strong className="text-[var(--library-ink)]">{data.profile.followingCount || 0}</strong> Following</span>
                    <span><strong className="text-[var(--library-ink)]">{data.readingProgress?.length || 0}</strong> Volumes Logged</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                {user?.username !== data.profile.username && (
                  <button
                    type="button"
                    onClick={handleToggleFollow}
                    className={`px-5 py-2.5 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all ${
                      following
                        ? 'bg-[#F7F2E9] text-[var(--library-ink)] border border-[var(--library-line)]'
                        : 'bg-[#812638] hover:bg-[#6A1F2E] text-white shadow-xs'
                    }`}
                  >
                    {following ? <PiCheckBold /> : <PiUserPlusBold />}
                    <span>{following ? 'Following' : 'Follow Reader'}</span>
                  </button>
                )}
              </div>
            </section>

            {/* Badges & Favorite Genres */}
            <section className="grid grid-cols-1 md:grid-cols-2 gap-5 text-left">
              <div className="edition-panel p-5">
                <h2 className="font-serif font-bold text-sm mb-3 flex items-center gap-1.5">
                  <PiSparkleBold className="text-[#812638]" />
                  <span>Sanctuary Badges</span>
                </h2>
                <div className="flex flex-wrap gap-2">
                  {(data.profile.badges || []).map((b) => (
                    <span key={b} className="px-3 py-1 rounded-full bg-[#F7F2E9] border border-[var(--library-line)] text-xs font-medium">
                      {b}
                    </span>
                  ))}
                </div>
              </div>

              <div className="edition-panel p-5">
                <h2 className="font-serif font-bold text-sm mb-3 flex items-center gap-1.5">
                  <PiBookOpenBold className="text-[#812638]" />
                  <span>Canonical Affinities</span>
                </h2>
                <div className="flex flex-wrap gap-2">
                  {(data.profile.favoriteGenres || ['Fiction', 'Classics']).map((g) => (
                    <span key={g} className="px-3 py-1 rounded-full bg-[#812638]/10 text-[#812638] text-xs font-semibold">
                      {g}
                    </span>
                  ))}
                </div>
              </div>
            </section>

            {/* Public Reading Lists & Reflections */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-left">
              <div className="edition-panel p-5 space-y-3">
                <h3 className="font-serif font-bold text-base flex items-center gap-2 border-b border-[var(--library-line)] pb-2">
                  <PiListBulletsBold className="text-[#812638]" />
                  <span>Curated Reading Lists ({data.publicLists?.length || 0})</span>
                </h3>
                {data.publicLists?.length > 0 ? (
                  data.publicLists.map((list) => (
                    <div
                      key={list._id}
                      onClick={() => navigate(`/lists/${list._id}`)}
                      className="p-3 rounded-xl bg-[#F7F2E9]/70 border border-[var(--library-line)] hover:border-[#812638]/50 cursor-pointer transition-all"
                    >
                      <h4 className="font-serif font-bold text-sm">{list.title}</h4>
                      <p className="text-xs text-[var(--library-muted)] mt-0.5">{list.books?.length || 0} books</p>
                    </div>
                  ))
                ) : (
                  <p className="text-xs font-serif italic text-[var(--library-muted)]">No public reading lists shared yet.</p>
                )}
              </div>

              <div className="edition-panel p-5 space-y-3">
                <h3 className="font-serif font-bold text-base flex items-center gap-2 border-b border-[var(--library-line)] pb-2">
                  <PiFeatherBold className="text-[#812638]" />
                  <span>Recent Salon Reflections ({data.reflections?.length || 0})</span>
                </h3>
                {data.reflections?.length > 0 ? (
                  data.reflections.slice(0, 4).map((post) => (
                    <div key={post._id} className="p-3 rounded-xl bg-[#F7F2E9]/70 border border-[var(--library-line)] space-y-1">
                      <span className="text-[10px] font-mono text-[#812638] font-semibold">
                        in {post.parlourTitle || 'The Common Room'}
                      </span>
                      <p className="text-xs text-[var(--library-ink)] line-clamp-2">{post.content}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-xs font-serif italic text-[var(--library-muted)]">No reflections inscribed yet.</p>
                )}
              </div>
            </section>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default ReaderProfile;
