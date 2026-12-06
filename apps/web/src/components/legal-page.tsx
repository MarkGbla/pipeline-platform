import { PageHeader } from './page-header';

/** A draft legal page: header, an optional table, then titled sections. */
export function LegalPage({
  title,
  lede,
  note,
  table,
  sections,
  seed = 70,
}: {
  title: string;
  lede: string;
  note: string;
  table?: { caption: string; head: string[]; rows: string[][]; footnote?: string };
  sections: { t: string; b: string }[];
  /** Seed for Pip's mosaic in the header. */
  seed?: number;
}) {
  return (
    <main>
      <PageHeader title={title} lede={lede} note={note} pip={{ seed }} />
      <div className="mx-auto max-w-3xl space-y-14 px-5 py-16 sm:px-8">
        {table && (
          <section>
            <h2 className="text-xl font-medium">{table.caption}</h2>
            <div className="mt-4 overflow-x-auto rounded-2xl border border-border">
              <table className="w-full text-left text-sm">
                <thead className="bg-card text-muted-foreground">
                  <tr>
                    {table.head.map((h) => (
                      <th key={h} scope="col" className="px-4 py-3 font-normal">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {table.rows.map(([first, ...rest]) => (
                    <tr key={first}>
                      <th scope="row" className="px-4 py-3 align-top font-medium">
                        {first}
                      </th>
                      {rest.map((c, i) => (
                        <td key={i} className="px-4 py-3 align-top text-muted-foreground">
                          {c}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {table.footnote && <p className="mt-3 text-xs text-muted-foreground">{table.footnote}</p>}
          </section>
        )}
        {sections.map((s) => (
          <section key={s.t}>
            <h2 className="text-xl font-medium">{s.t}</h2>
            <p className="mt-3 leading-7 text-muted-foreground">{s.b}</p>
          </section>
        ))}
      </div>
    </main>
  );
}
