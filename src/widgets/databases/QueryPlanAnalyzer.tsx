import { useMemo } from 'react';
import { AlertTriangle } from 'lucide-react';
import { analyzeQuery, type Column, type Filter } from '../../sim/databases/queryPlanner';
import { Badge } from '../../ui/Badge';
import { CodeBlock } from '../../ui/CodeBlock';
import { cn } from '../../ui/cn';
import { useWidgetState } from '../../hooks/useWidgetState';
import type { WidgetProps } from '../types';
import { BarChart } from '../common/charts';
import { Checkbox, Segmented, Select, Slider } from '../common/fields';
import { WidgetFrame } from '../common/WidgetFrame';
import {
  DEFAULT_QUERY_PLAN_STATE,
  INDEX_CATALOGUE,
  PRESETS,
  queryPlanStateSchema,
  toPlannerInput,
  type QueryPlanState,
} from './queryPlanAnalyzer.state';

const WIDGET_ID = 'query-plan-analyzer';

const FILTER_OPTIONS: { column: Column; op: Filter['op']; label: string; defaultSel: number }[] = [
  { column: 'customer_id', op: 'eq', label: 'customer_id = $1', defaultSel: 0.0001 },
  { column: 'status', op: 'eq', label: "status = 'shipped'", defaultSel: 0.1 },
  { column: 'created_at', op: 'range', label: 'created_at in the last 7 days', defaultSel: 0.02 },
];

const ROW_OPTIONS = [10_000, 100_000, 1_000_000, 10_000_000, 100_000_000];

function formatPct(s: number): string {
  const p = s * 100;
  if (p >= 10) return `${p.toFixed(0)}%`;
  if (p >= 1) return `${p.toFixed(1)}%`;
  return `${Number(p.toPrecision(2))}%`;
}

function formatCost(v: number): string {
  return v >= 1000 ? Math.round(v).toLocaleString('en-US') : v.toFixed(1);
}

export default function QueryPlanAnalyzer({ onInteract }: WidgetProps) {
  const [state, setState, reset] = useWidgetState<QueryPlanState>(
    WIDGET_ID,
    queryPlanStateSchema,
    DEFAULT_QUERY_PLAN_STATE,
  );
  const result = useMemo(() => analyzeQuery(toPlannerInput(state)), [state]);

  const update = (patch: Partial<QueryPlanState>) => {
    setState({ ...state, ...patch });
    onInteract();
  };

  const toggleFilter = (opt: (typeof FILTER_OPTIONS)[number], on: boolean) => {
    const rest = state.filters.filter((f) => f.column !== opt.column);
    update({
      filters: on
        ? [...rest, { column: opt.column, op: opt.op, selectivity: opt.defaultSel }]
        : rest,
    });
  };

  const setSelectivity = (column: Column, selectivity: number) =>
    update({
      filters: state.filters.map((f) => (f.column === column ? { ...f, selectivity } : f)),
    });

  const toggleIndex = (name: string, on: boolean) =>
    update({ indexes: on ? [...state.indexes, name] : state.indexes.filter((n) => n !== name) });

  const orderValue = state.orderBy ? `${state.orderBy.column}:${state.orderBy.direction}` : 'none';
  const chosen = result.chosen;

  return (
    <WidgetFrame
      title="Query Plan Analyzer"
      state={state}
      schema={queryPlanStateSchema}
      onApply={(s) => {
        setState(s);
        onInteract();
      }}
      onReset={reset}
      liveSummary={`Chosen plan: ${chosen.summary}, estimated cost ${formatCost(chosen.totalCost)}.`}
      modelLimits={
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Costs use PostgreSQL&apos;s default constants, but the formulas are simplified versions
            of the real planner.
          </li>
          <li>
            Assumes nothing is cached in memory, so repeated random reads are counted at full price.
          </li>
          <li>
            Treats filter columns as independent and multiplies their selectivities, a known planner
            limitation.
          </li>
          <li>
            Models B-tree indexes only. created_at is stored almost in time order (correlation
            0.98); other columns are scattered.
          </li>
          <li>
            Real plans also depend on statistics freshness, parallel workers, work_mem and JIT,
            which are not modelled.
          </li>
        </ul>
      }
    >
      <div className="space-y-5">
        <div>
          <p className="mb-2 text-sm font-medium">Scenarios</p>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                title={p.description}
                onClick={() => {
                  setState(p.state);
                  onInteract();
                }}
                className="min-h-10 rounded-full border border-border-strong px-3 text-sm hover:bg-surface-2"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-4">
            <Select
              label="Rows in orders"
              value={String(state.rows)}
              options={ROW_OPTIONS.map((r) => ({
                value: String(r),
                label: r.toLocaleString('en-US'),
              }))}
              onChange={(v) => update({ rows: Number(v) })}
            />
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">WHERE filters</legend>
              {FILTER_OPTIONS.map((opt) => {
                const f = state.filters.find((x) => x.column === opt.column);
                return (
                  <div key={opt.column} className="rounded-lg border border-border p-2">
                    <Checkbox
                      label={<code>{opt.label}</code>}
                      checked={!!f}
                      onChange={(on) => toggleFilter(opt, on)}
                    />
                    {f && (
                      <Slider
                        label="Matches"
                        value={Math.log10(f.selectivity)}
                        min={-6}
                        max={0}
                        step={0.1}
                        format={(v) => {
                          const s = 10 ** v;
                          return `${formatPct(s)} (about ${Math.max(1, Math.round(s * state.rows)).toLocaleString('en-US')} rows)`;
                        }}
                        onChange={(v) =>
                          setSelectivity(opt.column, Number((10 ** v).toPrecision(3)))
                        }
                      />
                    )}
                  </div>
                );
              })}
            </fieldset>
            <Segmented
              label="SELECT list"
              value={state.select === 'all' ? 'all' : 'narrow'}
              options={[
                { value: 'all', label: 'SELECT *' },
                { value: 'narrow', label: 'customer_id, created_at' },
              ]}
              onChange={(v) =>
                update({ select: v === 'all' ? 'all' : ['customer_id', 'created_at'] })
              }
            />
            <div className="grid grid-cols-2 gap-3">
              <Select
                label="ORDER BY"
                value={orderValue}
                options={[
                  { value: 'none', label: 'none' },
                  { value: 'created_at:desc', label: 'created_at DESC' },
                  { value: 'created_at:asc', label: 'created_at ASC' },
                ]}
                onChange={(v) => {
                  if (v === 'none') return update({ orderBy: null });
                  const [, dir] = v.split(':');
                  update({
                    orderBy: { column: 'created_at', direction: dir === 'asc' ? 'asc' : 'desc' },
                  });
                }}
              />
              <Select
                label="LIMIT"
                value={state.limit === null ? 'none' : String(state.limit)}
                options={[
                  { value: 'none', label: 'none' },
                  { value: '20', label: '20' },
                  { value: '100', label: '100' },
                  { value: '1000', label: '1000' },
                ]}
                onChange={(v) => update({ limit: v === 'none' ? null : Number(v) })}
              />
            </div>
          </div>

          <div className="space-y-4">
            <fieldset>
              <legend className="mb-1 text-sm font-medium">Indexes on orders</legend>
              {INDEX_CATALOGUE.map((idx) => (
                <Checkbox
                  key={idx.name}
                  label={<code>{idx.name}</code>}
                  description={`(${idx.columns.join(', ')})`}
                  checked={state.indexes.includes(idx.name)}
                  onChange={(on) => toggleIndex(idx.name, on)}
                />
              ))}
            </fieldset>
            <Segmented
              label="Storage"
              value={state.storage}
              options={[
                { value: 'hdd', label: 'HDD (random_page_cost 4)' },
                { value: 'ssd', label: 'SSD (1.1)' },
              ]}
              onChange={(v) => update({ storage: v })}
            />
            <Slider
              label="Pages marked all-visible"
              value={Math.round(state.allVisibleFraction * 100)}
              min={0}
              max={100}
              format={(v) => `${v}%`}
              hint="VACUUM sets this. It only matters for Index Only Scans."
              onChange={(v) => update({ allVisibleFraction: v / 100 })}
            />
          </div>
        </div>

        <div className="space-y-4 border-t border-border pt-4">
          <CodeBlock code={result.sql} lang="sql" caption="The query being planned" />
          <div className="rounded-lg border border-accent bg-bg p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-muted">Planner picks</span>
              <Badge tone="accent">{chosen.summary}</Badge>
              <span className="font-mono text-sm">cost {formatCost(chosen.totalCost)}</span>
            </div>
            <p className="mt-2 max-w-prose">{result.reason}</p>
          </div>
          {result.warnings.length > 0 && (
            <ul className="space-y-2">
              {result.warnings.map((w) => (
                <li key={w} className="flex gap-2 rounded-lg border border-warning p-2 text-sm">
                  <AlertTriangle
                    size={18}
                    className="mt-0.5 shrink-0 text-warning"
                    aria-hidden="true"
                  />
                  <span>
                    <span className="font-semibold text-warning">Warning: </span>
                    {w}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <CodeBlock
            code={result.explain}
            lang="text"
            caption="EXPLAIN-style output for the chosen plan"
          />
          <div className={cn('rounded-lg border border-border p-3')}>
            <BarChart
              title="Estimated cost of every candidate plan (lower wins)"
              valueHeader="Estimated cost"
              data={result.alternatives.map((a) => ({
                label: a.summary,
                value: a.totalCost,
                highlight: a.id === chosen.id,
              }))}
              format={formatCost}
              logScale
              summary={result.alternatives
                .map((a) => `${a.summary}: ${formatCost(a.totalCost)}`)
                .join('; ')}
            />
          </div>
          <dl className="grid grid-cols-3 gap-2 text-sm">
            <div className="rounded-lg bg-surface-2 p-2">
              <dt className="text-muted">Table pages</dt>
              <dd className="font-mono">{result.stats.pages.toLocaleString('en-US')}</dd>
            </div>
            <div className="rounded-lg bg-surface-2 p-2">
              <dt className="text-muted">Matching rows</dt>
              <dd className="font-mono">{result.stats.matchingRows.toLocaleString('en-US')}</dd>
            </div>
            <div className="rounded-lg bg-surface-2 p-2">
              <dt className="text-muted">Selectivity</dt>
              <dd className="font-mono">{formatPct(result.stats.selectivity)}</dd>
            </div>
          </dl>
        </div>
      </div>
    </WidgetFrame>
  );
}
