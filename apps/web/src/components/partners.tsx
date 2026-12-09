// Partners confirmed by the project owner (Dec 2026).
const PARTNERS = [
  { name: 'UNICEF', logo: '/partners/unicef.webp', url: 'https://www.unicef.org' },
  {
    name: 'Government of Sierra Leone, Ministry of Communication, Technology and Innovation',
    logo: '/partners/mocti.webp',
    url: 'https://www.gov.sl',
  },
];

export function Partners({
  label,
  size = 56,
  centered = false,
}: {
  label: string;
  size?: number;
  centered?: boolean;
}) {
  return (
    <div
      className={`flex flex-wrap items-center gap-4${centered ? ' flex-col justify-center text-center' : ''}`}
    >
      <p className="text-sm text-muted-foreground">{label}</p>
      <ul className="flex items-center gap-3">
        {PARTNERS.map((p) => (
          <li key={p.name}>
            <a
              href={p.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group block rounded-xl bg-[#f2f2f2] p-1.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- tiny static logos */}
              <img
                src={p.logo}
                width={size}
                height={size}
                alt={p.name}
                loading="lazy"
                decoding="async"
                className="rounded-md object-contain grayscale transition-[filter] duration-200 group-hover:grayscale-0 group-focus-visible:grayscale-0 motion-reduce:transition-none"
              />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
