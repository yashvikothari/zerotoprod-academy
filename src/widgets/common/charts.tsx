import { useState, type ReactNode } from 'react';

export interface BarDatum {
  label: string;
  value: number;
  highlight?: boolean;
  note?: string;
}

function DataTable({ headers, rows }: { headers: string[]; rows: ReactNode[][] }) {
  return (
    <div className="mt-2 overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-left text-sm">
        <thead className="bg-surface-2">
          <tr>
            {headers.map((h) => (
              <th key={h} scope="col" className="px-3 py-1.5 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-border">
              {r.map((c, j) => (
                <td key={j} className="px-3 py-1.5">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Horizontal bar chart with a text summary and a data-table toggle.
 * `logScale` helps when values differ by orders of magnitude.
 */
export function BarChart({
  title,
  data,
  format,
  summary,
  logScale,
  valueHeader = 'Value',
}: {
  title: string;
  data: BarDatum[];
  format: (v: number) => string;
  summary: string;
  logScale?: boolean;
  valueHeader?: string;
}) {
  const [table, setTable] = useState(false);
  const scale = (v: number) => (logScale ? Math.log10(Math.max(1, v)) : v);
  const max = Math.max(1e-9, ...data.map((d) => scale(d.value)));
  return (
    <figure>
      <figcaption className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold">{title}</span>
        <button
          type="button"
          className="min-h-9 rounded px-2 text-sm text-accent underline"
          aria-expanded={table}
          onClick={() => setTable((t) => !t)}
        >
          {table ? 'Hide data table' : 'Show data table'}
        </button>
      </figcaption>
      <p className="sr-only">{summary}</p>
      <ul className="space-y-2" aria-hidden={table}>
        {data.map((d) => (
          <li key={d.label} className="text-sm">
            <div className="flex justify-between gap-2">
              <span className={d.highlight ? 'font-semibold text-text' : 'text-muted'}>
                {d.highlight && <span aria-hidden="true">▶ </span>}
                {d.label}
              </span>
              <span className="font-mono tabular-nums">{format(d.value)}</span>
            </div>
            <div className="mt-1 h-2.5 w-full rounded bg-surface-2">
              <div
                className="h-2.5 rounded"
                style={{
                  width: `${Math.max(2, (scale(d.value) / max) * 100)}%`,
                  background: d.highlight ? 'var(--accent)' : 'var(--border-strong)',
                }}
              />
            </div>
          </li>
        ))}
      </ul>
      {table && (
        <DataTable
          headers={['Plan', valueHeader, 'Chosen']}
          rows={data.map((d) => [d.label, format(d.value), d.highlight ? 'Yes' : 'No'])}
        />
      )}
      {logScale && (
        <p className="mt-2 text-xs text-muted">
          Bar lengths use a log scale so very different costs fit.
        </p>
      )}
    </figure>
  );
}
