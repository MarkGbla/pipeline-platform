import { SDG_COLORS, sdgInk } from '@/lib/sdg';

/** An SDG in its official colour, with the goal number and title as text (never colour alone). */
export function SdgTile({ id, title, size = 'md' }: { id: number; title: string; size?: 'sm' | 'md' }) {
  const bg = SDG_COLORS[id] ?? '#333';
  if (size === 'sm')
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-0.5 text-xs text-muted-foreground">
        <span aria-hidden className="size-2 rounded-[2px]" style={{ background: bg }} />
        <span data-num>{id}</span>
        <span className="sr-only">: {title}</span>
      </span>
    );
  return (
    <span
      className="flex h-[5.5rem] w-[5.5rem] flex-col justify-between rounded-lg p-2"
      style={{ background: bg, color: sdgInk(bg) }}
    >
      <span className="text-xl leading-none font-bold" data-num>
        {id}
      </span>
      <span className="line-clamp-3 text-[11px] leading-tight font-semibold">{title}</span>
    </span>
  );
}
