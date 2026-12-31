import { useState, type ReactNode } from 'react';
import { ScrollArea } from '../../ui/ScrollArea';

export interface BarDatum {
  label: string;
  value: number;
  highlight?: boolean;
  note?: string;
}

function DataTable({ headers, rows }: { headers: string[]; rows: ReactNode[][] }) {
  return (
    <ScrollArea label="Data table" className="mt-2 rounded-lg border border-border">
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
    </ScrollArea>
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

export interface LineSeries {
  name: string;
  values: number[];
  /** Token colour, for example 'var(--accent)'. Series are also told apart by dash pattern and marker. */
  color: string;
  dash?: string;
  area?: boolean;
}

export interface ChartMarker {
  x: number;
  label: string;
}

const DASHES = ['', '6 4', '2 3', '10 3 2 3'];

/**
 * Multi-series line chart with optional threshold lines and event markers.
 * Always paired with a screen-reader summary and a data-table toggle.
 */
export function LineChart({
  title,
  x,
  series,
  xLabel,
  yLabel,
  format,
  summary,
  thresholds = [],
  markers = [],
  yMax,
  height = 200,
  tableEvery = 1,
}: {
  title: string;
  x: number[];
  series: LineSeries[];
  xLabel: string;
  yLabel: string;
  format: (v: number) => string;
  summary: string;
  thresholds?: { value: number; label: string }[];
  markers?: ChartMarker[];
  yMax?: number;
  height?: number;
  tableEvery?: number;
}) {
  const [table, setTable] = useState(false);
  const W = 640;
  const H = height;
  const L = 48;
  const R = 12;
  const T = 12;
  const B = 28;
  const all = series.flatMap((s) => s.values).filter(Number.isFinite);
  const top = yMax ?? Math.max(1, ...all, ...thresholds.map((t) => t.value)) * 1.08;
  const x0 = x[0] ?? 0;
  const x1 = x[x.length - 1] ?? 1;
  const sx = (v: number) => L + ((v - x0) / Math.max(1e-9, x1 - x0)) * (W - L - R);
  const sy = (v: number) => T + (1 - Math.min(1, Math.max(0, v / top))) * (H - T - B);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * top);
  const rows = x
    .map((xv, i) => ({ xv, i }))
    .filter(({ i }) => i % tableEvery === 0 || i === x.length - 1);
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
      <div aria-hidden="true" className="overflow-hidden rounded-lg border border-border bg-bg">
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={L} x2={W - R} y1={sy(t)} y2={sy(t)} style={{ stroke: 'var(--border)' }} />
              <text
                x={L - 6}
                y={sy(t) + 4}
                textAnchor="end"
                fontSize={10}
                style={{ fill: 'var(--text-muted)' }}
              >
                {format(t)}
              </text>
            </g>
          ))}
          <text
            x={W / 2}
            y={H - 4}
            textAnchor="middle"
            fontSize={11}
            style={{ fill: 'var(--text-muted)' }}
          >
            {xLabel}
          </text>
          {markers.map((m, i) => (
            <g key={`${m.x}-${i}`}>
              <line
                x1={sx(m.x)}
                x2={sx(m.x)}
                y1={T}
                y2={H - B}
                strokeDasharray="2 3"
                style={{ stroke: 'var(--warning)' }}
              />
              <text
                x={sx(m.x) + 3}
                y={T + 10 + (i % 3) * 11}
                fontSize={10}
                style={{ fill: 'var(--warning)' }}
              >
                {m.label}
              </text>
            </g>
          ))}
          {thresholds.map((t) => (
            <g key={t.label}>
              <line
                x1={L}
                x2={W - R}
                y1={sy(t.value)}
                y2={sy(t.value)}
                strokeDasharray="8 4"
                strokeWidth={1.5}
                style={{ stroke: 'var(--danger)' }}
              />
              <text
                x={W - R - 4}
                y={sy(t.value) - 4}
                textAnchor="end"
                fontSize={10}
                style={{ fill: 'var(--danger)' }}
              >
                {t.label}
              </text>
            </g>
          ))}
          {series.map((s, si) => {
            const pts = s.values
              .map((v, i) => `${sx(x[i] ?? i)},${sy(Number.isFinite(v) ? v : 0)}`)
              .join(' ');
            return (
              <g key={s.name}>
                {s.area && (
                  <polygon
                    points={`${sx(x0)},${sy(0)} ${pts} ${sx(x[s.values.length - 1] ?? x1)},${sy(0)}`}
                    style={{ fill: s.color, opacity: 0.12 }}
                  />
                )}
                <polyline
                  points={pts}
                  fill="none"
                  strokeWidth={2}
                  strokeDasharray={s.dash ?? DASHES[si % DASHES.length]}
                  style={{ stroke: s.color }}
                />
              </g>
            );
          })}
        </svg>
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs" aria-label="Legend">
        {series.map((s, si) => (
          <li key={s.name} className="flex items-center gap-1.5">
            <svg width="24" height="8" aria-hidden="true">
              <line
                x1="0"
                x2="24"
                y1="4"
                y2="4"
                strokeWidth="2"
                strokeDasharray={s.dash ?? DASHES[si % DASHES.length]}
                style={{ stroke: s.color }}
              />
            </svg>
            {s.name}
          </li>
        ))}
        <li className="text-muted">Y axis: {yLabel}</li>
      </ul>
      {table && (
        <DataTable
          headers={[xLabel, ...series.map((s) => s.name)]}
          rows={rows.map(({ xv, i }) => [
            String(xv),
            ...series.map((s) =>
              Number.isFinite(s.values[i] ?? NaN) ? format(s.values[i] as number) : '-',
            ),
          ])}
        />
      )}
    </figure>
  );
}

export interface Segment {
  label: string;
  value: number;
  detail?: string;
}

/** Horizontal stacked bar for step breakdowns (for example recovery time). Includes a text list. */
export function StackedBar({
  title,
  segments,
  format,
  total,
}: {
  title: string;
  segments: Segment[];
  format: (v: number) => string;
  total?: number;
}) {
  const sum = total ?? segments.reduce((a, s) => a + s.value, 0);
  const colors = [
    'var(--accent)',
    'var(--success)',
    'var(--warning)',
    'var(--track-devops)',
    'var(--danger)',
    'var(--track-cloud-ops)',
  ];
  return (
    <figure>
      <figcaption className="mb-2 text-sm font-semibold">{title}</figcaption>
      <div
        className="flex h-6 w-full overflow-hidden rounded border border-border"
        aria-hidden="true"
      >
        {segments.map((s, i) => (
          <div
            key={s.label}
            title={`${s.label}: ${format(s.value)}`}
            style={{
              width: `${sum ? (100 * s.value) / sum : 0}%`,
              background: colors[i % colors.length],
            }}
            className={i > 0 ? 'border-l-2 border-bg' : ''}
          />
        ))}
      </div>
      <ol className="mt-2 space-y-1 text-sm">
        {segments.map((s, i) => (
          <li key={s.label} className="flex items-start gap-2">
            <span
              className="mt-1 inline-block h-3 w-3 shrink-0 rounded-sm"
              style={{ background: colors[i % colors.length] }}
              aria-hidden="true"
            />
            <span className="flex-1">
              <span className="font-medium">
                {i + 1}. {s.label}
              </span>
              {s.detail && <span className="text-muted"> · {s.detail}</span>}
            </span>
            <span className="font-mono tabular-nums">{format(s.value)}</span>
          </li>
        ))}
      </ol>
    </figure>
  );
}

/** Labelled meter (used as a gauge). Value and limit are always shown as text. */
export function Meter({
  label,
  value,
  max,
  format,
  danger,
}: {
  label: string;
  value: number;
  max: number;
  format: (v: number) => string;
  danger?: boolean;
}) {
  const pct = max > 0 ? Math.min(100, (100 * value) / max) : 0;
  return (
    <div>
      <div className="flex justify-between gap-2 text-sm">
        <span>{label}</span>
        <span className={`font-mono tabular-nums ${danger ? 'text-danger' : ''}`}>
          {format(value)} / {format(max)}
          {danger && <span className="sr-only"> (over the limit)</span>}
        </span>
      </div>
      <div
        className="mt-1 h-2.5 w-full rounded bg-surface-2"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={Math.min(value, max)}
        aria-valuetext={`${format(value)} of ${format(max)}`}
      >
        <div
          className="h-2.5 rounded"
          style={{ width: `${pct}%`, background: danger ? 'var(--danger)' : 'var(--accent)' }}
        />
      </div>
    </div>
  );
}

export function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: ReactNode;
  tone?: 'danger' | 'success' | 'warning';
}) {
  return (
    <div className="rounded-lg bg-surface-2 p-2">
      <dt className="text-xs text-muted">{label}</dt>
      <dd
        className={`font-mono text-base font-semibold ${tone === 'danger' ? 'text-danger' : tone === 'success' ? 'text-success' : tone === 'warning' ? 'text-warning' : ''}`}
      >
        {value}
      </dd>
    </div>
  );
}
