'use client';

import { Menu, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { MenuDisclosure } from '@/components/menu-disclosure';

/** Small screens: the sidebar opens as a panel under the top bar; it closes on navigation, outside taps and Escape. */
export function MobileNav({ label, children }: { label: string; children: ReactNode }) {
  return (
    <MenuDisclosure
      className="group lg:hidden"
      summaryClassName="inline-flex size-10 items-center justify-center rounded-lg border border-line text-muted-foreground hover:text-foreground pointer-coarse:size-11"
      summary={
        <>
          <Menu aria-hidden className="size-4 group-open:hidden" />
          <X aria-hidden className="hidden size-4 group-open:block" />
          <span className="sr-only">{label}</span>
        </>
      }
    >
      <div className="absolute inset-x-0 top-16 z-40 max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-border bg-surface px-3 py-4">
        {children}
      </div>
    </MenuDisclosure>
  );
}
