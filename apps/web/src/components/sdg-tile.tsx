/**
 * An SDG as its official UN icon (sdgs.un.org, used unmodified for information, per the UN SDG icon guidelines).
 * Chips use 40px copies in /sdg/sm (2x their 20px size). The icon's own lettering is decorative here; the goal number and title are always in the accessible name.
 */
export function SdgTile({
  id,
  title,
  size = 'md',
}: {
  id: number;
  title: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const px = size === 'sm' ? 20 : size === 'md' ? 88 : 128;
  const img = (
    // eslint-disable-next-line @next/next/no-img-element -- tiny static files; next/image adds a runtime for nothing here
    <img
      src={size === 'sm' ? `/sdg/sm/${id}.webp` : `/sdg/${id}.webp`}
      width={px}
      height={px}
      alt={size === 'sm' ? '' : `Goal ${id}: ${title}`}
      loading="lazy"
      decoding="async"
      className={size === 'sm' ? 'rounded-[3px]' : 'rounded-lg'}
    />
  );
  if (size !== 'sm') return img;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-border py-0.5 pr-2 pl-0.5 text-xs text-muted-foreground">
      {img}
      <span data-num>{id}</span>
      <span className="sr-only">: {title}</span>
    </span>
  );
}
