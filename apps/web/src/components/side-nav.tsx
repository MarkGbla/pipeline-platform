'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

export type SideItem = { href: string; label: string; icon?: ReactNode; exact?: boolean };

/** Workspace sidebar: the highlight slides between items as you navigate. */
export function SideNav({ groups }: { groups: { title?: string; items: SideItem[] }[] }) {
  const path = usePathname();
  const root = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ y: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const el = root.current?.querySelector<HTMLElement>('[aria-current="page"]');
    setBox(el ? { y: el.offsetTop, h: el.offsetHeight } : null);
  }, [path]);
  const active = (i: SideItem) =>
    i.exact ? path === i.href : path === i.href || path.startsWith(`${i.href}/`);
  return (
    <div ref={root} className="relative">
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 rounded-lg bg-primary/10 ring-1 ring-primary/25 transition-[transform,height,opacity] duration-500 ease-(--ease-out-expo)"
        style={{ height: box?.h ?? 0, transform: `translateY(${box?.y ?? 0}px)`, opacity: box ? 1 : 0 }}
      />
      {groups.map((g, gi) => (
        <div key={gi} className={gi > 0 ? 'mt-6' : ''}>
          {g.title && <p className="px-3 pb-2 text-xs text-muted-foreground">{g.title}</p>}
          <ul className="space-y-0.5">
            {g.items.map((i) => (
              <li key={i.href}>
                <Link
                  href={i.href}
                  aria-current={active(i) ? 'page' : undefined}
                  className="relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:text-primary [&_svg]:size-4 [&_svg]:shrink-0"
                >
                  {i.icon}
                  <span className="truncate">{i.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
