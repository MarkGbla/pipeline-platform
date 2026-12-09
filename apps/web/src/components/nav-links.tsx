'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

type Item = { href: string; label: string; exact?: boolean; icon?: ReactNode };

const isActive = (path: string, i: Item) =>
  i.exact || i.href === '/' ? path === i.href : path.startsWith(i.href);

/** Top-level links with a lime marker that slides to the current section. */
export function NavLinks({ items, offset = -13 }: { items: Item[]; offset?: number }) {
  const path = usePathname();
  const list = useRef<HTMLUListElement>(null);
  const [bar, setBar] = useState<{ x: number; w: number } | null>(null);
  useLayoutEffect(() => {
    const el = list.current?.querySelector<HTMLElement>('[aria-current="page"]');
    setBar(el ? { x: el.offsetLeft, w: el.offsetWidth } : null);
  }, [path]);
  return (
    // The underline sits `offset` px below the links. Padding takes the box down to it (and the negative margin
    // gives the space back), so the list overflows only sideways: otherwise overflow-x-auto makes it scroll vertically.
    <ul
      ref={list}
      className="relative flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      style={{ paddingBottom: -offset, marginBottom: offset }}
    >
      {items.map((i) => (
        <li key={i.href}>
          <Link
            href={i.href}
            aria-current={isActive(path, i) ? 'page' : undefined}
            className={`rounded-md px-3 py-2 text-sm pointer-coarse:py-3 whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:text-foreground ${
              i.icon ? 'flex items-center gap-2 [&_svg]:size-4 [&_svg]:shrink-0' : 'block'
            }`}
          >
            {i.icon}
            {i.label}
          </Link>
        </li>
      ))}
      <li
        aria-hidden
        className="pointer-events-none absolute left-0 h-0.5 rounded-full bg-primary transition-[transform,width,opacity] duration-500 ease-(--ease-out-expo)"
        style={{
          bottom: 0,
          width: bar?.w ?? 0,
          transform: `translateX(${bar?.x ?? 0}px)`,
          opacity: bar ? 1 : 0,
        }}
      />
    </ul>
  );
}
