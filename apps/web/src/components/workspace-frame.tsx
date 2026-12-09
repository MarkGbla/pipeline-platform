'use client';

import { SidebarSimpleIcon } from '@phosphor-icons/react/dist/ssr/SidebarSimple';
import { useEffect, useState, type ReactNode } from 'react';

const preferenceKey = 'pipeline.workspace.sidebar.collapsed';

export function WorkspaceFrame({
  children,
  sidebar,
  siteLink,
  labels,
}: {
  children: ReactNode;
  sidebar: ReactNode;
  siteLink: ReactNode;
  labels: { navigation: string; collapse: string; expand: string };
}) {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(preferenceKey) === 'true');
    } catch {
      // The sidebar still works for the current page when browser storage is unavailable.
    }
  }, []);

  function toggleSidebar() {
    const next = !collapsed;
    setCollapsed(next);
    try {
      window.localStorage.setItem(preferenceKey, String(next));
    } catch {
      // The in-memory state already reflects the toggle.
    }
  }

  const toggleLabel = collapsed ? labels.expand : labels.collapse;

  return (
    <div
      className={`flex min-w-0 flex-1 flex-col lg:grid ${
        collapsed ? 'lg:grid-cols-[4.5rem_minmax(0,1fr)]' : 'lg:grid-cols-[15rem_minmax(0,1fr)]'
      }`}
    >
      <aside
        data-collapsed={collapsed}
        className="group/sidebar sticky top-16 hidden h-[calc(100dvh-4rem)] min-w-0 flex-col lg:flex"
      >
        <nav
          id="workspace-sidebar-navigation"
          aria-label={labels.navigation}
          className="flex-1 overflow-y-auto px-3 pt-5 pb-3 group-data-[collapsed=true]/sidebar:px-2"
        >
          {sidebar}
        </nav>
        <div className="border-t border-border px-3 py-2 group-data-[collapsed=true]/sidebar:px-2">
          {siteLink}
          <button
            type="button"
            aria-label={toggleLabel}
            aria-controls="workspace-sidebar-navigation"
            aria-expanded={!collapsed}
            onClick={toggleSidebar}
            className="flex min-h-10 w-full items-center rounded-md px-3 text-muted-foreground hover:bg-accent hover:text-foreground group-data-[collapsed=true]/sidebar:justify-center group-data-[collapsed=true]/sidebar:px-0"
          >
            <SidebarSimpleIcon aria-hidden weight="duotone" className="size-4 shrink-0" />
          </button>
        </div>
      </aside>
      {children}
    </div>
  );
}
