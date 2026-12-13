import { useEffect, useId, useRef } from 'react';
import { PiArrowClockwise, PiX } from 'react-icons/pi';

export function CommunityAvatar({ name = '', image }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase();
  return (
    <span className="comm-avatar" aria-hidden="true">
      {initials || 'PT'}
      {image && <img src={image} alt="" onError={(event) => { event.currentTarget.hidden = true; }} />}
    </span>
  );
}

export function CommunityState({ status, retry, error = 'This section could not be loaded.' }) {
  if (status === 'ready') return null;
  return (
    <div className="comm-state" role="status">
      {status === 'loading' ? 'Loading…' : error}
      {status === 'error' && <button type="button" onClick={() => retry()}><PiArrowClockwise /> Try again</button>}
    </div>
  );
}

export function CommunityDialog({ title, onClose, children }) {
  const ref = useRef(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog ref={ref} className="comm-dialog" aria-labelledby={id} onCancel={(event) => {
      event.preventDefault();
      onClose();
    }}>
      <div className="comm-dialog-inner">
        <header>
          <h2 id={id}>{title}</h2>
          <button type="button" className="comm-icon" aria-label="Close dialog" onClick={onClose}><PiX /></button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
