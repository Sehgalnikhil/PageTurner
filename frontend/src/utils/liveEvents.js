import { useEffect, useState, useRef } from 'react';
import { API_BASE_URL, invalidateClientCache } from '../services/api';

// Singleton SSE manager so all components share a single persistent connection
class LiveEventManager {
  constructor() {
    this.source = null;
    this.listeners = new Map(); // eventType -> Set<callback>
    this.statusListeners = new Set();
    this.status = 'connecting'; // 'connecting' | 'live' | 'reconnecting'
    this.activeReaders = 1;
    this.reconnectTimer = null;
  }

  connect() {
    if (typeof window === 'undefined' || typeof EventSource === 'undefined') return;
    if (this.source && this.source.readyState !== EventSource.CLOSED) return;

    try {
      this.setStatus('connecting');
      const es = new EventSource(`${API_BASE_URL}/system/stream`);
      this.source = es;

      es.onopen = () => {
        this.setStatus('live');
      };

      es.onerror = () => {
        this.setStatus('reconnecting');
        if (es.readyState === EventSource.CLOSED) {
          this.source = null;
          clearTimeout(this.reconnectTimer);
          this.reconnectTimer = setTimeout(() => this.connect(), 3000);
        }
      };

      const EVENT_TYPES = [
        'connected',
        'presence:updated',
        'user:registered',
        'book:created',
        'book:updated',
        'book:deleted',
        'review:added',
        'review:updated',
        'review:deleted',
        'post:created',
        'post:liked',
        'post:commented',
        'post:deleted',
        'parlour:created',
        'parlour:joined',
        'marginalia:created',
        'marginalia:reacted',
        'debate:voted',
        'debate:argument',
        'sprint:joined',
        'list:created',
        'list:liked',
        'activity:created',
        'studio:changed',
        'announcement:updated',
        'admin:changed',
        'account:refresh',
        'parlour:updated',
        'list:changed',
        'debate:changed',
        'site:settings',
        'chapter-club:changed',
      ];

      EVENT_TYPES.forEach((type) => {
        es.addEventListener(type, (evt) => {
          try {
            const parsed = JSON.parse(evt.data);
            if (typeof parsed?.payload?.activeReaders === 'number') {
              this.activeReaders = Math.max(1, parsed.payload.activeReaders);
            }
            if (type === 'connected') {
              this.setStatus('live');
            }
            if (type.startsWith('book:') || type.startsWith('review:')) invalidateClientCache('/books');
            if (type.startsWith('list:') || type.startsWith('parlour:') || type.startsWith('debate:')) invalidateClientCache('/community');
            this.emit(type, parsed.payload, parsed);
          } catch {
            // ignore malformed event payload
          }
        });
      });
    } catch {
      this.setStatus('reconnecting');
    }
  }

  setStatus(next) {
    this.status = next;
    for (const cb of this.statusListeners) {
      cb({ status: this.status, activeReaders: this.activeReaders });
    }
  }

  subscribe(eventType, callback) {
    this.connect();
    if (!this.listeners.has(eventType)) {
      this.listeners.set(eventType, new Set());
    }
    this.listeners.get(eventType).add(callback);

    return () => {
      const set = this.listeners.get(eventType);
      if (set) {
        set.delete(callback);
      }
    };
  }

  subscribeStatus(callback) {
    this.connect();
    this.statusListeners.add(callback);
    callback({ status: this.status, activeReaders: this.activeReaders });
    return () => {
      this.statusListeners.delete(callback);
    };
  }

  emit(type, payload, raw) {
    if (type === 'presence:updated' || type === 'connected') {
      for (const cb of this.statusListeners) {
        cb({ status: this.status, activeReaders: this.activeReaders });
      }
    }
    const set = this.listeners.get(type);
    if (set) {
      for (const cb of set) {
        cb(payload, raw);
      }
    }
    const wildcard = this.listeners.get('*');
    if (wildcard) {
      for (const cb of wildcard) {
        cb(type, payload, raw);
      }
    }
  }
}

export const liveEvents = new LiveEventManager();

/**
 * React hook to subscribe to real-time SSE events from the PageTurner backend.
 * handlers: { 'post:created': (payload) => ..., ... }
 */
export const useLiveStream = (handlers = {}) => {
  const [liveState, setLiveState] = useState({
    status: liveEvents.status,
    activeReaders: liveEvents.activeReaders,
  });
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    const unsubStatus = liveEvents.subscribeStatus((state) => {
      setLiveState({ ...state });
    });

    const unsubAll = liveEvents.subscribe('*', (type, payload, raw) => {
      const fn = handlersRef.current?.[type];
      if (typeof fn === 'function') {
        fn(payload, raw);
      }
    });

    return () => {
      unsubStatus();
      unsubAll();
    };
  }, []);

  return liveState;
};

/**
 * Progressive-enhancement View Transition helper (Modern Web Guidance)
 */
export const runViewTransition = (updateFn) => {
  if (
    typeof document !== 'undefined' &&
    typeof document.startViewTransition === 'function' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    document.startViewTransition(() => {
      updateFn();
    });
  } else {
    updateFn();
  }
};
