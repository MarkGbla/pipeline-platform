'use client';

import { HouseIcon } from '@phosphor-icons/react/dist/ssr/House';
import { SquaresFourIcon } from '@phosphor-icons/react/dist/ssr/SquaresFour';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { SideItem } from '@/components/side-nav';

const homeHref = '/workspace';
const moreHref = '/workspace/more';
const pinLimit = 3;
type Preferences = { order: string[]; pinned: string[] };
const defaultPreferences: Preferences = { order: [], pinned: ['/inbox'] };

const TabsContext = createContext<{
  items: SideItem[];
  pinned: SideItem[];
  limit: number;
  ready: boolean;
  save: (preferences: Preferences) => void;
  publicLink: ReactNode;
} | null>(null);

export function useWorkspaceTabs() {
  const context = useContext(TabsContext);
  if (!context) throw new Error('Workspace tab preferences require WorkspaceTabs');
  return context;
}

function readPreferences(key: string): Preferences {
  try {
    const stored = window.localStorage.getItem(key);
    if (!stored) return defaultPreferences;
    const value = JSON.parse(stored);
    if (Array.isArray(value?.order) && Array.isArray(value?.pinned)) {
      return {
        order: value.order.filter((entry: unknown) => typeof entry === 'string'),
        pinned: value.pinned.filter((entry: unknown) => typeof entry === 'string'),
      };
    }
  } catch {
    // Use the default tabs when storage is unavailable or unreadable.
  }
  return defaultPreferences;
}

export function WorkspaceTabs({
  items,
  userId,
  publicLink,
  children,
}: {
  items: SideItem[];
  userId: string;
  publicLink: ReactNode;
  children: ReactNode;
}) {
  const path = usePathname();
  const t = useTranslations('Workspace');
  const key = `pipeline.workspace.tabs.v1.${userId}`;
  const [stored, setStored] = useState<Preferences>();
  useEffect(() => {
    setStored(readPreferences(key));
  }, [key]);

  const preferences = stored ?? defaultPreferences;
  const byHref = new Map(
    items.filter((item) => item.href !== homeHref && item.href !== moreHref).map((item) => [item.href, item]),
  );
  const ordered = [...new Set([...preferences.order, ...byHref.keys()])].flatMap((href) => {
    const item = byHref.get(href);
    return item ? [item] : [];
  });
  const pinned = ordered.filter((item) => preferences.pinned.includes(item.href)).slice(0, pinLimit);
  const tabs: SideItem[] = [
    { href: homeHref, label: t('overview'), exact: true, icon: <HouseIcon aria-hidden weight="duotone" /> },
    ...pinned,
    {
      href: moreHref,
      label: t('tabs.more'),
      exact: true,
      icon: <SquaresFourIcon aria-hidden weight="duotone" />,
    },
  ];
  const activeTab = tabs.reduce<SideItem | undefined>((active, item) => {
    const matches = path === item.href || (!item.exact && path.startsWith(`${item.href}/`));
    return matches && item.href.length > (active?.href.length ?? 0) ? item : active;
  }, undefined);

  function save(next: Preferences) {
    setStored(next);
    try {
      window.localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // The updated layout remains usable in this view.
    }
  }

  return (
    <TabsContext.Provider
      value={{ items: ordered, pinned, limit: pinLimit, ready: Boolean(stored), save, publicLink }}
    >
      {children}
      <nav
        aria-label={t('tabs.navigation')}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface pb-[env(safe-area-inset-bottom,0px)] pl-[env(safe-area-inset-left,0px)] pr-[env(safe-area-inset-right,0px)] lg:hidden"
      >
        <ul className="mx-auto flex h-[4.125rem] max-w-lg items-center gap-0.5 px-2">
          {tabs.map((item) => (
            <li key={item.href} className="min-w-0 flex-1">
              <Link
                href={item.href}
                title={item.label}
                prefetch={false}
                data-active={item === activeTab || undefined}
                aria-current={item === activeTab ? (path === item.href ? 'page' : 'location') : undefined}
                className="group/tab flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1 text-center text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary data-[active=true]:text-primary"
              >
                <span className="grid h-7 w-full max-w-12 place-items-center rounded-full group-data-[active=true]/tab:bg-primary/15 [&_svg]:size-5">
                  {item.icon}
                </span>
                <span className="w-full truncate">{item.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </TabsContext.Provider>
  );
}
