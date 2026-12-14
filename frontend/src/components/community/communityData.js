import { useCallback, useEffect, useRef, useState } from 'react';

export const roomKey = (room) => room.slug || room.id;
export const postKey = (post) => post._id || post.id;
export const readerHandle = (name = '') => name.toLowerCase().replace(/\s+/g, '_');
export const includesReader = (list = [], user) =>
  Boolean(user?.username && (list.includes(user.username) || list.includes(readerHandle(user.username))));

export const errorMessage = (error, fallback) =>
  error?.response?.data?.message || error?.customMessage || fallback;

export const dateLabel = (value) => {
  const date = new Date(value);
  return value && !Number.isNaN(date.getTime())
    ? new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(date)
    : '';
};

export function useCommunityResource(load, initialValue = null) {
  const [data, setData] = useState(initialValue);
  const [status, setStatus] = useState('loading');
  const revision = useRef(0);

  const refresh = useCallback(async (quiet = false) => {
    const request = ++revision.current;
    if (!quiet) setStatus('loading');
    try {
      const response = await load();
      if (request === revision.current) {
        setData(response.data);
        setStatus('ready');
      }
    } catch {
      if (request === revision.current) setStatus('error');
    }
  }, [load]);

  useEffect(() => {
    refresh();
    return () => { revision.current += 1; };
  }, [refresh]);

  return { data, setData, status, refresh };
}
