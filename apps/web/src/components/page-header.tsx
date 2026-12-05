/** The header band shared by the content pages (DPG explainer, compliance, legal, tour). */
export function PageHeader({ title, lede, note }: { title: string; lede: string; note?: string }) {
  return (
    <header className="border-b border-border">
      <div className="animate-rise mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-24">
        {note && (
          <p className="mb-6 inline-block rounded-full border border-amber-300/30 bg-amber-300/[0.06] px-3 py-1 text-xs text-amber-200">
            {note}
          </p>
        )}
        <h1 className="max-w-4xl text-4xl leading-[1.05] font-medium tracking-[-0.03em] sm:text-6xl">
          {title}
        </h1>
        <p className="mt-6 max-w-[60ch] text-lg text-muted-foreground sm:text-xl">{lede}</p>
      </div>
    </header>
  );
}
