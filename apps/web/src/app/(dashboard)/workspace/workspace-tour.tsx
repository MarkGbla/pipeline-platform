'use client';

import { driver, type Driver } from 'driver.js';
import { CircleHelp } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import 'driver.js/dist/driver.css';
import styles from './workspace-tour.module.css';

const highlights = [
  { id: 'projects', element: '[data-workspace-tour="projects"]', side: 'bottom' },
  { id: 'search', element: '[data-workspace-tour="search"] > button', side: 'bottom' },
  { id: 'inbox', element: '[data-workspace-tour="inbox"]', side: 'bottom' },
  { id: 'profile', element: '[data-workspace-tour="profile"]', side: 'bottom' },
] as const;

export function WorkspaceTour({
  offerTour,
  claimTour,
}: {
  offerTour: boolean;
  claimTour: () => Promise<boolean>;
}) {
  const t = useTranslations('Workspace.tour');
  const trigger = useRef<HTMLButtonElement>(null);
  const tour = useRef<Driver | null>(null);
  const opened = useRef(false);
  const claim = useRef<Promise<boolean> | null>(null);

  const openTour = useCallback(() => {
    if (tour.current) return;
    opened.current = true;
    tour.current = driver({
      animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      allowClose: true,
      disableActiveInteraction: true,
      overlayOpacity: 0.55,
      stagePadding: 4,
      stageRadius: 8,
      popoverClass: styles.popover,
      showProgress: true,
      allowKeyboardControl: true,
      closeBtnLabel: t('close'),
      nextBtnText: t('next'),
      prevBtnText: t('back'),
      doneBtnText: t('done'),
      onDestroyed: () => {
        tour.current = null;
        queueMicrotask(() => trigger.current?.focus());
      },
      steps: [
        {
          popover: {
            title: t('welcome.title'),
            description: t('welcome.body'),
            nextBtnText: t('start'),
            showButtons: ['next', 'close'],
            onPopoverRender: ({ footerButtons }, { driver: activeTour }) => {
              const skip = document.createElement('button');
              skip.type = 'button';
              skip.textContent = t('skip');
              skip.addEventListener('click', () => activeTour.destroy());
              footerButtons.prepend(skip);
            },
          },
        },
        ...highlights
          .filter(({ element }) => document.querySelector(element)?.getClientRects().length)
          .map(({ id, element, side }) => ({
            element,
            popover: { title: t(`${id}.title`), description: t(`${id}.body`), side },
          })),
      ],
    });
    tour.current.drive();
  }, [t]);

  useEffect(() => {
    if (!offerTour) return;
    let mounted = true;
    // Share the request across effect re-runs, including React's development remount check.
    claim.current ??= claimTour().catch(() => false);
    void claim.current.then((claimed) => {
      if (mounted && claimed && !opened.current && !document.querySelector('dialog[open]')) {
        openTour();
      }
    });
    return () => {
      mounted = false;
    };
  }, [claimTour, offerTour, openTour]);

  useEffect(() => () => tour.current?.destroy(), []);

  return (
    <Button ref={trigger} type="button" variant="ghost" className="text-muted-foreground" onClick={openTour}>
      <CircleHelp aria-hidden />
      {t('open')}
    </Button>
  );
}
