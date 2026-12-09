'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';
import styles from './site-header.module.css';

const COMPACT_SCROLL_OFFSET = 64;

export function SiteHeaderFrame({ children }: { children: ReactNode }) {
  const landing = usePathname() === '/';
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const header = ref.current;
    if (!landing || !header) return;

    const sync = () => header.toggleAttribute('data-compact', window.scrollY > COMPACT_SCROLL_OFFSET);
    sync();
    window.addEventListener('scroll', sync, { passive: true });
    return () => {
      window.removeEventListener('scroll', sync);
      header.removeAttribute('data-compact');
    };
  }, [landing]);

  return (
    <header
      ref={ref}
      data-landing={landing || undefined}
      className={`${styles.header} sticky top-0 z-40 border-b border-border bg-black/85 backdrop-blur-md`}
    >
      {children}
    </header>
  );
}
