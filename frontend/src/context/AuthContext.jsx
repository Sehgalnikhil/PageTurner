import { createContext, useState, useEffect } from 'react';
import { readAuthSession, writeAuthSession } from '../utils/authSession';
import { authService } from '../services/api';
import { useLiveStream } from '../utils/liveEvents';

export const AuthContext = createContext();

const safeSetItem = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch (e) {
    // Gracefully handle storage quota exceeded (e.g. large base64 avatar images)
    console.warn(`[Storage] Could not write ${key}:`, e.message);
  }
};

const isDefaultOrPlaceholderAvatar = (url) => {
  if (!url || typeof url !== 'string') return true;
  if (url.includes('photo-1544717305-2782549b5136')) return true;
  return false;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initializeAuth = async () => {
      const stored = readAuthSession();
      const savedCustomAvatar = localStorage.getItem('sanctuary_custom_avatar');
      const hadExplicitChoice = localStorage.getItem('sanctuary_avatar_explicit_choice') === 'true';

      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          const userEmail = parsed?.email;
          const userSpecific = userEmail ? localStorage.getItem(`sanctuary_custom_avatar_${userEmail}`) : null;
          const preferredAvatar = userSpecific || savedCustomAvatar;

          // Guarantee persistent user avatar from dedicated storage
          if (preferredAvatar && (isDefaultOrPlaceholderAvatar(parsed.avatar) || hadExplicitChoice)) {
            parsed.avatar = preferredAvatar;
          }

          // Immediate optimistic state hydration
          setUser(parsed);
          writeAuthSession(parsed);

          // Verify token and refresh user info from backend
          if (parsed.token) {
            try {
              const { data } = await authService.getProfile();
              if (data) {
                // If backend returns default or user had explicit avatar preference, keep preferredAvatar
                const finalAvatar = (preferredAvatar && (hadExplicitChoice || isDefaultOrPlaceholderAvatar(data.avatar)))
                  ? preferredAvatar
                  : (data.avatar || preferredAvatar || parsed.avatar);

                const updated = {
                  ...parsed,
                  ...data,
                  avatar: finalAvatar,
                };
                setUser(updated);
                writeAuthSession(updated);
                if (finalAvatar) {
                  safeSetItem('sanctuary_custom_avatar', finalAvatar);
                  if (userEmail) {
                    safeSetItem(`sanctuary_custom_avatar_${userEmail}`, finalAvatar);
                  }
                }
              }
            } catch (profileErr) {
              if (profileErr.response?.status === 401 || profileErr.response?.data?.code === 'ACCOUNT_SUSPENDED') {
                writeAuthSession(null);
                setUser(null);
              } else {
                console.warn('Profile fetch warning (retaining cached session):', profileErr.message);
              }
            }
          }
        } catch (error) {
          console.error('Session parsing error:', error);
          writeAuthSession(null);
          setUser(null);
        }
      }
      setLoading(false);
    };

    initializeAuth();
  }, []);

  const refreshAccount = async () => {
    const token = user?.token;
    if (!token) return;
    const stillCurrent = () => {
      try { return JSON.parse(readAuthSession())?.token === token; }
      catch { return false; }
    };
    try {
      const { data } = await authService.getProfile();
      if (!stillCurrent()) return;
      const updated = { ...user, ...data, token };
      writeAuthSession(updated);
      setUser(updated);
    } catch (error) {
      if (stillCurrent() && (error.response?.status === 401 || error.response?.data?.code === 'ACCOUNT_SUSPENDED')) {
        writeAuthSession(null);
        setUser(null);
      }
    }
  };

  useLiveStream({ 'account:refresh': refreshAccount, connected: refreshAccount });

  const login = (userData) => {
    const userEmail = userData?.email;
    const userSpecific = userEmail ? localStorage.getItem(`sanctuary_custom_avatar_${userEmail}`) : null;
    const globalCustom = localStorage.getItem('sanctuary_custom_avatar');
    const preferredAvatar = userSpecific || globalCustom;
    const hadExplicitChoice = localStorage.getItem('sanctuary_avatar_explicit_choice') === 'true';

    // Prioritize user's new custom chosen avatar over older or default avatar
    let finalAvatar = userData?.avatar;
    if (preferredAvatar) {
      if (!userData?.avatar || isDefaultOrPlaceholderAvatar(userData.avatar) || hadExplicitChoice) {
        finalAvatar = preferredAvatar;
      }
    }

    if (!finalAvatar) {
      finalAvatar = '/images/eleanor-avatar.jpg';
    }

    const finalUserData = {
      ...userData,
      avatar: finalAvatar,
    };

    writeAuthSession(finalUserData, { remember: true });
    safeSetItem('sanctuary_custom_avatar', finalAvatar);
    if (userEmail) {
      safeSetItem(`sanctuary_custom_avatar_${userEmail}`, finalAvatar);
    }
    setUser(finalUserData);

    // If local preferred avatar differs from server data (e.g. server had old avatar), sync to MongoDB live
    if (finalAvatar && finalAvatar !== userData?.avatar) {
      authService
        .updateAvatar({
          avatar: finalAvatar,
          email: userEmail,
          userId: userData?._id || userData?.id,
        })
        .catch((err) => {
          console.warn('Live avatar sync to database note:', err.message);
        });
    }
  };

  const logout = () => {
    writeAuthSession(null);
    // Note: We deliberately PRESERVE sanctuary_custom_avatar, sanctuary_avatar_explicit_choice,
    // and user-specific avatar keys so when the reader logs back in, their new portrait is restored!
    setUser(null);
  };

  const updateAvatar = async (newAvatar) => {
    if (!newAvatar) return false;

    const userEmail = user?.email;

    // 1. Optimistic instant local update in both storage keys & state
    const updated = {
      ...(user || {}),
      avatar: newAvatar,
    };
    setUser(updated);
    writeAuthSession(updated);
    safeSetItem('sanctuary_custom_avatar', newAvatar);
    safeSetItem('sanctuary_avatar_explicit_choice', 'true');
    if (userEmail) {
      safeSetItem(`sanctuary_custom_avatar_${userEmail}`, newAvatar);
    }

    // 2. Persist to backend and sync with MongoDB
    try {
      const res = await authService.updateAvatar({
        avatar: newAvatar,
        email: userEmail,
        username: user?.username,
        userId: user?._id || user?.id,
      });

      if (res?.data) {
        const syncedAvatar = res.data.avatar || newAvatar;
        const synced = {
          ...updated,
          avatar: syncedAvatar,
          ...(res.data.token ? { token: res.data.token } : {}),
        };
        setUser(synced);
        writeAuthSession(synced);
        safeSetItem('sanctuary_custom_avatar', syncedAvatar);
        if (userEmail) {
          safeSetItem(`sanctuary_custom_avatar_${userEmail}`, syncedAvatar);
        }
      }
    } catch (err) {
      console.warn('Avatar synced locally; backend sync note:', err.message);
    }
    return true;
  };

  const isAdmin = user?.role === 'admin';

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAdmin,
        login,
        logout,
        updateAvatar,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
