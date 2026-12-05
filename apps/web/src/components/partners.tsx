// Partners confirmed by the project owner (Dec 2026). Logos come from the original repo; grey on transparent, so they sit on a light plate.
const PARTNERS = [
  { name: 'UNICEF', logo: '/partners/unicef.webp', url: 'https://www.unicef.org' },
  {
    name: 'Government of Sierra Leone, Ministry of Communication, Technology and Innovation',
    logo: '/partners/mocti.webp',
    url: 'https://www.gov.sl',
  },
];

export function Partners({ label, size = 56 }: { label: string; size?: number }) {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <ul className="flex items-center gap-3">
        {PARTNERS.map((p) => (
          <li key={p.name}>
            <a
              href={p.url}
              target="_blank"
              rel="noopener noreferrer"
              className="block rounded-xl bg-[#f2f2f2] p-1.5 transition-opacity hover:opacity-85"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- tiny static logos */}
              <img src={p.logo} width={size} height={size} alt={p.name} loading="lazy" decoding="async" />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
