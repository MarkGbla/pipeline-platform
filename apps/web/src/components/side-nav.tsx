'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

export type SideItem = { href: string; label: string; icon?: ReactNode; exact?: boolean };

/** Workspace sidebar: the highlight slides between items as you navigate. */
export function SideNav({
  groups,
  variant = 'default',
}: {
  groups: { title?: string; items: SideItem[] }[];
  variant?: 'default' | 'workspace';
}) {
  const workspace = variant === 'workspace';
  const path = usePathname();
  const root = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ y: number; h: number } | null>(null);
  useLayoutEffect(() => {
    if (workspace) return;
    const measure = () => {
      const el = root.current?.querySelector<HTMLElement>('[aria-current="page"]');
      setBox(el ? { y: el.offsetTop, h: el.offsetHeight } : null);
    };
    measure();
    // Inside the small-screen menu the items have no size while it is closed; measure again when it opens.
    const menu = root.current?.closest('details');
    menu?.addEventListener('toggle', measure);
    return () => menu?.removeEventListener('toggle', measure);
  }, [path, workspace]);
  const active = (i: SideItem) =>
    i.exact ? path === i.href : path === i.href || path.startsWith(`${i.href}/`);
  return (
    <div ref={root} className="relative">
      {!workspace && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 rounded-lg bg-primary/10 ring-1 ring-primary/25 transition-[transform,height,opacity] duration-500 ease-(--ease-out-expo)"
          style={{ height: box?.h ?? 0, transform: `translateY(${box?.y ?? 0}px)`, opacity: box ? 1 : 0 }}
        />
      )}
      {groups.map((g, gi) => (
        <div
          key={gi}
          className={
            gi === 0
              ? ''
              : workspace
                ? 'mt-5 group-data-[collapsed=true]/sidebar:mt-2 group-data-[collapsed=true]/sidebar:border-t group-data-[collapsed=true]/sidebar:border-border group-data-[collapsed=true]/sidebar:pt-2'
                : 'mt-6'
          }
        >
          {g.title && (
            <p
              className={`px-3 pb-2 text-xs text-muted-foreground ${workspace ? 'font-semibold tracking-wider uppercase group-data-[collapsed=true]/sidebar:sr-only' : ''}`}
            >
              {g.title}
            </p>
          )}
          <ul className="space-y-0.5">
            {g.items.map((i) => (
              <li key={i.href}>
                <Link
                  href={i.href}
                  aria-current={active(i) ? 'page' : undefined}
                  title={workspace ? i.label : undefined}
                  className={`relative flex items-center gap-2.5 px-3 py-2 text-sm text-muted-foreground pointer-coarse:py-3 transition-colors hover:text-foreground [&_svg]:size-4 [&_svg]:shrink-0 ${
                    workspace
                      ? 'min-h-9 rounded-md hover:bg-accent aria-[current=page]:bg-primary/10 aria-[current=page]:text-primary group-data-[collapsed=true]/sidebar:justify-center group-data-[collapsed=true]/sidebar:px-0'
                      : 'rounded-lg aria-[current=page]:text-primary'
                  }`}
                >
                  {i.icon}
                  <span
                    className={
                      workspace ? 'truncate group-data-[collapsed=true]/sidebar:sr-only' : 'truncate'
                    }
                  >
                    {i.label}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** The label of the item you are on, for the collapsed small-screen menu. */
export function SideNavCurrent({ groups, fallback }: { groups: { items: SideItem[] }[]; fallback: string }) {
  const path = usePathname();
  // Longest match wins, so a project page names the project and not "Overview".
  const hit = groups
    .flatMap((g) => g.items)
    .filter((i) => (i.exact ? path === i.href : path === i.href || path.startsWith(`${i.href}/`)))
    .sort((a, b) => b.href.length - a.href.length)[0];
  return (
    <span className="flex min-w-0 items-center gap-2.5 [&_svg]:size-4 [&_svg]:shrink-0">
      {hit?.icon}
      <span className="truncate">{hit?.label ?? fallback}</span>
    </span>
  );
}
