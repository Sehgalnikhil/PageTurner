import { useEffect, useRef } from 'react';

export default function ScrollProgress() {
  const ref = useRef(null);

  useEffect(() => {
    if (window.CSS?.supports('animation-timeline', 'scroll(root)')) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const bar = ref.current;
    let frame = 0;

    const measure = () => {
      frame = 0;
      if (reduce.matches) return;
      const root = document.scrollingElement;
      if (!root) return;
      const available = root.scrollHeight - root.clientHeight;
      const progress = available > 0 ? Math.min(1, Math.max(0, root.scrollTop / available)) : 0;
      bar.style.transform = `scaleX(${progress})`;
    };

    const schedule = () => {
      if (!frame && !reduce.matches) frame = requestAnimationFrame(measure);
    };
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null;
    observer?.observe(document.body);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    reduce.addEventListener('change', schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      reduce.removeEventListener('change', schedule);
    };
  }, []);

  return <div ref={ref} className="library-scroll-progress" aria-hidden="true" />;
}
